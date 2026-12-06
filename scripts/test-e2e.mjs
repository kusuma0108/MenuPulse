import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const PORT = 3011;
const BASE = `http://127.0.0.1:${PORT}`;

const server = spawn('node', ['server/index.mjs'], {
  env: { ...process.env, MENUPULSE_API_PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
});

async function waitForReady() {
  for (let i = 0; i < 30; i += 1) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return;
    } catch {
      // Wait for boot
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Server did not become ready');
}

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  const data = await res.json();
  return { status: res.status, data };
}

try {
  await waitForReady();

  // 1. Verify unauthorized access & spoofed token rejection
  const unauth = await req('/api/admin/state');
  assert.equal(unauth.status, 401);

  const spoofed = await req('/api/admin/state', {
    headers: { Authorization: 'Bearer fake.signature' },
  });
  assert.equal(spoofed.status, 401);

  // 2. Owner login
  const ownerLogin = await req('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'owner@thegreentable.in',
      passcode: '2026',
    }),
  });
  assert.equal(ownerLogin.status, 200);
  const ownerHeaders = { Authorization: `Bearer ${ownerLogin.data.token}` };

  // Ensure clean baseline (0 orders, ₹0 revenue)
  await req('/api/admin/reset-transactions', {
    method: 'POST',
    headers: ownerHeaders,
    body: '{}',
  });

  const initialAdmin = await req('/api/admin/state', { headers: ownerHeaders });
  assert.equal(initialAdmin.data.metrics.totalOrders, 0);
  assert.equal(initialAdmin.data.metrics.todayRevenue, 0);
  assert.equal(initialAdmin.data.restaurant.tableCount, 15);

  // 3. Input validation tests (reservations, reviews, negative dish prices, SVG XSS)
  const badRes = await req('/api/reservations', {
    method: 'POST',
    body: JSON.stringify({ customerName: '', customerPhone: '' }),
  });
  assert.equal(badRes.status, 400);

  const badRev = await req('/api/reviews', {
    method: 'POST',
    body: JSON.stringify({ comment: '  ' }),
  });
  assert.equal(badRev.status, 400);

  const badDishPrice = await req('/api/admin/dishes', {
    method: 'POST',
    headers: ownerHeaders,
    body: JSON.stringify({ name: 'Bad Dish', price: -50, categoryId: 'cat-starters' }),
  });
  assert.equal(badDishPrice.status, 400);

  const badDishSvg = await req('/api/admin/dishes', {
    method: 'POST',
    headers: ownerHeaders,
    body: JSON.stringify({
      name: 'XSS Dish',
      price: 100,
      categoryId: 'cat-starters',
      image: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
    }),
  });
  assert.equal(badDishSvg.status, 400);

  // 4. Spoofed paymentStatus='paid' on counter order must be forced to 'unpaid'
  const spoofPayOrder = await req('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      tableNumber: '12',
      orderType: 'dine_in',
      customerName: 'Riya Sen',
      customerPhone: '+91 98450 00001',
      paymentMethod: 'counter',
      paymentStatus: 'paid',
      items: [
        {
          type: 'dish',
          dishId: 'dish-chicken-burger',
          quantity: 1,
          selectedCustomisations: [
            { groupId: 'addons', optionId: 'addon-cheddar' },
          ],
          specialInstructions: 'Extra crispy',
        },
      ],
    }),
  });
  assert.equal(spoofPayOrder.status, 201);
  const order = spoofPayOrder.data.order;
  assert.equal(order.tableNumber, '12');
  assert.equal(order.status, 'new');
  assert.equal(order.paymentStatus, 'unpaid'); // Server enforced!
  assert.equal(order.totalAmount, 404);

  // 5. Concurrent orders must not collide on order_number
  const concurrent = await Promise.all(
    [1, 2, 3].map((idx) =>
      req('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          tableNumber: String(idx),
          customerName: `Guest ${idx}`,
          paymentMethod: 'counter',
          items: [{ type: 'dish', dishId: 'dish-french-fries', quantity: 1 }],
        }),
      })
    )
  );
  concurrent.forEach((r) => assert.equal(r.status, 201));
  const numbers = new Set(concurrent.map((r) => r.data.order.orderNumber));
  assert.equal(numbers.size, 3);

  // 6. State machine guards: cannot jump new -> completed, cannot reject without reason
  const skipErr = await req(`/api/admin/orders/${order.id}/status`, {
    method: 'PATCH',
    headers: ownerHeaders,
    body: JSON.stringify({ status: 'completed' }),
  });
  assert.equal(skipErr.status, 400);

  const noReasonErr = await req(`/api/admin/orders/${order.id}/status`, {
    method: 'PATCH',
    headers: ownerHeaders,
    body: JSON.stringify({ status: 'rejected', reason: '' }),
  });
  assert.equal(noReasonErr.status, 400);

  // 7. Staff accepts -> KOT generated -> Kitchen progresses -> Cashier pays -> Completed
  const acceptRes = await req(`/api/admin/orders/${order.id}/status`, {
    method: 'PATCH',
    headers: ownerHeaders,
    body: JSON.stringify({ status: 'accepted' }),
  });
  assert.equal(acceptRes.status, 200);
  assert.ok(acceptRes.data.order.kotNumber.startsWith('KOT-'));

  const kitchenLogin = await req('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'kitchen@thegreentable.in',
      passcode: '2026',
    }),
  });
  const kitchenHeaders = { Authorization: `Bearer ${kitchenLogin.data.token}` };
  assert.equal(
    (
      await req('/api/admin/settings', {
        method: 'PATCH',
        headers: kitchenHeaders,
        body: JSON.stringify({ name: 'Hack' }),
      })
    ).status,
    403
  );

  for (const st of ['preparing', 'ready', 'served']) {
    const r = await req(`/api/admin/orders/${order.id}/status`, {
      method: 'PATCH',
      headers: kitchenHeaders,
      body: JSON.stringify({ status: st }),
    });
    assert.equal(r.status, 200);
  }

  const payRes = await req(`/api/admin/orders/${order.id}/payment`, {
    method: 'POST',
    headers: ownerHeaders,
    body: JSON.stringify({ method: 'upi', paymentStatus: 'paid' }),
  });
  assert.equal(payRes.status, 200);
  assert.equal(payRes.data.order.paymentStatus, 'paid');

  const completeRes = await req(`/api/admin/orders/${order.id}/status`, {
    method: 'PATCH',
    headers: ownerHeaders,
    body: JSON.stringify({ status: 'completed' }),
  });
  assert.equal(completeRes.status, 200);

  // 8. Non-owner cashier must receive zeroed revenue metrics
  const cashierLogin = await req('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'cashier@thegreentable.in',
      passcode: '2026',
    }),
  });
  const cashierState = await req('/api/admin/state', {
    headers: { Authorization: `Bearer ${cashierLogin.data.token}` },
  });
  assert.equal(cashierState.data.metrics.todayRevenue, 0);
  assert.equal(cashierState.data.metrics.totalRevenue, 0);

  // 9. Login rate limiter (9th failed attempt returns 429)
  for (let i = 0; i < 8; i += 1) {
    const bad = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'ratelimit-test@thegreentable.in',
        passcode: '0000',
      }),
    });
    assert.equal(bad.status, 401);
  }
  const rateLimited = await req('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'ratelimit-test@thegreentable.in',
      passcode: '0000',
    }),
  });
  assert.equal(rateLimited.status, 429);

  // 10. Clean reset back to 0 orders / ₹0 revenue
  await req('/api/admin/reset-transactions', {
    method: 'POST',
    headers: ownerHeaders,
    body: '{}',
  });
  const finalAdmin = await req('/api/admin/state', { headers: ownerHeaders });
  assert.equal(finalAdmin.data.metrics.totalOrders, 0);
  assert.equal(finalAdmin.data.metrics.todayRevenue, 0);

  console.log('E2E_SECURITY_POS_KDS_SUITE_PASSED');
} finally {
  server.kill();
}

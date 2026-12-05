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

  // 1. Verify unauthorized access to /api/admin/state is blocked
  const unauth = await req('/api/admin/state');
  assert.equal(unauth.status, 401);

  // 2. Owner signs in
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
  assert.equal(initialAdmin.data.metrics.activeOrders, 0);
  assert.equal(initialAdmin.data.metrics.pendingOrders, 0);
  assert.equal(initialAdmin.data.metrics.completedOrders, 0);
  assert.equal(initialAdmin.data.metrics.todayRevenue, 0);
  assert.equal(initialAdmin.data.orders.length, 0);
  assert.equal(initialAdmin.data.kitchenTickets.length, 0);
  assert.equal(initialAdmin.data.restaurant.tableCount, 15);

  // 3. Customer scans Table 12 QR and places order
  const placeRes = await req('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      tableNumber: '12',
      orderType: 'dine_in',
      customerName: 'Riya Sen',
      customerPhone: '+91 98450 00001',
      paymentMethod: 'counter',
      paymentStatus: 'unpaid',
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
  assert.equal(placeRes.status, 201);
  const order = placeRes.data.order;
  assert.equal(order.tableNumber, '12');
  assert.equal(order.status, 'new');
  assert.equal(order.paymentStatus, 'unpaid');
  assert.equal(order.subtotal, 385); // 340 + 45 cheddar
  assert.equal(order.taxAmount, 19); // 5% GST
  assert.equal(order.totalAmount, 404);

  // 4. Staff accepts order -> generates KOT
  const acceptRes = await req(`/api/admin/orders/${order.id}/status`, {
    method: 'PATCH',
    headers: ownerHeaders,
    body: JSON.stringify({ status: 'accepted' }),
  });
  assert.equal(acceptRes.status, 200);
  assert.equal(acceptRes.data.order.status, 'accepted');
  assert.ok(acceptRes.data.order.kotNumber.startsWith('KOT-'));

  // 5. Kitchen staff logs in & updates KOT preparing -> ready -> served
  const kitchenLogin = await req('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'kitchen@thegreentable.in',
      passcode: '2026',
    }),
  });
  assert.equal(kitchenLogin.status, 200);
  const kitchenHeaders = { Authorization: `Bearer ${kitchenLogin.data.token}` };

  // Verify kitchen role is blocked from financial settings
  const forbidden = await req('/api/admin/settings', {
    method: 'PATCH',
    headers: kitchenHeaders,
    body: JSON.stringify({ name: 'Hack' }),
  });
  assert.equal(forbidden.status, 403);

  for (const st of ['preparing', 'ready', 'served']) {
    const r = await req(`/api/admin/orders/${order.id}/status`, {
      method: 'PATCH',
      headers: kitchenHeaders,
      body: JSON.stringify({ status: st }),
    });
    assert.equal(r.status, 200);
    assert.equal(r.data.order.status, st);
  }

  // 6. Cashier settles payment & completes order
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
  assert.equal(completeRes.data.order.status, 'completed');

  const afterAdmin = await req('/api/admin/state', { headers: ownerHeaders });
  assert.equal(afterAdmin.data.metrics.totalOrders, 1);
  assert.equal(afterAdmin.data.metrics.completedOrders, 1);
  assert.equal(afterAdmin.data.metrics.todayRevenue, 404);

  // Verify non-owner (cashier) cannot view aggregate revenue dashboard metrics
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

  // 7. Reset back to clean 0 orders / ₹0 revenue state
  await req('/api/admin/reset-transactions', {
    method: 'POST',
    headers: ownerHeaders,
    body: '{}',
  });
  const finalAdmin = await req('/api/admin/state', { headers: ownerHeaders });
  assert.equal(finalAdmin.data.metrics.totalOrders, 0);
  assert.equal(finalAdmin.data.metrics.todayRevenue, 0);

  console.log('E2E_POS_KDS_FLOW_PASSED');
} finally {
  server.kill();
}

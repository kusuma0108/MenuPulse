import http from 'node:http';
import crypto from 'node:crypto';
import os from 'node:os';
import { db, hashPasscode, initDatabase } from './db.mjs';

const PORT = Number(process.env.MENUPULSE_API_PORT || 3001);
const TOKEN_SECRET =
  process.env.MENUPULSE_TOKEN_SECRET || 'menupulse-dev-secret-change-in-prod';

initDatabase();

// Connected SSE clients
const sseClients = new Set();

function broadcastSync(eventType = 'state_changed', payload = {}) {
  const data = `event: sync\ndata: ${JSON.stringify({
    eventType,
    payload,
    timestamp: new Date().toISOString(),
  })}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(data);
    } catch {
      sseClients.delete(res);
    }
  }
}

function signToken(user) {
  const payloadObj = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
  const encoded = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encoded)
    .digest('base64url');
  if (sig !== expectedSig) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function getAuthUser(req) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  return verifyToken(token);
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 5_000_000) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function getLanOrigin(req) {
  const fwdHost = String(req?.headers?.['x-forwarded-host'] || '');
  const fwdPortMatch = fwdHost.match(/:(\d+)$/);
  const port = fwdPortMatch
    ? fwdPortMatch[1]
    : process.env.MENUPULSE_FRONTEND_PORT || '5173';
  const interfaces = os.networkInterfaces();
  let fallbackIp = '';
  for (const [name, list] of Object.entries(interfaces)) {
    if (!list) continue;
    for (const iface of list) {
      if (iface.family === 'IPv4' && !iface.internal) {
        if (/wi-?fi|ethernet|wlan|en\d/i.test(name)) {
          return `http://${iface.address}:${port}`;
        }
        if (!fallbackIp) fallbackIp = iface.address;
      }
    }
  }
  return fallbackIp ? `http://${fallbackIp}:${port}` : `http://localhost:${port}`;
}

function getRestaurant() {
  const row = db.prepare('SELECT * FROM restaurants LIMIT 1').get();
  return {
    id: row.id,
    name: row.name,
    tagline: row.tagline,
    location: row.location,
    openingHours: row.opening_hours,
    phone: row.phone,
    whatsappNumber: row.whatsapp_number,
    upiVpa: row.upi_vpa,
    currencySymbol: row.currency_symbol,
    taxRatePercent: Number(row.tax_rate_percent),
    serviceChargePercent: Number(row.service_charge_percent),
    coverImage: row.cover_image,
    tableCount: Number(row.table_count),
    acceptingOrders: Boolean(row.accepting_orders),
  };
}

function getRealOrderCountsMap() {
  const dishCounts = new Map();
  const comboCounts = new Map();
  const rows = db
    .prepare(
      `SELECT oi.item_type, oi.menu_item_id, oi.combo_id, SUM(oi.quantity) as qty
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.status NOT IN ('cancelled', 'rejected')
       GROUP BY oi.item_type, oi.menu_item_id, oi.combo_id`
    )
    .all();

  for (const r of rows) {
    if (r.item_type === 'dish' && r.menu_item_id) {
      dishCounts.set(r.menu_item_id, Number(r.qty));
    } else if (r.item_type === 'combo' && r.combo_id) {
      comboCounts.set(r.combo_id, Number(r.qty));
    }
  }
  return { dishCounts, comboCounts };
}

function getCategories() {
  return db
    .prepare('SELECT * FROM menu_categories ORDER BY sort_order ASC')
    .all()
    .map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      sortOrder: Number(c.sort_order),
      visible: Boolean(c.visible),
    }));
}

function getDishes() {
  const { dishCounts } = getRealOrderCountsMap();
  return db
    .prepare('SELECT * FROM menu_items')
    .all()
    .map((d) => ({
      id: d.id,
      name: d.name,
      description: d.description,
      price: Number(d.price),
      categoryId: d.category_id,
      dietary: d.dietary,
      image: d.image,
      available: Boolean(d.available),
      stockStatus: d.stock_status,
      prepTimeMins: Number(d.prep_time_mins),
      tags: JSON.parse(d.tags_json || '[]'),
      featured: Boolean(d.featured),
      ordersCount: dishCounts.get(d.id) || 0,
      customisationGroups: JSON.parse(d.customisation_groups_json || '[]'),
    }));
}

function getCombos() {
  const { comboCounts } = getRealOrderCountsMap();
  return db
    .prepare('SELECT * FROM combos')
    .all()
    .map((c) => ({
      id: c.id,
      name: c.name,
      tagline: c.tagline,
      dishIds: JSON.parse(c.dish_ids_json || '[]'),
      comboPrice: Number(c.combo_price),
      active: Boolean(c.active),
      ordersCount: comboCounts.get(c.id) || 0,
      badgeText: c.badge_text || undefined,
    }));
}

function getRecommendations() {
  return db
    .prepare('SELECT * FROM recommendation_rules ORDER BY priority ASC')
    .all()
    .map((r) => ({
      dishId: r.dish_id,
      recommendedDishId: r.recommended_dish_id,
      label: r.label,
      priority: Number(r.priority),
    }));
}

function mapOrders(rows) {
  const itemsStmt = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
  const kotStmt = db.prepare('SELECT * FROM kitchen_tickets WHERE order_id = ?');
  const payStmt = db.prepare(
    'SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC LIMIT 1'
  );

  return rows.map((o) => {
    const items = itemsStmt.all(o.id).map((i) => ({
      id: i.id,
      name: i.name,
      quantity: Number(i.quantity),
      unitPrice: Number(i.unit_price),
      totalPrice: Number(i.total_price),
      customisationsSummary: JSON.parse(i.customisations_json || '[]'),
      specialInstructions: i.special_instructions || undefined,
      type: i.item_type,
      dishId: i.menu_item_id || undefined,
      comboId: i.combo_id || undefined,
    }));
    const kot = kotStmt.get(o.id);
    const payment = payStmt.get(o.id);

    return {
      id: o.id,
      orderNumber: o.order_number,
      tableNumber: o.table_number,
      orderType: o.order_type,
      customerName: o.customer_name,
      customerPhone: o.customer_phone,
      items,
      subtotal: Number(o.subtotal),
      discountAmount: Number(o.discount_amount || 0),
      discountReason: o.discount_reason || undefined,
      taxRatePercent: Number(o.tax_rate_percent),
      taxAmount: Number(o.tax_amount),
      packagingOrServiceFee: Number(o.packaging_or_service_fee || 0),
      totalAmount: Number(o.total_amount),
      status: o.status,
      paymentStatus: o.payment_status,
      paymentMethod: o.payment_method,
      transactionRef: payment?.reference_id || undefined,
      kotNumber: kot?.kot_number || undefined,
      kotStatus: kot?.status || undefined,
      cancellationReason: o.cancellation_reason || undefined,
      createdAt: o.created_at,
      updatedAt: o.updated_at,
      notes: o.notes || undefined,
    };
  });
}

function getAllOrders() {
  const rows = db
    .prepare('SELECT * FROM orders ORDER BY created_at DESC')
    .all();
  return mapOrders(rows);
}

function getKitchenTickets() {
  const tickets = db
    .prepare('SELECT * FROM kitchen_tickets ORDER BY created_at ASC')
    .all();
  const orderStmt = db.prepare('SELECT * FROM orders WHERE id = ?');
  const itemsStmt = db.prepare('SELECT * FROM order_items WHERE order_id = ?');

  return tickets.map((kt) => {
    const order = orderStmt.get(kt.order_id);
    const items = itemsStmt.all(kt.order_id).map((i) => ({
      name: i.name,
      quantity: Number(i.quantity),
      customisationsSummary: JSON.parse(i.customisations_json || '[]'),
      specialInstructions: i.special_instructions || undefined,
    }));
    return {
      id: kt.id,
      kotNumber: kt.kot_number,
      orderId: kt.order_id,
      orderNumber: order?.order_number || kt.order_id,
      tableNumber: kt.table_number,
      orderType: kt.order_type,
      status: kt.status,
      customerName: order?.customer_name || 'Guest',
      notes: order?.notes || undefined,
      items,
      createdAt: kt.created_at,
      updatedAt: kt.updated_at,
    };
  });
}

function getReservations() {
  return db
    .prepare('SELECT * FROM reservations ORDER BY created_at DESC')
    .all()
    .map((r) => ({
      id: r.id,
      code: r.code,
      customerName: r.customer_name,
      customerPhone: r.customer_phone,
      date: r.date,
      timeSlot: r.time_slot,
      partySize: Number(r.party_size),
      tablePreference: r.table_preference,
      specialRequest: r.special_request || undefined,
      status: r.status,
      createdAt: r.created_at,
    }));
}

function getReviews() {
  return db
    .prepare('SELECT * FROM reviews ORDER BY created_at DESC')
    .all()
    .map((r) => ({
      id: r.id,
      customerName: r.customer_name,
      dishName: r.dish_name || undefined,
      rating: Number(r.rating),
      comment: r.comment,
      tags: JSON.parse(r.tags_json || '[]'),
      ownerReply: r.owner_reply || undefined,
      featured: Boolean(r.featured),
      createdAt: r.created_at,
    }));
}

function getNextOrderNumber() {
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM orders').get();
  return `MP-${1001 + Number(countRow.cnt)}`;
}

function getNextKotNumber() {
  const countRow = db
    .prepare('SELECT COUNT(*) as cnt FROM kitchen_tickets')
    .get();
  return `KOT-${101 + Number(countRow.cnt)}`;
}

function createOrderRecord({
  tableNumber,
  orderType = 'dine_in',
  customerName,
  customerPhone = '',
  items,
  paymentMethod = 'counter',
  paymentStatus = 'unpaid',
  transactionRef = '',
  notes = '',
  autoAccept = false,
}) {
  const restaurant = getRestaurant();
  if (!restaurant.acceptingOrders) {
    throw new Error('Restaurant is currently not accepting new orders.');
  }
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Order must contain at least one item.');
  }

  const allDishes = getDishes();
  const allCombos = getCombos();

  const resolvedItems = [];
  let subtotal = 0;

  for (const rawItem of items) {
    const qty = Math.max(1, Number(rawItem.quantity) || 1);
    if (rawItem.type === 'combo') {
      const combo = allCombos.find((c) => c.id === rawItem.comboId);
      if (!combo || !combo.active) {
        throw new Error(`Combo "${rawItem.name || rawItem.comboId}" is unavailable.`);
      }
      const comboDishes = combo.dishIds
        .map((id) => allDishes.find((d) => d.id === id))
        .filter(Boolean);
      if (comboDishes.some((d) => !d.available)) {
        throw new Error(`One or more items in ${combo.name} are unavailable.`);
      }
      const unitPrice = combo.comboPrice;
      const totalPrice = unitPrice * qty;
      subtotal += totalPrice;
      resolvedItems.push({
        itemType: 'combo',
        menuItemId: null,
        comboId: combo.id,
        name: combo.name,
        quantity: qty,
        unitPrice,
        totalPrice,
        customisationsSummary: comboDishes.map((d) => d.name),
        specialInstructions: rawItem.specialInstructions || '',
      });
    } else {
      const dish = allDishes.find((d) => d.id === rawItem.dishId);
      if (!dish || !dish.available) {
        throw new Error(`Dish "${rawItem.name || rawItem.dishId}" is currently unavailable.`);
      }
      const selectedCustomisations = Array.isArray(rawItem.selectedCustomisations)
        ? rawItem.selectedCustomisations
        : [];
      // Validate modifier deltas against the dish's configured groups
      let extras = 0;
      const summaryLabels = [];
      for (const sel of selectedCustomisations) {
        const grp = dish.customisationGroups.find((g) => g.id === sel.groupId);
        const opt = grp?.options.find((o) => o.id === sel.optionId);
        if (opt) {
          extras += Number(opt.priceDelta) || 0;
          summaryLabels.push(opt.label);
        }
      }
      const unitPrice = dish.price + extras;
      const totalPrice = unitPrice * qty;
      subtotal += totalPrice;
      resolvedItems.push({
        itemType: 'dish',
        menuItemId: dish.id,
        comboId: null,
        name: dish.name,
        quantity: qty,
        unitPrice,
        totalPrice,
        customisationsSummary: summaryLabels,
        specialInstructions: rawItem.specialInstructions || '',
      });
    }
  }

  const taxAmount = Math.round((subtotal * restaurant.taxRatePercent) / 100);
  const serviceFee = Math.round(
    (subtotal * restaurant.serviceChargePercent) / 100
  );
  const totalAmount = subtotal + taxAmount + serviceFee;

  const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const orderNumber = getNextOrderNumber();
  const nowIso = new Date().toISOString();
  const initialStatus = autoAccept ? 'accepted' : 'new';

  db.prepare(`
    INSERT INTO orders (
      id, order_number, restaurant_id, table_number, order_type,
      customer_name, customer_phone, subtotal, discount_amount, discount_reason,
      tax_rate_percent, tax_amount, packaging_or_service_fee, total_amount,
      status, payment_status, payment_method, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    orderId,
    orderNumber,
    restaurant.id,
    String(tableNumber || 'Takeaway'),
    orderType,
    String(customerName || 'Guest Diner').trim(),
    String(customerPhone || '').trim(),
    subtotal,
    restaurant.taxRatePercent,
    taxAmount,
    serviceFee,
    totalAmount,
    initialStatus,
    paymentStatus,
    paymentMethod,
    notes || '',
    nowIso,
    nowIso
  );

  const insertItem = db.prepare(`
    INSERT INTO order_items (
      id, order_id, item_type, menu_item_id, combo_id, name,
      quantity, unit_price, total_price, customisations_json, special_instructions
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  resolvedItems.forEach((it, idx) => {
    insertItem.run(
      `oi-${orderId}-${idx}`,
      orderId,
      it.itemType,
      it.menuItemId,
      it.comboId,
      it.name,
      it.quantity,
      it.unitPrice,
      it.totalPrice,
      JSON.stringify(it.customisationsSummary),
      it.specialInstructions
    );
  });

  db.prepare(`
    INSERT INTO payments (id, order_id, method, amount, status, reference_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    `pay-${Date.now()}`,
    orderId,
    paymentMethod,
    totalAmount,
    paymentStatus,
    transactionRef || '',
    nowIso
  );

  if (autoAccept) {
    createKotForOrder(orderId, String(tableNumber || 'Takeaway'), orderType);
  }

  const [created] = mapOrders([
    db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId),
  ]);
  return created;
}

function createKotForOrder(orderId, tableNumber, orderType) {
  const existing = db
    .prepare('SELECT * FROM kitchen_tickets WHERE order_id = ?')
    .get(orderId);
  if (existing) return existing;
  const nowIso = new Date().toISOString();
  const kotId = `kot-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const kotNumber = getNextKotNumber();
  db.prepare(`
    INSERT INTO kitchen_tickets (id, kot_number, order_id, table_number, order_type, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'queued', ?, ?)
  `).run(kotId, kotNumber, orderId, tableNumber, orderType, nowIso, nowIso);
  return db.prepare('SELECT * FROM kitchen_tickets WHERE id = ?').get(kotId);
}

function computeAnalyticsFromDb() {
  const allOrders = getAllOrders();
  const validOrders = allOrders.filter(
    (o) => o.status !== 'cancelled' && o.status !== 'rejected'
  );
  const todayStr = new Date().toISOString().split('T')[0];

  const todayOrders = validOrders.filter((o) =>
    o.createdAt.startsWith(todayStr)
  );
  const todayRevenue = todayOrders.reduce((s, o) => s + o.totalAmount, 0);
  const totalRevenue = validOrders.reduce((s, o) => s + o.totalAmount, 0);
  const paidRevenue = validOrders
    .filter((o) => o.paymentStatus === 'paid')
    .reduce((s, o) => s + o.totalAmount, 0);

  const pendingOrders = allOrders.filter((o) => o.status === 'new').length;
  const activeOrders = allOrders.filter((o) =>
    ['new', 'accepted', 'preparing', 'ready', 'served'].includes(o.status)
  ).length;
  const completedOrders = allOrders.filter(
    (o) => o.status === 'completed'
  ).length;

  // Group real daily snapshots (returns empty array when 0 orders exist)
  const dailyMap = new Map();
  for (const o of validOrders) {
    const dayKey = o.createdAt.split('T')[0];
    const current = dailyMap.get(dayKey) || {
      dateLabel: dayKey,
      revenue: 0,
      orders: 0,
      avgOrderValue: 0,
    };
    current.revenue += o.totalAmount;
    current.orders += 1;
    current.avgOrderValue = Math.round(current.revenue / current.orders);
    dailyMap.set(dayKey, current);
  }

  return {
    totalOrders: validOrders.length,
    activeOrders,
    pendingOrders,
    completedOrders,
    todayRevenue,
    totalRevenue,
    paidRevenue,
    averageOrderValue:
      validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0,
    dailySeries: Array.from(dailyMap.values()).sort((a, b) =>
      a.dateLabel.localeCompare(b.dateLabel)
    ),
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const pathname = url.pathname;
  const method = req.method || 'GET';

  // Real-time SSE Stream
  if (method === 'GET' && pathname === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    sseClients.add(res);
    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 20000);
    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
    return;
  }

  try {
    // Health check
    if (method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true });
    }

    // Staff Authentication
    if (method === 'POST' && pathname === '/api/auth/login') {
      const body = await readBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const passcode = String(body.passcode || '').trim();
      const user = db
        .prepare('SELECT * FROM users WHERE lower(email) = ? AND active = 1')
        .get(email);
      if (!user || user.passcode_hash !== hashPasscode(passcode)) {
        return sendJson(res, 401, {
          error: 'Invalid email or passcode. Demo passcode is 2026.',
        });
      }
      const token = signToken(user);
      return sendJson(res, 200, {
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    }

    if (method === 'GET' && pathname === '/api/auth/me') {
      const user = getAuthUser(req);
      if (!user) return sendJson(res, 401, { error: 'Unauthorized' });
      return sendJson(res, 200, { user });
    }

    // Public Menu State (for QR customers & public landing)
    if (method === 'GET' && pathname === '/api/public/state') {
      const restaurant = getRestaurant();
      const categories = getCategories();
      const dishes = getDishes();
      const combos = getCombos();
      const recommendations = getRecommendations();
      const reviews = getReviews();
      const tables = db
        .prepare('SELECT * FROM dining_tables WHERE table_number <= ? ORDER BY table_number ASC')
        .all(restaurant.tableCount)
        .map((t) => ({
          id: t.id,
          tableNumber: Number(t.table_number),
          label: t.label,
          capacity: Number(t.capacity),
        }));

      return sendJson(res, 200, {
        restaurant,
        networkOrigin: getLanOrigin(req),
        tables,
        categories,
        dishes,
        combos,
        recommendations,
        reviews,
      });
    }

    // Customer: Get orders for their specific table (or by order number)
    if (method === 'GET' && pathname.startsWith('/api/orders/table/')) {
      const tableNum = decodeURIComponent(
        pathname.replace('/api/orders/table/', '')
      );
      const rows = db
        .prepare(
          'SELECT * FROM orders WHERE table_number = ? ORDER BY created_at DESC'
        )
        .all(tableNum);
      return sendJson(res, 200, { orders: mapOrders(rows) });
    }

    // Customer: Place Order via QR menu
    if (method === 'POST' && pathname === '/api/orders') {
      const body = await readBody(req);
      const order = createOrderRecord({
        tableNumber: body.tableNumber || 'Takeaway',
        orderType: body.orderType || 'dine_in',
        customerName: body.customerName,
        customerPhone: body.customerPhone,
        items: body.items,
        paymentMethod: body.paymentMethod || 'counter',
        paymentStatus: body.paymentStatus || 'unpaid',
        transactionRef: body.transactionRef || '',
        notes: body.notes || '',
        autoAccept: false,
      });
      broadcastSync('order_created', { orderNumber: order.orderNumber });
      return sendJson(res, 201, { order });
    }

    // Customer: Book Table Reservation
    if (method === 'POST' && pathname === '/api/reservations') {
      const body = await readBody(req);
      const restaurant = getRestaurant();
      const id = `res-${Date.now()}`;
      const code = `GT-${Math.floor(100 + Math.random() * 899)}`;
      const nowIso = new Date().toISOString();
      db.prepare(`
        INSERT INTO reservations (
          id, restaurant_id, code, customer_name, customer_phone, date,
          time_slot, party_size, table_preference, special_request, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?)
      `).run(
        id,
        restaurant.id,
        code,
        String(body.customerName || '').trim(),
        String(body.customerPhone || '').trim(),
        String(body.date || ''),
        String(body.timeSlot || ''),
        Number(body.partySize) || 2,
        String(body.tablePreference || 'Garden Courtyard'),
        String(body.specialRequest || ''),
        nowIso
      );
      const created = getReservations().find((r) => r.id === id);
      broadcastSync('reservation_created', { code });
      return sendJson(res, 201, { reservation: created });
    }

    // Customer: Submit Review
    if (method === 'POST' && pathname === '/api/reviews') {
      const body = await readBody(req);
      const restaurant = getRestaurant();
      const id = `rev-${Date.now()}`;
      const nowIso = new Date().toISOString();
      db.prepare(`
        INSERT INTO reviews (
          id, restaurant_id, customer_name, dish_name, rating, comment, tags_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        restaurant.id,
        String(body.customerName || 'Guest Diner').trim(),
        String(body.dishName || ''),
        Math.min(5, Math.max(1, Number(body.rating) || 5)),
        String(body.comment || '').trim(),
        JSON.stringify(Array.isArray(body.tags) ? body.tags : []),
        nowIso
      );
      const created = getReviews().find((r) => r.id === id);
      broadcastSync('review_created', { id });
      return sendJson(res, 201, { review: created });
    }

    // All /api/admin/* endpoints require valid staff token
    if (pathname.startsWith('/api/admin/')) {
      const authUser = getAuthUser(req);
      if (!authUser) {
        return sendJson(res, 401, { error: 'Authentication required' });
      }

      const requireRoles = (allowed) => {
        if (!allowed.includes(authUser.role)) {
          sendJson(res, 403, {
            error: `Access denied for role "${authUser.role}".`,
          });
          return false;
        }
        return true;
      };

      // Admin full operational snapshot
      if (method === 'GET' && pathname === '/api/admin/state') {
        const restaurant = getRestaurant();
        const categories = getCategories();
        const dishes = getDishes();
        const combos = getCombos();
        const recommendations = getRecommendations();
        const orders = getAllOrders();
        const kitchenTickets = getKitchenTickets();
        const reservations = getReservations();
        const reviews = getReviews();
        const metrics =
          authUser.role === 'owner'
            ? computeAnalyticsFromDb()
            : {
                totalOrders: 0,
                activeOrders: 0,
                pendingOrders: 0,
                completedOrders: 0,
                todayRevenue: 0,
                totalRevenue: 0,
                paidRevenue: 0,
                averageOrderValue: 0,
                dailySeries: [],
              };
        const staff = db
          .prepare('SELECT id, name, email, role, active FROM users')
          .all()
          .map((u) => ({
            id: u.id,
            name: u.name,
            email: u.email,
            role: u.role,
            active: Boolean(u.active),
          }));

        return sendJson(res, 200, {
          restaurant,
          networkOrigin: getLanOrigin(req),
          categories,
          dishes,
          combos,
          recommendations,
          orders,
          kitchenTickets,
          reservations,
          reviews,
          metrics,
          staff,
        });
      }

      // POS Staff creates walk-in / takeaway / delivery order
      if (method === 'POST' && pathname === '/api/admin/orders') {
        if (!requireRoles(['owner', 'manager', 'cashier'])) return;
        const body = await readBody(req);
        const order = createOrderRecord({
          tableNumber: body.tableNumber || 'Takeaway',
          orderType: body.orderType || 'dine_in',
          customerName: body.customerName || 'Walk-in Guest',
          customerPhone: body.customerPhone || '',
          items: body.items,
          paymentMethod: body.paymentMethod || 'counter',
          paymentStatus: body.paymentStatus || 'unpaid',
          notes: body.notes || '',
          autoAccept: Boolean(body.autoAccept ?? true),
        });
        broadcastSync('order_created', { orderNumber: order.orderNumber });
        return sendJson(res, 201, { order });
      }

      // Order Status & KOT Workflow Transition
      if (
        method === 'PATCH' &&
        pathname.match(/^\/api\/admin\/orders\/[^/]+\/status$/)
      ) {
        const id = pathname.split('/')[4];
        const body = await readBody(req);
        const nextStatus = String(body.status || '');
        const reason = String(body.reason || '').trim();

        const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
        if (!order) return sendJson(res, 404, { error: 'Order not found' });

        if (
          ['rejected', 'cancelled'].includes(nextStatus) &&
          !requireRoles(['owner', 'manager', 'cashier'])
        ) {
          return;
        }
        if (
          nextStatus === 'accepted' &&
          !requireRoles(['owner', 'manager', 'cashier'])
        ) {
          return;
        }
        if (
          ['preparing', 'ready', 'served'].includes(nextStatus) &&
          !requireRoles(['owner', 'manager', 'cashier', 'kitchen'])
        ) {
          return;
        }
        if (
          nextStatus === 'completed' &&
          !requireRoles(['owner', 'manager', 'cashier'])
        ) {
          return;
        }

        const nowIso = new Date().toISOString();
        db.prepare(
          'UPDATE orders SET status = ?, cancellation_reason = ?, updated_at = ? WHERE id = ?'
        ).run(
          nextStatus,
          reason || order.cancellation_reason || '',
          nowIso,
          id
        );

        // Generate KOT when accepted
        if (nextStatus === 'accepted') {
          createKotForOrder(id, order.table_number, order.order_type);
        }

        // Sync KOT status when kitchen progresses order
        if (['preparing', 'ready', 'served'].includes(nextStatus)) {
          const existingKot = db
            .prepare('SELECT id FROM kitchen_tickets WHERE order_id = ?')
            .get(id);
          if (!existingKot) {
            createKotForOrder(id, order.table_number, order.order_type);
          }
          db.prepare(
            'UPDATE kitchen_tickets SET status = ?, updated_at = ? WHERE order_id = ?'
          ).run(nextStatus, nowIso, id);
        }
        if (nextStatus === 'completed') {
          db.prepare(
            "UPDATE kitchen_tickets SET status = 'served', updated_at = ? WHERE order_id = ?"
          ).run(nowIso, id);
        }

        broadcastSync('order_updated', { id, status: nextStatus });
        const [updated] = mapOrders([
          db.prepare('SELECT * FROM orders WHERE id = ?').get(id),
        ]);
        return sendJson(res, 200, { order: updated });
      }

      // Apply Discount on Order / Bill
      if (
        method === 'PATCH' &&
        pathname.match(/^\/api\/admin\/orders\/[^/]+\/discount$/)
      ) {
        if (!requireRoles(['owner', 'manager', 'cashier'])) return;
        const id = pathname.split('/')[4];
        const body = await readBody(req);
        const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
        if (!order) return sendJson(res, 404, { error: 'Order not found' });

        const subtotal = Number(order.subtotal);
        const discountAmount = Math.min(
          subtotal,
          Math.max(0, Number(body.discountAmount) || 0)
        );
        const taxable = Math.max(0, subtotal - discountAmount);
        const taxAmount = Math.round(
          (taxable * Number(order.tax_rate_percent)) / 100
        );
        const totalAmount =
          taxable + taxAmount + Number(order.packaging_or_service_fee || 0);
        const nowIso = new Date().toISOString();

        db.prepare(`
          UPDATE orders
          SET discount_amount = ?, discount_reason = ?, tax_amount = ?, total_amount = ?, updated_at = ?
          WHERE id = ?
        `).run(
          discountAmount,
          String(body.discountReason || ''),
          taxAmount,
          totalAmount,
          nowIso,
          id
        );

        broadcastSync('order_updated', { id });
        const [updated] = mapOrders([
          db.prepare('SELECT * FROM orders WHERE id = ?').get(id),
        ]);
        return sendJson(res, 200, { order: updated });
      }

      // Payment Settlement / Refund Tracking
      if (
        method === 'POST' &&
        pathname.match(/^\/api\/admin\/orders\/[^/]+\/payment$/)
      ) {
        if (!requireRoles(['owner', 'manager', 'cashier'])) return;
        const id = pathname.split('/')[4];
        const body = await readBody(req);
        const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
        if (!order) return sendJson(res, 404, { error: 'Order not found' });

        const paymentStatus = String(body.paymentStatus || 'paid');
        const paymentMethod = String(body.method || order.payment_method);
        const referenceId =
          String(body.referenceId || '').trim() ||
          `POS-${Date.now().toString(36).toUpperCase()}`;
        const nowIso = new Date().toISOString();

        db.prepare(
          'UPDATE orders SET payment_status = ?, payment_method = ?, updated_at = ? WHERE id = ?'
        ).run(paymentStatus, paymentMethod, nowIso, id);

        db.prepare(`
          INSERT INTO payments (id, order_id, method, amount, status, reference_id, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(
          `pay-${Date.now()}`,
          id,
          paymentMethod,
          Number(order.total_amount),
          paymentStatus,
          referenceId,
          nowIso
        );

        broadcastSync('payment_updated', { id, paymentStatus });
        const [updated] = mapOrders([
          db.prepare('SELECT * FROM orders WHERE id = ?').get(id),
        ]);
        return sendJson(res, 200, { order: updated });
      }

      // Dish availability toggle
      if (
        method === 'PATCH' &&
        pathname.match(/^\/api\/admin\/dishes\/[^/]+\/availability$/)
      ) {
        if (!requireRoles(['owner', 'manager', 'kitchen'])) return;
        const id = pathname.split('/')[4];
        const body = await readBody(req);
        const dish = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
        if (!dish) return sendJson(res, 404, { error: 'Dish not found' });

        const nextStock =
          body.stockStatus ||
          (dish.available ? 'out_of_stock' : 'in_stock');
        const nextAvail =
          typeof body.available === 'boolean'
            ? body.available
            : nextStock !== 'out_of_stock';

        db.prepare(
          'UPDATE menu_items SET available = ?, stock_status = ? WHERE id = ?'
        ).run(nextAvail ? 1 : 0, nextStock, id);
        broadcastSync('menu_updated', { id });
        return sendJson(res, 200, { ok: true });
      }

      // Create / Update Dish
      if (method === 'POST' && pathname === '/api/admin/dishes') {
        if (!requireRoles(['owner', 'manager'])) return;
        const body = await readBody(req);
        const restaurant = getRestaurant();
        const id = body.id || `dish-${Date.now()}`;
        const existing = db
          .prepare('SELECT id FROM menu_items WHERE id = ?')
          .get(id);

        if (existing) {
          db.prepare(`
            UPDATE menu_items
            SET name = ?, description = ?, price = ?, category_id = ?, dietary = ?,
                image = ?, available = ?, stock_status = ?, prep_time_mins = ?,
                tags_json = ?, featured = ?, customisation_groups_json = ?
            WHERE id = ?
          `).run(
            body.name,
            body.description || '',
            Number(body.price) || 0,
            body.categoryId,
            body.dietary || 'veg',
            body.image || '/images/chicken-burger.jpg',
            body.available === false ? 0 : 1,
            body.stockStatus || 'in_stock',
            Number(body.prepTimeMins) || 12,
            JSON.stringify(body.tags || []),
            body.featured ? 1 : 0,
            JSON.stringify(body.customisationGroups || []),
            id
          );
        } else {
          db.prepare(`
            INSERT INTO menu_items (
              id, restaurant_id, category_id, name, description, price, dietary,
              image, available, stock_status, prep_time_mins, tags_json, featured, customisation_groups_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            id,
            restaurant.id,
            body.categoryId || 'cat-starters',
            body.name,
            body.description || '',
            Number(body.price) || 0,
            body.dietary || 'veg',
            body.image || '/images/chicken-burger.jpg',
            body.available === false ? 0 : 1,
            body.stockStatus || 'in_stock',
            Number(body.prepTimeMins) || 12,
            JSON.stringify(body.tags || []),
            body.featured ? 1 : 0,
            JSON.stringify(body.customisationGroups || [])
          );
        }
        broadcastSync('menu_updated', { id });
        return sendJson(res, 200, { id });
      }

      if (
        method === 'DELETE' &&
        pathname.match(/^\/api\/admin\/dishes\/[^/]+$/)
      ) {
        if (!requireRoles(['owner', 'manager'])) return;
        const id = pathname.split('/')[4];
        db.prepare('DELETE FROM menu_items WHERE id = ?').run(id);
        broadcastSync('menu_updated', { id });
        return sendJson(res, 200, { ok: true });
      }

      // Categories
      if (method === 'POST' && pathname === '/api/admin/categories') {
        if (!requireRoles(['owner', 'manager'])) return;
        const body = await readBody(req);
        const restaurant = getRestaurant();
        const id = body.id || `cat-${Date.now()}`;
        const existing = db
          .prepare('SELECT id FROM menu_categories WHERE id = ?')
          .get(id);
        if (existing) {
          db.prepare(
            'UPDATE menu_categories SET name = ?, slug = ?, description = ?, sort_order = ?, visible = ? WHERE id = ?'
          ).run(
            body.name,
            body.slug,
            body.description || '',
            Number(body.sortOrder) || 1,
            body.visible === false ? 0 : 1,
            id
          );
        } else {
          db.prepare(
            'INSERT INTO menu_categories (id, restaurant_id, name, slug, description, sort_order, visible) VALUES (?, ?, ?, ?, ?, ?, ?)'
          ).run(
            id,
            restaurant.id,
            body.name,
            body.slug,
            body.description || '',
            Number(body.sortOrder) || 1,
            body.visible === false ? 0 : 1
          );
        }
        broadcastSync('menu_updated', { id });
        return sendJson(res, 200, { id });
      }

      if (
        method === 'PATCH' &&
        pathname.match(/^\/api\/admin\/categories\/[^/]+\/visibility$/)
      ) {
        if (!requireRoles(['owner', 'manager'])) return;
        const id = pathname.split('/')[4];
        const cat = db
          .prepare('SELECT visible FROM menu_categories WHERE id = ?')
          .get(id);
        if (cat) {
          db.prepare(
            'UPDATE menu_categories SET visible = ? WHERE id = ?'
          ).run(cat.visible ? 0 : 1, id);
          broadcastSync('menu_updated', { id });
        }
        return sendJson(res, 200, { ok: true });
      }

      // Combos
      if (method === 'POST' && pathname === '/api/admin/combos') {
        if (!requireRoles(['owner', 'manager'])) return;
        const body = await readBody(req);
        const restaurant = getRestaurant();
        const id = body.id || `combo-${Date.now()}`;
        const existing = db
          .prepare('SELECT id FROM combos WHERE id = ?')
          .get(id);
        if (existing) {
          db.prepare(
            'UPDATE combos SET name = ?, tagline = ?, dish_ids_json = ?, combo_price = ?, active = ?, badge_text = ? WHERE id = ?'
          ).run(
            body.name,
            body.tagline || '',
            JSON.stringify(body.dishIds || []),
            Number(body.comboPrice) || 0,
            body.active === false ? 0 : 1,
            body.badgeText || '',
            id
          );
        } else {
          db.prepare(
            'INSERT INTO combos (id, restaurant_id, name, tagline, dish_ids_json, combo_price, active, badge_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
          ).run(
            id,
            restaurant.id,
            body.name,
            body.tagline || '',
            JSON.stringify(body.dishIds || []),
            Number(body.comboPrice) || 0,
            body.active === false ? 0 : 1,
            body.badgeText || ''
          );
        }
        broadcastSync('menu_updated', { id });
        return sendJson(res, 200, { id });
      }

      if (
        method === 'PATCH' &&
        pathname.match(/^\/api\/admin\/combos\/[^/]+\/toggle$/)
      ) {
        if (!requireRoles(['owner', 'manager'])) return;
        const id = pathname.split('/')[4];
        const c = db.prepare('SELECT active FROM combos WHERE id = ?').get(id);
        if (c) {
          db.prepare('UPDATE combos SET active = ? WHERE id = ?').run(
            c.active ? 0 : 1,
            id
          );
          broadcastSync('menu_updated', { id });
        }
        return sendJson(res, 200, { ok: true });
      }

      if (
        method === 'DELETE' &&
        pathname.match(/^\/api\/admin\/combos\/[^/]+$/)
      ) {
        if (!requireRoles(['owner', 'manager'])) return;
        const id = pathname.split('/')[4];
        db.prepare('DELETE FROM combos WHERE id = ?').run(id);
        broadcastSync('menu_updated', { id });
        return sendJson(res, 200, { ok: true });
      }

      // Recommendations
      if (method === 'POST' && pathname === '/api/admin/recommendations') {
        if (!requireRoles(['owner', 'manager'])) return;
        const body = await readBody(req);
        db.prepare(
          'DELETE FROM recommendation_rules WHERE dish_id = ? AND recommended_dish_id = ?'
        ).run(body.dishId, body.recommendedDishId);
        db.prepare(
          'INSERT INTO recommendation_rules (id, dish_id, recommended_dish_id, label, priority) VALUES (?, ?, ?, ?, ?)'
        ).run(
          `rec-${Date.now()}`,
          body.dishId,
          body.recommendedDishId,
          body.label,
          Number(body.priority) || 1
        );
        broadcastSync('menu_updated', {});
        return sendJson(res, 200, { ok: true });
      }

      if (method === 'DELETE' && pathname === '/api/admin/recommendations') {
        if (!requireRoles(['owner', 'manager'])) return;
        const body = await readBody(req);
        db.prepare(
          'DELETE FROM recommendation_rules WHERE dish_id = ? AND recommended_dish_id = ?'
        ).run(body.dishId, body.recommendedDishId);
        broadcastSync('menu_updated', {});
        return sendJson(res, 200, { ok: true });
      }

      // Reservations & Reviews
      if (
        method === 'PATCH' &&
        pathname.match(/^\/api\/admin\/reservations\/[^/]+$/)
      ) {
        if (!requireRoles(['owner', 'manager', 'cashier'])) return;
        const id = pathname.split('/')[4];
        const body = await readBody(req);
        db.prepare('UPDATE reservations SET status = ? WHERE id = ?').run(
          body.status,
          id
        );
        broadcastSync('reservation_updated', { id });
        return sendJson(res, 200, { ok: true });
      }

      if (
        method === 'PATCH' &&
        pathname.match(/^\/api\/admin\/reviews\/[^/]+$/)
      ) {
        if (!requireRoles(['owner', 'manager'])) return;
        const id = pathname.split('/')[4];
        const body = await readBody(req);
        if (typeof body.ownerReply === 'string') {
          db.prepare('UPDATE reviews SET owner_reply = ? WHERE id = ?').run(
            body.ownerReply,
            id
          );
        }
        if (typeof body.featured === 'boolean') {
          db.prepare('UPDATE reviews SET featured = ? WHERE id = ?').run(
            body.featured ? 1 : 0,
            id
          );
        }
        broadcastSync('review_updated', { id });
        return sendJson(res, 200, { ok: true });
      }

      // Restaurant Settings
      if (method === 'PATCH' && pathname === '/api/admin/settings') {
        if (!requireRoles(['owner'])) return;
        const body = await readBody(req);
        const current = getRestaurant();
        const nextTableCount = Math.min(
          20,
          Math.max(1, Number(body.tableCount ?? current.tableCount))
        );
        db.prepare(`
          UPDATE restaurants
          SET name = ?, location = ?, opening_hours = ?, upi_vpa = ?,
              whatsapp_number = ?, tax_rate_percent = ?, table_count = ?, accepting_orders = ?
          WHERE id = ?
        `).run(
          body.name ?? current.name,
          body.location ?? current.location,
          body.openingHours ?? current.openingHours,
          body.upiVpa ?? current.upiVpa,
          body.whatsappNumber ?? current.whatsappNumber,
          Number(body.taxRatePercent ?? current.taxRatePercent),
          nextTableCount,
          body.acceptingOrders === false ? 0 : 1,
          current.id
        );
        // Ensure tables 1..nextTableCount exist in dining_tables
        const insertTable = db.prepare(
          'INSERT OR IGNORE INTO dining_tables (id, restaurant_id, table_number, label, capacity) VALUES (?, ?, ?, ?, ?)'
        );
        for (let i = 1; i <= nextTableCount; i += 1) {
          insertTable.run(
            `table-${i}`,
            current.id,
            i,
            `Table ${String(i).padStart(2, '0')}`,
            i >= 12 ? 6 : 4
          );
        }
        broadcastSync('settings_updated', {});
        return sendJson(res, 200, { restaurant: getRestaurant() });
      }

      // Clear all transactional orders/KOTs/payments (clean reset for testing)
      if (method === 'POST' && pathname === '/api/admin/reset-transactions') {
        if (!requireRoles(['owner'])) return;
        db.exec(`
          DELETE FROM payments;
          DELETE FROM kitchen_tickets;
          DELETE FROM order_items;
          DELETE FROM orders;
          DELETE FROM reservations;
          DELETE FROM reviews;
        `);
        broadcastSync('transactions_reset', {});
        return sendJson(res, 200, { ok: true });
      }
    }

    return sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    return sendJson(res, 400, {
      error: err instanceof Error ? err.message : 'Request failed',
    });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`MenuPulse SQLite API + SSE running on http://127.0.0.1:${PORT}`);
});

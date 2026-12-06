import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  db,
  hashPasscode,
  initDatabase,
  verifyPasscode,
} from './db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.MENUPULSE_API_PORT || 3001);

function loadOrCreateTokenSecret() {
  if (process.env.MENUPULSE_TOKEN_SECRET) {
    return process.env.MENUPULSE_TOKEN_SECRET;
  }
  const secretPath = path.join(__dirname, '.token-secret');
  try {
    const existing = fs.readFileSync(secretPath, 'utf8').trim();
    if (existing.length >= 32) return existing;
  } catch {
    // Generate fresh cryptographically random secret
  }
  const generated = crypto.randomBytes(32).toString('hex');
  try {
    fs.writeFileSync(secretPath, generated, { mode: 0o600 });
  } catch {
    // Ignore read-only environments
  }
  return generated;
}

const TOKEN_SECRET = loadOrCreateTokenSecret();

initDatabase();

// Connected SSE clients
const sseClients = new Set();

// Sliding-window login rate limiter (max 8 attempts per 5 minutes per IP+email)
const loginAttempts = new Map();
const RATE_WINDOW_MS = 5 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 8;

function checkLoginRateLimit(key) {
  const now = Date.now();
  const timestamps = (loginAttempts.get(key) || []).filter(
    (t) => now - t < RATE_WINDOW_MS
  );
  if (timestamps.length >= MAX_LOGIN_ATTEMPTS) {
    const oldest = timestamps[0];
    const retryAfterSec = Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000);
    return { allowed: false, retryAfterSec };
  }
  timestamps.push(now);
  loginAttempts.set(key, timestamps);
  return { allowed: true, retryAfterSec: 0 };
}

function clearLoginRateLimit(key) {
  loginAttempts.delete(key);
}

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
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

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

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...SECURITY_HEADERS,
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let settled = false;
    req.on('data', (chunk) => {
      if (settled) return;
      raw += chunk;
      if (raw.length > 2_000_000) {
        settled = true;
        req.destroy();
        reject(new Error('Payload exceeds 2MB limit'));
      }
    });
    req.on('end', () => {
      if (settled) return;
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
  });
}

function isSafeImageSrc(src) {
  if (typeof src !== 'string') return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/images/')) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed)) {
    return trimmed.length <= 2_000_000;
  }
  return false;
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
  if (rows.length === 0) return [];
  const orderIds = rows.map((o) => o.id);
  const placeholders = orderIds.map(() => '?').join(',');

  const allItems = db
    .prepare(`SELECT * FROM order_items WHERE order_id IN (${placeholders})`)
    .all(...orderIds);
  const allKots = db
    .prepare(`SELECT * FROM kitchen_tickets WHERE order_id IN (${placeholders})`)
    .all(...orderIds);
  const allPayments = db
    .prepare(
      `SELECT * FROM payments WHERE order_id IN (${placeholders}) ORDER BY created_at DESC`
    )
    .all(...orderIds);

  const itemsByOrder = new Map();
  for (const i of allItems) {
    const arr = itemsByOrder.get(i.order_id) || [];
    arr.push({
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
    });
    itemsByOrder.set(i.order_id, arr);
  }

  const kotByOrder = new Map();
  for (const k of allKots) {
    kotByOrder.set(k.order_id, k);
  }

  const payByOrder = new Map();
  for (const p of allPayments) {
    if (!payByOrder.has(p.order_id)) {
      payByOrder.set(p.order_id, p);
    }
  }

  return rows.map((o) => {
    const kot = kotByOrder.get(o.id);
    const payment = payByOrder.get(o.id);

    return {
      id: o.id,
      orderNumber: o.order_number,
      tableNumber: o.table_number,
      orderType: o.order_type,
      customerName: o.customer_name,
      customerPhone: o.customer_phone,
      items: itemsByOrder.get(o.id) || [],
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
  const rows = db
    .prepare(
      `SELECT kt.*, o.order_number, o.customer_name, o.notes
       FROM kitchen_tickets kt
       JOIN orders o ON o.id = kt.order_id
       ORDER BY kt.created_at ASC`
    )
    .all();
  if (rows.length === 0) return [];

  const orderIds = rows.map((r) => r.order_id);
  const placeholders = orderIds.map(() => '?').join(',');
  const allItems = db
    .prepare(`SELECT * FROM order_items WHERE order_id IN (${placeholders})`)
    .all(...orderIds);

  const itemsByOrder = new Map();
  for (const i of allItems) {
    const arr = itemsByOrder.get(i.order_id) || [];
    arr.push({
      name: i.name,
      quantity: Number(i.quantity),
      customisationsSummary: JSON.parse(i.customisations_json || '[]'),
      specialInstructions: i.special_instructions || undefined,
    });
    itemsByOrder.set(i.order_id, arr);
  }

  return rows.map((kt) => ({
    id: kt.id,
    kotNumber: kt.kot_number,
    orderId: kt.order_id,
    orderNumber: kt.order_number,
    tableNumber: kt.table_number,
    orderType: kt.order_type,
    status: kt.status,
    customerName: kt.customer_name || 'Guest',
    notes: kt.notes || undefined,
    items: itemsByOrder.get(kt.order_id) || [],
    createdAt: kt.created_at,
    updatedAt: kt.updated_at,
  }));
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

function nextSequence(name, defaultStart) {
  db.prepare('INSERT OR IGNORE INTO counters (name, seq) VALUES (?, ?)').run(
    name,
    defaultStart - 1
  );
  const row = db
    .prepare(
      'UPDATE counters SET seq = seq + 1 WHERE name = ? RETURNING seq'
    )
    .get(name);
  return Number(row.seq);
}

function runInTransaction(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const res = fn();
    db.exec('COMMIT');
    return res;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback error
    }
    throw err;
  }
}

function createKotForOrder(orderId, tableNumber, orderType) {
  const existing = db
    .prepare('SELECT * FROM kitchen_tickets WHERE order_id = ?')
    .get(orderId);
  if (existing) return existing;
  const nowIso = new Date().toISOString();
  const kotId = `kot-${crypto.randomUUID()}`;
  const kotNumber = `KOT-${nextSequence('kot', 101)}`;
  db.prepare(`
    INSERT INTO kitchen_tickets (id, kot_number, order_id, table_number, order_type, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'queued', ?, ?)
  `).run(kotId, kotNumber, orderId, tableNumber, orderType, nowIso, nowIso);
  return db.prepare('SELECT * FROM kitchen_tickets WHERE id = ?').get(kotId);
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
  const ALLOWED_TYPES = ['dine_in', 'takeaway', 'delivery'];
  const ALLOWED_METHODS = ['upi', 'cash', 'card', 'counter', 'whatsapp'];
  const ALLOWED_PAY_STATUS = ['unpaid', 'pending', 'paid', 'refunded'];

  if (!ALLOWED_TYPES.includes(orderType)) {
    throw new Error('Invalid order type.');
  }
  if (!ALLOWED_METHODS.includes(paymentMethod)) {
    throw new Error('Invalid payment method.');
  }
  if (!ALLOWED_PAY_STATUS.includes(paymentStatus)) {
    throw new Error('Invalid payment status.');
  }

  const cleanName = String(customerName || '').trim();
  if (!cleanName) {
    throw new Error('Customer name is required.');
  }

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
    const qty = Math.min(50, Math.max(1, Math.floor(Number(rawItem.quantity) || 1)));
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
        specialInstructions: String(rawItem.specialInstructions || '').slice(0, 200),
      });
    } else {
      const dish = allDishes.find((d) => d.id === rawItem.dishId);
      if (!dish || !dish.available) {
        throw new Error(`Dish "${rawItem.name || rawItem.dishId}" is currently unavailable.`);
      }
      const selectedCustomisations = Array.isArray(rawItem.selectedCustomisations)
        ? rawItem.selectedCustomisations
        : [];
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
        specialInstructions: String(rawItem.specialInstructions || '').slice(0, 200),
      });
    }
  }

  const taxAmount = Math.round((subtotal * restaurant.taxRatePercent) / 100);
  const serviceFee = Math.round(
    (subtotal * restaurant.serviceChargePercent) / 100
  );
  const totalAmount = subtotal + taxAmount + serviceFee;

  const orderId = `ord-${crypto.randomUUID()}`;
  const nowIso = new Date().toISOString();
  const initialStatus = autoAccept ? 'accepted' : 'new';

  return runInTransaction(() => {
    const orderNumber = `MP-${nextSequence('order', 1001)}`;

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
      String(tableNumber || 'Takeaway').slice(0, 24),
      orderType,
      cleanName.slice(0, 80),
      String(customerPhone || '').trim().slice(0, 32),
      subtotal,
      restaurant.taxRatePercent,
      taxAmount,
      serviceFee,
      totalAmount,
      initialStatus,
      paymentStatus,
      paymentMethod,
      String(notes || '').slice(0, 240),
      nowIso,
      nowIso
    );

    const insertItem = db.prepare(`
      INSERT INTO order_items (
        id, order_id, item_type, menu_item_id, combo_id, name,
        quantity, unit_price, total_price, customisations_json, special_instructions
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    resolvedItems.forEach((it) => {
      insertItem.run(
        `oi-${crypto.randomUUID()}`,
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
      `pay-${crypto.randomUUID()}`,
      orderId,
      paymentMethod,
      totalAmount,
      paymentStatus,
      String(transactionRef || '').slice(0, 64),
      nowIso
    );

    if (autoAccept) {
      createKotForOrder(orderId, String(tableNumber || 'Takeaway'), orderType);
    }

    const [created] = mapOrders([
      db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId),
    ]);
    return created;
  });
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

const VALID_TRANSITIONS = {
  new: ['accepted', 'rejected', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['served', 'completed', 'cancelled'],
  served: ['completed', 'cancelled'],
  completed: [],
  rejected: [],
  cancelled: [],
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const pathname = url.pathname;
  const method = req.method || 'GET';

  if (method === 'OPTIONS') {
    res.writeHead(204, SECURITY_HEADERS);
    return res.end();
  }

  // Real-time SSE Stream
  if (method === 'GET' && pathname === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      ...SECURITY_HEADERS,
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
    if (method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true });
    }

    // Staff Authentication with rate-limiting & scrypt verification
    if (method === 'POST' && pathname === '/api/auth/login') {
      const body = await readBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const passcode = String(body.passcode || '').trim();
      const clientIp = req.socket.remoteAddress || 'local';
      const rateKey = `${clientIp}:${email}`;

      const rateCheck = checkLoginRateLimit(rateKey);
      if (!rateCheck.allowed) {
        return sendJson(
          res,
          429,
          {
            error: `Too many failed attempts. Try again in ${rateCheck.retryAfterSec}s.`,
          },
          { 'Retry-After': String(rateCheck.retryAfterSec) }
        );
      }

      const user = db
        .prepare('SELECT * FROM users WHERE lower(email) = ? AND active = 1')
        .get(email);

      if (!user || !verifyPasscode(passcode, user.passcode_hash)) {
        return sendJson(res, 401, {
          error: 'Invalid email or passcode. Demo passcode is 2026.',
        });
      }

      clearLoginRateLimit(rateKey);

      // Seamless upgrade of legacy SHA-256 hash to salted scrypt
      if (!String(user.passcode_hash).startsWith('scrypt:')) {
        db.prepare('UPDATE users SET passcode_hash = ? WHERE id = ?').run(
          hashPasscode(passcode),
          user.id
        );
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

    // Public Menu State
    if (method === 'GET' && pathname === '/api/public/state') {
      const restaurant = getRestaurant();
      const categories = getCategories();
      const dishes = getDishes();
      const combos = getCombos();
      const recommendations = getRecommendations();
      const reviews = getReviews();
      const tables = db
        .prepare(
          'SELECT * FROM dining_tables WHERE table_number <= ? ORDER BY table_number ASC'
        )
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

    // Customer: Get orders for their specific table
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

    // Customer: Place Order via QR menu (server enforces paymentStatus integrity)
    if (method === 'POST' && pathname === '/api/orders') {
      const body = await readBody(req);
      const paymentMethod = String(body.paymentMethod || 'counter');
      if (!['upi', 'counter', 'whatsapp'].includes(paymentMethod)) {
        return sendJson(res, 400, { error: 'Unsupported customer payment method.' });
      }

      const txRef = String(body.transactionRef || '').trim();
      let safePaymentStatus = 'unpaid';
      if (paymentMethod === 'whatsapp') {
        safePaymentStatus = 'pending';
      } else if (paymentMethod === 'upi') {
        // Only permit simulated test-paid if explicit TEST-UPI reference was generated
        safePaymentStatus = /^TEST-UPI-[A-Z0-9]+$/i.test(txRef)
          ? 'paid'
          : 'pending';
      }

      const order = createOrderRecord({
        tableNumber: body.tableNumber || 'Takeaway',
        orderType: body.orderType || 'dine_in',
        customerName: body.customerName,
        customerPhone: body.customerPhone,
        items: body.items,
        paymentMethod,
        paymentStatus: safePaymentStatus,
        transactionRef: txRef,
        notes: body.notes || '',
        autoAccept: false,
      });
      broadcastSync('order_created', { orderNumber: order.orderNumber });
      return sendJson(res, 201, { order });
    }

    // Customer: Book Table Reservation
    if (method === 'POST' && pathname === '/api/reservations') {
      const body = await readBody(req);
      const customerName = String(body.customerName || '').trim();
      const customerPhone = String(body.customerPhone || '').trim();
      const date = String(body.date || '').trim();
      const timeSlot = String(body.timeSlot || '').trim();
      const partySize = Math.floor(Number(body.partySize));

      if (!customerName || !customerPhone || !date || !timeSlot) {
        return sendJson(res, 400, {
          error: 'Name, phone, date, and time slot are required.',
        });
      }
      if (!Number.isFinite(partySize) || partySize < 1 || partySize > 20) {
        return sendJson(res, 400, { error: 'Party size must be between 1 and 20.' });
      }

      const restaurant = getRestaurant();
      const id = `res-${crypto.randomUUID()}`;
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
        customerName.slice(0, 80),
        customerPhone.slice(0, 32),
        date.slice(0, 20),
        timeSlot.slice(0, 20),
        partySize,
        String(body.tablePreference || 'Garden Courtyard').slice(0, 60),
        String(body.specialRequest || '').slice(0, 240),
        nowIso
      );
      const created = getReservations().find((r) => r.id === id);
      broadcastSync('reservation_created', { code });
      return sendJson(res, 201, { reservation: created });
    }

    // Customer: Submit Review
    if (method === 'POST' && pathname === '/api/reviews') {
      const body = await readBody(req);
      const comment = String(body.comment || '').trim();
      if (comment.length < 3) {
        return sendJson(res, 400, {
          error: 'Review comment must be at least 3 characters.',
        });
      }
      const restaurant = getRestaurant();
      const id = `rev-${crypto.randomUUID()}`;
      const nowIso = new Date().toISOString();
      db.prepare(`
        INSERT INTO reviews (
          id, restaurant_id, customer_name, dish_name, rating, comment, tags_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        restaurant.id,
        String(body.customerName || 'Guest Diner').trim().slice(0, 80),
        String(body.dishName || '').slice(0, 80),
        Math.min(5, Math.max(1, Math.round(Number(body.rating) || 5))),
        comment.slice(0, 600),
        JSON.stringify(
          Array.isArray(body.tags) ? body.tags.slice(0, 8).map(String) : []
        ),
        nowIso
      );
      const created = getReviews().find((r) => r.id === id);
      broadcastSync('review_created', { id });
      return sendJson(res, 201, { review: created });
    }

    // Protected Staff/Owner Endpoints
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

        const allowedNext = VALID_TRANSITIONS[order.status] || [];
        if (!allowedNext.includes(nextStatus)) {
          return sendJson(res, 400, {
            error: `Invalid transition from "${order.status}" to "${nextStatus}".`,
          });
        }

        if (
          ['rejected', 'cancelled'].includes(nextStatus) &&
          !requireRoles(['owner', 'manager', 'cashier'])
        ) {
          return;
        }
        if (['rejected', 'cancelled'].includes(nextStatus) && !reason) {
          return sendJson(res, 400, {
            error: 'A reason is required to reject or cancel an order.',
          });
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
        runInTransaction(() => {
          db.prepare(
            'UPDATE orders SET status = ?, cancellation_reason = ?, updated_at = ? WHERE id = ?'
          ).run(
            nextStatus,
            reason || order.cancellation_reason || '',
            nowIso,
            id
          );

          if (nextStatus === 'accepted') {
            createKotForOrder(id, order.table_number, order.order_type);
          }

          if (['preparing', 'ready', 'served'].includes(nextStatus)) {
            createKotForOrder(id, order.table_number, order.order_type);
            db.prepare(
              'UPDATE kitchen_tickets SET status = ?, updated_at = ? WHERE order_id = ?'
            ).run(nextStatus, nowIso, id);
          }
          if (nextStatus === 'completed') {
            db.prepare(
              "UPDATE kitchen_tickets SET status = 'served', updated_at = ? WHERE order_id = ?"
            ).run(nowIso, id);
          }
        });

        broadcastSync('order_updated', { id, status: nextStatus });
        const [updated] = mapOrders([
          db.prepare('SELECT * FROM orders WHERE id = ?').get(id),
        ]);
        return sendJson(res, 200, { order: updated });
      }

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
        const parsedDiscount = Number(body.discountAmount);
        if (!Number.isFinite(parsedDiscount) || parsedDiscount < 0) {
          return sendJson(res, 400, { error: 'Invalid discount amount.' });
        }
        const discountAmount = Math.min(subtotal, parsedDiscount);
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
          String(body.discountReason || '').slice(0, 80),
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
        if (!['unpaid', 'pending', 'paid', 'refunded'].includes(paymentStatus)) {
          return sendJson(res, 400, { error: 'Invalid payment status.' });
        }
        if (!['upi', 'cash', 'card', 'counter', 'whatsapp'].includes(paymentMethod)) {
          return sendJson(res, 400, { error: 'Invalid payment method.' });
        }

        const referenceId =
          String(body.referenceId || '').trim().slice(0, 64) ||
          `POS-${Date.now().toString(36).toUpperCase()}`;
        const nowIso = new Date().toISOString();

        runInTransaction(() => {
          db.prepare(
            'UPDATE orders SET payment_status = ?, payment_method = ?, updated_at = ? WHERE id = ?'
          ).run(paymentStatus, paymentMethod, nowIso, id);

          db.prepare(`
            INSERT INTO payments (id, order_id, method, amount, status, reference_id, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `).run(
            `pay-${crypto.randomUUID()}`,
            id,
            paymentMethod,
            Number(order.total_amount),
            paymentStatus,
            referenceId,
            nowIso
          );
        });

        broadcastSync('payment_updated', { id, paymentStatus });
        const [updated] = mapOrders([
          db.prepare('SELECT * FROM orders WHERE id = ?').get(id),
        ]);
        return sendJson(res, 200, { order: updated });
      }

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
        if (!['in_stock', 'low_stock', 'out_of_stock'].includes(nextStock)) {
          return sendJson(res, 400, { error: 'Invalid stock status.' });
        }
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

      if (method === 'POST' && pathname === '/api/admin/dishes') {
        if (!requireRoles(['owner', 'manager'])) return;
        const body = await readBody(req);
        const name = String(body.name || '').trim();
        const price = Number(body.price);
        const dietary = String(body.dietary || 'veg');
        const image = String(body.image || '/images/chicken-burger.jpg');

        if (!name) {
          return sendJson(res, 400, { error: 'Dish name is required.' });
        }
        if (!Number.isFinite(price) || price <= 0) {
          return sendJson(res, 400, { error: 'Dish price must be greater than 0.' });
        }
        if (!['veg', 'non-veg'].includes(dietary)) {
          return sendJson(res, 400, { error: 'Invalid dietary type.' });
        }
        if (!isSafeImageSrc(image)) {
          return sendJson(res, 400, {
            error: 'Invalid image format. Only PNG, JPG, WebP, or safe URLs are allowed.',
          });
        }

        const restaurant = getRestaurant();
        const id = body.id || `dish-${crypto.randomUUID()}`;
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
            name.slice(0, 100),
            String(body.description || '').slice(0, 400),
            price,
            body.categoryId,
            dietary,
            image,
            body.available === false ? 0 : 1,
            body.stockStatus || 'in_stock',
            Math.max(1, Number(body.prepTimeMins) || 12),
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
            name.slice(0, 100),
            String(body.description || '').slice(0, 400),
            price,
            dietary,
            image,
            body.available === false ? 0 : 1,
            body.stockStatus || 'in_stock',
            Math.max(1, Number(body.prepTimeMins) || 12),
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

      if (method === 'POST' && pathname === '/api/admin/categories') {
        if (!requireRoles(['owner', 'manager'])) return;
        const body = await readBody(req);
        const name = String(body.name || '').trim();
        if (!name) {
          return sendJson(res, 400, { error: 'Category name is required.' });
        }
        const restaurant = getRestaurant();
        const id = body.id || `cat-${crypto.randomUUID()}`;
        const existing = db
          .prepare('SELECT id FROM menu_categories WHERE id = ?')
          .get(id);
        if (existing) {
          db.prepare(
            'UPDATE menu_categories SET name = ?, slug = ?, description = ?, sort_order = ?, visible = ? WHERE id = ?'
          ).run(
            name.slice(0, 60),
            String(body.slug || name.toLowerCase().replace(/\s+/g, '-')),
            String(body.description || '').slice(0, 200),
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
            name.slice(0, 60),
            String(body.slug || name.toLowerCase().replace(/\s+/g, '-')),
            String(body.description || '').slice(0, 200),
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

      if (method === 'POST' && pathname === '/api/admin/combos') {
        if (!requireRoles(['owner', 'manager'])) return;
        const body = await readBody(req);
        const name = String(body.name || '').trim();
        const comboPrice = Number(body.comboPrice);
        if (!name || !Array.isArray(body.dishIds) || body.dishIds.length < 2) {
          return sendJson(res, 400, {
            error: 'Combo name and at least 2 dishes are required.',
          });
        }
        if (!Number.isFinite(comboPrice) || comboPrice <= 0) {
          return sendJson(res, 400, { error: 'Combo price must be positive.' });
        }
        const restaurant = getRestaurant();
        const id = body.id || `combo-${crypto.randomUUID()}`;
        const existing = db
          .prepare('SELECT id FROM combos WHERE id = ?')
          .get(id);
        if (existing) {
          db.prepare(
            'UPDATE combos SET name = ?, tagline = ?, dish_ids_json = ?, combo_price = ?, active = ?, badge_text = ? WHERE id = ?'
          ).run(
            name.slice(0, 100),
            String(body.tagline || '').slice(0, 200),
            JSON.stringify(body.dishIds),
            comboPrice,
            body.active === false ? 0 : 1,
            String(body.badgeText || '').slice(0, 60),
            id
          );
        } else {
          db.prepare(
            'INSERT INTO combos (id, restaurant_id, name, tagline, dish_ids_json, combo_price, active, badge_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
          ).run(
            id,
            restaurant.id,
            name.slice(0, 100),
            String(body.tagline || '').slice(0, 200),
            JSON.stringify(body.dishIds),
            comboPrice,
            body.active === false ? 0 : 1,
            String(body.badgeText || '').slice(0, 60)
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

      if (method === 'POST' && pathname === '/api/admin/recommendations') {
        if (!requireRoles(['owner', 'manager'])) return;
        const body = await readBody(req);
        if (!body.dishId || !body.recommendedDishId || body.dishId === body.recommendedDishId) {
          return sendJson(res, 400, { error: 'Invalid recommendation dish pair.' });
        }
        db.prepare(
          'DELETE FROM recommendation_rules WHERE dish_id = ? AND recommended_dish_id = ?'
        ).run(body.dishId, body.recommendedDishId);
        db.prepare(
          'INSERT INTO recommendation_rules (id, dish_id, recommended_dish_id, label, priority) VALUES (?, ?, ?, ?, ?)'
        ).run(
          `rec-${crypto.randomUUID()}`,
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

      if (
        method === 'PATCH' &&
        pathname.match(/^\/api\/admin\/reservations\/[^/]+$/)
      ) {
        if (!requireRoles(['owner', 'manager', 'cashier'])) return;
        const id = pathname.split('/')[4];
        const body = await readBody(req);
        if (!['confirmed', 'seated', 'completed', 'cancelled'].includes(body.status)) {
          return sendJson(res, 400, { error: 'Invalid reservation status.' });
        }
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
            body.ownerReply.slice(0, 400),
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

      if (method === 'PATCH' && pathname === '/api/admin/settings') {
        if (!requireRoles(['owner'])) return;
        const body = await readBody(req);
        const current = getRestaurant();
        const nextTableCount = Math.min(
          20,
          Math.max(1, Number(body.tableCount ?? current.tableCount))
        );
        const taxRate = Math.min(
          30,
          Math.max(0, Number(body.taxRatePercent ?? current.taxRatePercent))
        );

        db.prepare(`
          UPDATE restaurants
          SET name = ?, location = ?, opening_hours = ?, upi_vpa = ?,
              whatsapp_number = ?, tax_rate_percent = ?, table_count = ?, accepting_orders = ?
          WHERE id = ?
        `).run(
          String(body.name ?? current.name).slice(0, 80),
          String(body.location ?? current.location).slice(0, 120),
          String(body.openingHours ?? current.openingHours).slice(0, 80),
          String(body.upiVpa ?? current.upiVpa).slice(0, 80),
          String(body.whatsappNumber ?? current.whatsappNumber).slice(0, 24),
          taxRate,
          nextTableCount,
          body.acceptingOrders === false ? 0 : 1,
          current.id
        );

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

      if (method === 'POST' && pathname === '/api/admin/reset-transactions') {
        if (!requireRoles(['owner'])) return;
        runInTransaction(() => {
          db.exec(`
            DELETE FROM payments;
            DELETE FROM kitchen_tickets;
            DELETE FROM order_items;
            DELETE FROM orders;
            DELETE FROM reservations;
            DELETE FROM reviews;
            UPDATE counters SET seq = 1000 WHERE name = 'order';
            UPDATE counters SET seq = 100 WHERE name = 'kot';
          `);
        });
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

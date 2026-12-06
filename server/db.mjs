import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, 'menupulse.db');

export const db = new DatabaseSync(DB_PATH);

export function hashPasscode(passcode) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(passcode), salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPasscode(passcode, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  if (storedHash.startsWith('scrypt:')) {
    const [, salt, hex] = storedHash.split(':');
    if (!salt || !hex) return false;
    const derived = crypto.scryptSync(String(passcode), salt, 64);
    const expected = Buffer.from(hex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }
  // Legacy SHA-256 fallback (auto-upgraded on successful login)
  const legacy = crypto
    .createHash('sha256')
    .update(`menupulse:${passcode}`)
    .digest('hex');
  const a = Buffer.from(legacy, 'utf8');
  const b = Buffer.from(storedHash, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function initDatabase() {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS restaurants (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      location TEXT NOT NULL,
      opening_hours TEXT NOT NULL,
      phone TEXT NOT NULL,
      whatsapp_number TEXT NOT NULL,
      upi_vpa TEXT NOT NULL,
      currency_symbol TEXT NOT NULL DEFAULT '₹',
      tax_rate_percent REAL NOT NULL DEFAULT 5,
      service_charge_percent REAL NOT NULL DEFAULT 0,
      cover_image TEXT NOT NULL,
      table_count INTEGER NOT NULL DEFAULT 15,
      accepting_orders INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS dining_tables (
      id TEXT PRIMARY KEY,
      restaurant_id TEXT NOT NULL,
      table_number INTEGER NOT NULL UNIQUE,
      label TEXT NOT NULL,
      capacity INTEGER NOT NULL DEFAULT 4,
      FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS menu_categories (
      id TEXT PRIMARY KEY,
      restaurant_id TEXT NOT NULL,
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      description TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 1,
      visible INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      id TEXT PRIMARY KEY,
      restaurant_id TEXT NOT NULL,
      category_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price REAL NOT NULL,
      dietary TEXT NOT NULL,
      image TEXT NOT NULL,
      available INTEGER NOT NULL DEFAULT 1,
      stock_status TEXT NOT NULL DEFAULT 'in_stock',
      prep_time_mins INTEGER NOT NULL DEFAULT 12,
      tags_json TEXT NOT NULL DEFAULT '[]',
      featured INTEGER NOT NULL DEFAULT 0,
      customisation_groups_json TEXT NOT NULL DEFAULT '[]',
      FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES menu_categories(id) ON DELETE CASCADE
    );

    DROP TABLE IF EXISTS menu_modifiers;

    CREATE TABLE IF NOT EXISTS counters (
      name TEXT PRIMARY KEY,
      seq INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS combos (
      id TEXT PRIMARY KEY,
      restaurant_id TEXT NOT NULL,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      dish_ids_json TEXT NOT NULL,
      combo_price REAL NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      badge_text TEXT,
      FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS recommendation_rules (
      id TEXT PRIMARY KEY,
      dish_id TEXT NOT NULL,
      recommended_dish_id TEXT NOT NULL,
      label TEXT NOT NULL,
      priority INTEGER NOT NULL DEFAULT 1,
      UNIQUE(dish_id, recommended_dish_id),
      FOREIGN KEY (dish_id) REFERENCES menu_items(id) ON DELETE CASCADE,
      FOREIGN KEY (recommended_dish_id) REFERENCES menu_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      restaurant_id TEXT NOT NULL,
      table_number TEXT NOT NULL,
      order_type TEXT NOT NULL DEFAULT 'dine_in',
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL DEFAULT '',
      subtotal REAL NOT NULL,
      discount_amount REAL NOT NULL DEFAULT 0,
      discount_reason TEXT DEFAULT '',
      tax_rate_percent REAL NOT NULL DEFAULT 5,
      tax_amount REAL NOT NULL,
      packaging_or_service_fee REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      payment_status TEXT NOT NULL DEFAULT 'unpaid',
      payment_method TEXT NOT NULL DEFAULT 'counter',
      cancellation_reason TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      item_type TEXT NOT NULL,
      menu_item_id TEXT,
      combo_id TEXT,
      name TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      total_price REAL NOT NULL,
      customisations_json TEXT NOT NULL DEFAULT '[]',
      special_instructions TEXT DEFAULT '',
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS kitchen_tickets (
      id TEXT PRIMARY KEY,
      kot_number TEXT NOT NULL UNIQUE,
      order_id TEXT NOT NULL UNIQUE,
      table_number TEXT NOT NULL,
      order_type TEXT NOT NULL DEFAULT 'dine_in',
      status TEXT NOT NULL DEFAULT 'queued',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      method TEXT NOT NULL,
      amount REAL NOT NULL,
      status TEXT NOT NULL,
      reference_id TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      restaurant_id TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      passcode_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reservations (
      id TEXT PRIMARY KEY,
      restaurant_id TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      date TEXT NOT NULL,
      time_slot TEXT NOT NULL,
      party_size INTEGER NOT NULL,
      table_preference TEXT NOT NULL,
      special_request TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'confirmed',
      created_at TEXT NOT NULL,
      FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      restaurant_id TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      dish_name TEXT DEFAULT '',
      rating INTEGER NOT NULL,
      comment TEXT NOT NULL,
      tags_json TEXT NOT NULL DEFAULT '[]',
      owner_reply TEXT DEFAULT '',
      featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_table ON orders(table_number);
    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
    CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
    CREATE INDEX IF NOT EXISTS idx_kot_status ON kitchen_tickets(status);
  `);

  db.prepare(
    "INSERT OR IGNORE INTO counters (name, seq) VALUES ('order', 1000)"
  ).run();
  db.prepare(
    "INSERT OR IGNORE INTO counters (name, seq) VALUES ('kot', 100)"
  ).run();

  seedInitialMenuAndStaff();
}

function seedInitialMenuAndStaff() {
  const existingRest = db.prepare('SELECT id FROM restaurants LIMIT 1').get();
  if (existingRest) return;

  const REST_ID = 'rest-green-table';

  db.prepare(`
    INSERT INTO restaurants (
      id, name, tagline, location, opening_hours, phone, whatsapp_number,
      upi_vpa, currency_symbol, tax_rate_percent, service_charge_percent,
      cover_image, table_count, accepting_orders
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    REST_ID,
    'The Green Table',
    'Botanical Kitchen, Wood-Fired Bakery & All-Day Cafe',
    '14 Lavelle Road, Indiranagar · Bengaluru',
    '8:30 AM – 11:00 PM Daily',
    '+91 80 4123 9876',
    '919845012345',
    'thegreentable@okaxis',
    '₹',
    5,
    0,
    '/images/restaurant-cover.jpg',
    15,
    1
  );

  // Seed Tables 1..15
  const insertTable = db.prepare(
    'INSERT INTO dining_tables (id, restaurant_id, table_number, label, capacity) VALUES (?, ?, ?, ?, ?)'
  );
  for (let i = 1; i <= 15; i += 1) {
    insertTable.run(
      `table-${i}`,
      REST_ID,
      i,
      `Table ${String(i).padStart(2, '0')}`,
      i >= 12 ? 6 : 4
    );
  }

  // Seed Staff & Roles
  const insertUser = db.prepare(
    'INSERT INTO users (id, restaurant_id, name, email, passcode_hash, role, active) VALUES (?, ?, ?, ?, ?, ?, 1)'
  );
  const staff = [
    ['usr-owner', 'Komal Rao', 'owner@thegreentable.in', '2026', 'owner'],
    ['usr-manager', 'Arjun Verma', 'manager@thegreentable.in', '2026', 'manager'],
    ['usr-cashier', 'Meera Iyer', 'cashier@thegreentable.in', '2026', 'cashier'],
    ['usr-kitchen', 'Chef Dev', 'kitchen@thegreentable.in', '2026', 'kitchen'],
  ];
  for (const [id, name, email, passcode, role] of staff) {
    insertUser.run(id, REST_ID, name, email, hashPasscode(passcode), role);
  }

  // Seed Categories
  const categories = [
    ['cat-starters', 'Starters', 'starters', 'Crisp small plates & shareable starters', 1],
    ['cat-burgers', 'Burgers', 'burgers', 'Brioche-bun signatures & hand-cut sides', 2],
    ['cat-pizza', 'Pizza', 'pizza', '48-hour fermented sourdough wood-fired pies', 3],
    ['cat-mains', 'Main Course', 'main-course', 'Hearty harvest bowls & handmade pasta', 4],
    ['cat-desserts', 'Desserts', 'desserts', 'Single-origin chocolate & patisserie classics', 5],
    ['cat-beverages', 'Beverages', 'beverages', 'Cold-steeped teas & specialty espresso', 6],
  ];
  const insertCat = db.prepare(
    'INSERT INTO menu_categories (id, restaurant_id, name, slug, description, sort_order, visible) VALUES (?, ?, ?, ?, ?, ?, 1)'
  );
  for (const [id, name, slug, desc, sortOrder] of categories) {
    insertCat.run(id, REST_ID, name, slug, desc, sortOrder);
  }

  // Seed Menu Items (Catalog only — 0 orders, 0 transactions, 0 fake revenue)
  const dishes = [
    {
      id: 'dish-chicken-burger',
      name: 'Chicken Burger',
      description:
        'Crispy buttermilk herb chicken thigh, aged cheddar, pickled shallots & charred garlic aioli on warm toasted brioche.',
      price: 340,
      categoryId: 'cat-burgers',
      dietary: 'non-veg',
      image: '/images/chicken-burger.jpg',
      available: 1,
      stockStatus: 'in_stock',
      prepTimeMins: 14,
      tags: ['Bestseller', 'Chef Signature'],
      featured: 1,
      customisationGroups: [
        {
          id: 'size',
          title: 'Choose Size',
          type: 'single',
          required: true,
          options: [
            { id: 'size-reg', label: 'Classic Single', priceDelta: 0 },
            { id: 'size-dbl', label: 'Double Stack', priceDelta: 140 },
          ],
        },
        {
          id: 'spice',
          title: 'Select Spice Level',
          type: 'single',
          required: true,
          options: [
            { id: 'spice-mild', label: 'Herb Mild', priceDelta: 0 },
            { id: 'spice-med', label: 'Smoky Medium', priceDelta: 0 },
            { id: 'spice-hot', label: 'Fiery Peri-Peri', priceDelta: 20 },
          ],
        },
        {
          id: 'addons',
          title: 'Add Cheese & Toppings',
          type: 'multiple',
          options: [
            { id: 'addon-cheddar', label: 'Extra Aged Cheddar', priceDelta: 45 },
            { id: 'addon-egg', label: 'Sunny Pasture Egg', priceDelta: 40 },
            { id: 'addon-jalapeno', label: 'Charred Jalapeños', priceDelta: 25 },
            { id: 'addon-truffle-sauce', label: 'Truffle Herb Mayo', priceDelta: 35 },
          ],
        },
        {
          id: 'remove',
          title: 'Remove Ingredients',
          type: 'removal',
          options: [
            { id: 'rem-onion', label: 'No Pickled Shallots', priceDelta: 0 },
            { id: 'rem-lettuce', label: 'No Crisp Lettuce', priceDelta: 0 },
            { id: 'rem-garlic', label: 'No Garlic Aioli', priceDelta: 0 },
          ],
        },
      ],
    },
    {
      id: 'dish-french-fries',
      name: 'Classic French Fries',
      description:
        'Twice-cooked golden russet fries tossed in rosemary sea salt, served with roasted garlic herb aioli.',
      price: 160,
      categoryId: 'cat-starters',
      dietary: 'veg',
      image: '/images/french-fries.jpg',
      available: 1,
      stockStatus: 'in_stock',
      prepTimeMins: 8,
      tags: ['Crispy', 'Pairable'],
      featured: 0,
      customisationGroups: [
        {
          id: 'size',
          title: 'Choose Size',
          type: 'single',
          required: true,
          options: [
            { id: 'fries-reg', label: 'Regular Bowl', priceDelta: 0 },
            { id: 'fries-large', label: 'Sharing Basket', priceDelta: 90 },
          ],
        },
        {
          id: 'addons',
          title: 'Extra Sauces & Dusting',
          type: 'multiple',
          options: [
            { id: 'fries-truffle', label: 'Truffle Parmesan Dust', priceDelta: 55 },
            { id: 'fries-cheese', label: 'Warm Cheddar Fondue Dip', priceDelta: 45 },
            { id: 'fries-peri', label: 'Peri-Peri Spice Toss', priceDelta: 20 },
          ],
        },
      ],
    },
    {
      id: 'dish-iced-lemon-tea',
      name: 'Iced Lemon Tea',
      description:
        'Slow-steeped Nilgiri first-flush black tea poured over crystal ice with pressed lemon & fresh garden mint.',
      price: 140,
      categoryId: 'cat-beverages',
      dietary: 'veg',
      image: '/images/iced-lemon-tea.jpg',
      available: 1,
      stockStatus: 'in_stock',
      prepTimeMins: 4,
      tags: ['Refreshing', 'House Brew'],
      featured: 0,
      customisationGroups: [
        {
          id: 'size',
          title: 'Choose Size',
          type: 'single',
          required: true,
          options: [
            { id: 'tea-reg', label: 'Tall Glass (350ml)', priceDelta: 0 },
            { id: 'tea-lrg', label: 'Carafe Pour (550ml)', priceDelta: 60 },
          ],
        },
        {
          id: 'sweetness',
          title: 'Sweetness Level',
          type: 'single',
          required: true,
          options: [
            { id: 'sweet-reg', label: 'Classic Cane Syrup', priceDelta: 0 },
            { id: 'sweet-less', label: 'Lightly Sweetened', priceDelta: 0 },
            { id: 'sweet-zero', label: 'Unsweetened', priceDelta: 0 },
          ],
        },
      ],
    },
    {
      id: 'dish-chocolate-brownie',
      name: 'Chocolate Brownie',
      description:
        '70% dark Belgian couverture fudge brownie finished with Maldon sea salt flakes and Madagascar vanilla cream.',
      price: 210,
      categoryId: 'cat-desserts',
      dietary: 'veg',
      image: '/images/chocolate-brownie.jpg',
      available: 1,
      stockStatus: 'in_stock',
      prepTimeMins: 6,
      tags: ['Eggless', 'Warm Dessert'],
      featured: 0,
      customisationGroups: [
        {
          id: 'serve',
          title: 'Serving Style',
          type: 'single',
          required: true,
          options: [
            { id: 'br-warm', label: 'Warmed + Vanilla Cream', priceDelta: 0 },
            { id: 'br-gelato', label: 'With Artisanal Vanilla Gelato', priceDelta: 65 },
          ],
        },
        {
          id: 'addons',
          title: 'Extra Indulgence',
          type: 'multiple',
          options: [
            { id: 'br-ganache', label: 'Hot Dark Chocolate Pour', priceDelta: 45 },
            { id: 'br-hazelnut', label: 'Roasted Piedmont Hazelnuts', priceDelta: 40 },
          ],
        },
      ],
    },
    {
      id: 'dish-truffle-pizza',
      name: 'Truffle Mushroom Pizza',
      description:
        '48-hour sourdough crust, San Marzano tomato, fior di latte mozzarella, roasted wild mushrooms & fresh basil oil.',
      price: 460,
      categoryId: 'cat-pizza',
      dietary: 'veg',
      image: '/images/truffle-pizza.jpg',
      available: 1,
      stockStatus: 'in_stock',
      prepTimeMins: 16,
      tags: ['Wood-Fired', 'Sourdough'],
      featured: 1,
      customisationGroups: [
        {
          id: 'size',
          title: 'Choose Size',
          type: 'single',
          required: true,
          options: [
            { id: 'piz-10', label: '10" Personal (4 Slices)', priceDelta: 0 },
            { id: 'piz-12', label: '12" Table Share (6 Slices)', priceDelta: 160 },
          ],
        },
        {
          id: 'spice',
          title: 'Chilli Finish',
          type: 'single',
          options: [
            { id: 'piz-mild', label: 'Classic Herb Oil', priceDelta: 0 },
            { id: 'piz-hot', label: 'Calabrian Chilli Honey', priceDelta: 35 },
          ],
        },
        {
          id: 'addons',
          title: 'Extra Cheese & Toppings',
          type: 'multiple',
          options: [
            { id: 'piz-burrata', label: 'Fresh Cream Burrata Crown', priceDelta: 120 },
            { id: 'piz-olives', label: 'Kalamata Olives & Capers', priceDelta: 45 },
            { id: 'piz-chicken', label: 'Herb Roasted Chicken', priceDelta: 110 },
          ],
        },
        {
          id: 'remove',
          title: 'Remove Ingredients',
          type: 'removal',
          options: [
            { id: 'piz-nobasil', label: 'No Fresh Basil', priceDelta: 0 },
            { id: 'piz-notruffle', label: 'Light Truffle Oil', priceDelta: 0 },
          ],
        },
      ],
    },
    {
      id: 'dish-paneer-skewers',
      name: 'Herb Paneer Skewers',
      description:
        'Char-grilled artisanal cottage cheese marinated in saffron, crushed coriander & smoked paprika with mint chutney.',
      price: 290,
      categoryId: 'cat-starters',
      dietary: 'veg',
      image: '/images/paneer-skewers.jpg',
      available: 1,
      stockStatus: 'in_stock',
      prepTimeMins: 12,
      tags: ['High Protein', 'Char-Grilled'],
      featured: 0,
      customisationGroups: [
        {
          id: 'spice',
          title: 'Select Spice Level',
          type: 'single',
          required: true,
          options: [
            { id: 'pan-mild', label: 'Gentle Saffron Herb', priceDelta: 0 },
            { id: 'pan-med', label: 'Smoked Paprika Medium', priceDelta: 0 },
            { id: 'pan-hot', label: 'Crushed Green Chilli', priceDelta: 15 },
          ],
        },
        {
          id: 'addons',
          title: 'Add Extra Sauces & Sides',
          type: 'multiple',
          options: [
            { id: 'pan-chutney', label: 'Extra Mint Coriander Chutney', priceDelta: 25 },
            { id: 'pan-pita', label: 'Warm Garlic Flatbread', priceDelta: 65 },
          ],
        },
      ],
    },
    {
      id: 'dish-harvest-bowl',
      name: 'Green Table Harvest Bowl',
      description:
        'Warm heirloom quinoa, Hass avocado, maple-roasted sweet potato, grilled halloumi, toasted seeds & lemon tahini.',
      price: 390,
      categoryId: 'cat-mains',
      dietary: 'veg',
      image: '/images/harvest-bowl.jpg',
      available: 1,
      stockStatus: 'in_stock',
      prepTimeMins: 12,
      tags: ['Wholesome', 'Gluten-Free'],
      featured: 1,
      customisationGroups: [
        {
          id: 'protein',
          title: 'Customise Protein',
          type: 'single',
          options: [
            { id: 'hb-halloumi', label: 'Grilled Halloumi (Included)', priceDelta: 0 },
            { id: 'hb-chicken', label: 'Add Herb Chicken Breast', priceDelta: 110 },
            { id: 'hb-tofu', label: 'Swap to Crispy Sesame Tofu', priceDelta: 0 },
          ],
        },
        {
          id: 'addons',
          title: 'Extra Toppings & Sauces',
          type: 'multiple',
          options: [
            { id: 'hb-avo', label: 'Double Hass Avocado', priceDelta: 80 },
            { id: 'hb-tahini', label: 'Extra Lemon Tahini', priceDelta: 30 },
          ],
        },
      ],
    },
    {
      id: 'dish-pasta-pesto',
      name: 'Burrata Basil Tagliatelle',
      description:
        'Fresh handmade tagliatelle tossed in vibrant sweet basil walnut pesto, blistered cherry tomatoes & creamy burrata.',
      price: 430,
      categoryId: 'cat-mains',
      dietary: 'veg',
      image: '/images/pasta-pesto.jpg',
      available: 1,
      stockStatus: 'low_stock',
      prepTimeMins: 15,
      tags: ['Handmade Pasta', 'Vegetarian'],
      featured: 0,
      customisationGroups: [
        {
          id: 'size',
          title: 'Choose Portion',
          type: 'single',
          required: true,
          options: [
            { id: 'pas-solo', label: 'Individual Bowl', priceDelta: 0 },
            { id: 'pas-share', label: 'Generous Table Bowl', priceDelta: 180 },
          ],
        },
        {
          id: 'addons',
          title: 'Add Toppings',
          type: 'multiple',
          options: [
            { id: 'pas-garlicbread', label: 'Charred Sourdough Garlic Toast', priceDelta: 65 },
            { id: 'pas-chicken', label: 'Sliced Herb Roast Chicken', priceDelta: 110 },
            { id: 'pas-parmesan', label: 'Aged Parmigiano Shavings', priceDelta: 45 },
          ],
        },
      ],
    },
    {
      id: 'dish-cold-brew',
      name: 'Oat Milk Cold Brew',
      description:
        '18-hour single-origin Chikmagalur cold brew swirled over velvety barista oat milk and crystal ice.',
      price: 190,
      categoryId: 'cat-beverages',
      dietary: 'veg',
      image: '/images/cold-brew.jpg',
      available: 1,
      stockStatus: 'in_stock',
      prepTimeMins: 3,
      tags: ['Single Origin', 'Dairy-Free'],
      featured: 0,
      customisationGroups: [
        {
          id: 'size',
          title: 'Choose Size',
          type: 'single',
          required: true,
          options: [
            { id: 'cb-reg', label: 'Regular (300ml)', priceDelta: 0 },
            { id: 'cb-lrg', label: 'Large (450ml)', priceDelta: 55 },
          ],
        },
        {
          id: 'addons',
          title: 'Flavour Notes',
          type: 'multiple',
          options: [
            { id: 'cb-vanilla', label: 'Madagascar Vanilla Syrup', priceDelta: 30 },
            { id: 'cb-caramel', label: 'Sea Salt Caramel Drizzle', priceDelta: 35 },
            { id: 'cb-shot', label: 'Extra Espresso Shot', priceDelta: 45 },
          ],
        },
      ],
    },
    {
      id: 'dish-smoky-sliders',
      name: 'Smoked Crispy Chicken Sliders',
      description:
        'Trio of brioche mini-burgers with chipotle honey glaze, slaw & house pickles. Great for sharing.',
      price: 360,
      categoryId: 'cat-burgers',
      dietary: 'non-veg',
      image: '/images/chicken-burger.jpg',
      available: 1,
      stockStatus: 'in_stock',
      prepTimeMins: 13,
      tags: ['Shareable'],
      featured: 0,
      customisationGroups: [
        {
          id: 'spice',
          title: 'Glaze Heat',
          type: 'single',
          options: [
            { id: 'sl-mild', label: 'Honey Mustard', priceDelta: 0 },
            { id: 'sl-hot', label: 'Smoky Chipotle', priceDelta: 0 },
          ],
        },
      ],
    },
    {
      id: 'dish-seasonal-tart',
      name: 'Pistachio & Fig Tart',
      description:
        'Crisp almond sable shell filled with roasted pistachio frangipane, whipped mascarpone & fresh figs.',
      price: 240,
      categoryId: 'cat-desserts',
      dietary: 'veg',
      image: '/images/chocolate-brownie.jpg',
      available: 0,
      stockStatus: 'out_of_stock',
      prepTimeMins: 5,
      tags: ['Seasonal Batch'],
      featured: 0,
      customisationGroups: [],
    },
  ];

  const insertDish = db.prepare(`
    INSERT INTO menu_items (
      id, restaurant_id, category_id, name, description, price, dietary, image,
      available, stock_status, prep_time_mins, tags_json, featured, customisation_groups_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const d of dishes) {
    insertDish.run(
      d.id,
      REST_ID,
      d.categoryId,
      d.name,
      d.description,
      d.price,
      d.dietary,
      d.image,
      d.available,
      d.stockStatus,
      d.prepTimeMins,
      JSON.stringify(d.tags),
      d.featured,
      JSON.stringify(d.customisationGroups)
    );
  }

  // Seed Combos
  const insertCombo = db.prepare(`
    INSERT INTO combos (id, restaurant_id, name, tagline, dish_ids_json, combo_price, active, badge_text)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?)
  `);
  insertCombo.run(
    'combo-classic',
    REST_ID,
    'The Classic Combo',
    'Chicken Burger + Classic French Fries + Iced Lemon Tea',
    JSON.stringify(['dish-chicken-burger', 'dish-french-fries', 'dish-iced-lemon-tea']),
    520,
    'Most Popular · Save ₹120'
  );
  insertCombo.run(
    'combo-artisan-lunch',
    REST_ID,
    'Wood-Fired Sourdough Feast',
    'Truffle Mushroom Pizza + Oat Milk Cold Brew + Chocolate Brownie',
    JSON.stringify(['dish-truffle-pizza', 'dish-cold-brew', 'dish-chocolate-brownie']),
    720,
    "Table Favourite · Save ₹140"
  );
  insertCombo.run(
    'combo-botanical-duo',
    REST_ID,
    'Green Table Botanical Pairing',
    'Green Table Harvest Bowl + Herb Paneer Skewers + Iced Lemon Tea',
    JSON.stringify(['dish-harvest-bowl', 'dish-paneer-skewers', 'dish-iced-lemon-tea']),
    690,
    'Wholesome Pick · Save ₹130'
  );

  // Seed Recommendation Rules
  const recRules = [
    ['dish-chicken-burger', 'dish-french-fries', 'Frequently ordered together', 1],
    ['dish-chicken-burger', 'dish-iced-lemon-tea', 'Perfect pairing', 2],
    ['dish-chicken-burger', 'dish-chocolate-brownie', 'Customers also enjoy', 3],
    ['dish-truffle-pizza', 'dish-paneer-skewers', 'Frequently ordered together', 1],
    ['dish-truffle-pizza', 'dish-iced-lemon-tea', 'Perfect pairing', 2],
    ['dish-truffle-pizza', 'dish-chocolate-brownie', 'Customers also enjoy', 3],
    ['dish-harvest-bowl', 'dish-cold-brew', 'Perfect pairing', 1],
    ['dish-harvest-bowl', 'dish-paneer-skewers', 'Frequently ordered together', 2],
    ['dish-harvest-bowl', 'dish-chocolate-brownie', 'Customers also enjoy', 3],
    ['dish-pasta-pesto', 'dish-french-fries', 'Frequently ordered together', 1],
    ['dish-pasta-pesto', 'dish-iced-lemon-tea', 'Perfect pairing', 2],
    ['dish-pasta-pesto', 'dish-chocolate-brownie', 'Customers also enjoy', 3],
    ['dish-paneer-skewers', 'dish-iced-lemon-tea', 'Perfect pairing', 1],
    ['dish-french-fries', 'dish-chicken-burger', 'Frequently ordered together', 1],
    ['dish-french-fries', 'dish-iced-lemon-tea', 'Perfect pairing', 2],
  ];
  const insertRec = db.prepare(`
    INSERT INTO recommendation_rules (id, dish_id, recommended_dish_id, label, priority)
    VALUES (?, ?, ?, ?, ?)
  `);
  recRules.forEach(([dishId, recId, label, priority], i) => {
    insertRec.run(`rec-${i + 1}`, dishId, recId, label, priority);
  });
}

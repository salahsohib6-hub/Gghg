import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DEFAULT_SETTINGS } from './settings.js';
import { HttpError } from './util.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL DEFAULT '',
  picture TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin','owner')),
  balance INTEGER NOT NULL DEFAULT 0 CHECK(balance >= 0),
  provider TEXT NOT NULL DEFAULT 'google',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at TEXT NOT NULL,
  user_agent TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL CHECK(price > 0),
  image_url TEXT NOT NULL DEFAULT '',
  badge TEXT NOT NULL DEFAULT '',
  fulfillment TEXT NOT NULL DEFAULT 'code' CHECK(fulfillment IN ('code','manual')),
  requires_player_id INTEGER NOT NULL DEFAULT 0,
  player_id_label TEXT NOT NULL DEFAULT 'آي دي اللاعب',
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);

CREATE TABLE IF NOT EXISTS codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','sold')),
  order_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  sold_at TEXT,
  UNIQUE(product_id, code)
);
CREATE INDEX IF NOT EXISTS idx_codes_product_status ON codes(product_id, status);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  product_image TEXT NOT NULL DEFAULT '',
  unit_price INTEGER NOT NULL,
  qty INTEGER NOT NULL,
  total INTEGER NOT NULL,
  player_id TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK(status IN ('completed','processing','cancelled')),
  terms_version INTEGER NOT NULL,
  terms_accepted_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

CREATE TABLE IF NOT EXISTS order_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  code_id INTEGER,
  code TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_order_codes_order ON order_codes(order_id);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('topup','purchase','refund','withdraw','withdraw_refund','admin_credit','admin_debit')),
  reference TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_user ON wallet_transactions(user_id, id);

CREATE TABLE IF NOT EXISTS topups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL CHECK(amount > 0),
  method TEXT NOT NULL CHECK(method IN ('madaar','libyana','card')),
  reference TEXT NOT NULL DEFAULT '',
  sender_phone TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  receipt TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','expired','cancelled')),
  gateway TEXT NOT NULL DEFAULT '',
  gateway_session_id TEXT NOT NULL DEFAULT '',
  gateway_url TEXT NOT NULL DEFAULT '',
  gateway_payment_id TEXT NOT NULL DEFAULT '',
  admin_note TEXT NOT NULL DEFAULT '',
  terms_version INTEGER,
  terms_accepted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  reviewed_at TEXT,
  reviewed_by INTEGER REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_topups_user ON topups(user_id, id);
CREATE INDEX IF NOT EXISTS idx_topups_status ON topups(status);
CREATE INDEX IF NOT EXISTS idx_topups_gateway ON topups(gateway_session_id);

CREATE TABLE IF NOT EXISTS withdrawals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL CHECK(amount > 0),
  method TEXT NOT NULL CHECK(method IN ('madaar','libyana')),
  account_number TEXT NOT NULL,
  account_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','rejected')),
  admin_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  processed_at TEXT,
  processed_by INTEGER REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_withdrawals_user ON withdrawals(user_id, id);
CREATE INDEX IF NOT EXISTS idx_withdrawals_status ON withdrawals(status);
`;

export function openDb(dataDir, { seedDemo: withDemo = true } = {}) {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, 'progaming.db'));
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);
  seedSettings(db);
  // في نسخة المتجر الخاصة (SEED_DEMO=0) يبدأ المتجر فارغًا تمامًا بدون أقسام أو منتجات أو أكواد
  if (withDemo) seedDemo(db);
  return db;
}

function seedSettings(db) {
  const existing = new Set(db.prepare('SELECT key FROM settings').all().map((r) => r.key));
  const insert = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    if (!existing.has(key)) insert.run(key, String(value));
  }
}

/** بيانات تجريبية للعرض فقط — يمكن للمالك حذفها أو تعديلها من لوحة التحكم */
function seedDemo(db) {
  const hasSeedFlag = db.prepare("SELECT value FROM settings WHERE key = 'seeded'").get();
  const catCount = db.prepare('SELECT COUNT(*) AS c FROM categories').get().c;
  if (hasSeedFlag || catCount > 0) return;

  const now = new Date().toISOString();
  const categories = [
    { name: 'ستيم', icon: '🎮', sort: 1 },
    { name: 'ببجي موبايل', icon: '🎯', sort: 2 },
    { name: 'إكس بوكس', icon: '🕹️', sort: 3 },
    { name: 'بلايستيشن', icon: '🎮', sort: 4 },
    { name: 'بطاقات رقمية', icon: '💳', sort: 5 },
  ];

  const products = [
    {
      cat: 'ستيم', name: 'بطاقة ستيم 10$', price: 38000, image: '/img/steam.svg', badge: 'الأكثر مبيعًا',
      fulfillment: 'code', desc: 'بطاقة رصيد Steam بقيمة 10 دولار. يصلك الكود فورًا بعد الدفع وتضيفه إلى حسابك في ستيم.',
      prefix: 'STEAM10', count: 6,
    },
    {
      cat: 'ستيم', name: 'بطاقة ستيم 20$', price: 74000, image: '/img/steam.svg', badge: '',
      fulfillment: 'code', desc: 'بطاقة رصيد Steam بقيمة 20 دولار. كود أصلي يُسلَّم تلقائيًا بعد إتمام الشراء.',
      prefix: 'STEAM20', count: 4,
    },
    {
      cat: 'ستيم', name: 'بطاقة ستيم 50$', price: 180000, image: '/img/steam.svg', badge: 'قيمة مميزة',
      fulfillment: 'code', desc: 'بطاقة رصيد Steam بقيمة 50 دولار لشحن محفظتك وشراء ألعابك المفضلة.',
      prefix: 'STEAM50', count: 2,
    },
    {
      cat: 'ببجي موبايل', name: 'شحن 60 UC — ببجي موبايل', price: 4500, image: '/img/pubg.svg', badge: 'شحن فوري',
      fulfillment: 'manual', requiresPlayerId: true, playerLabel: 'آي دي اللاعب (Player ID)',
      desc: 'شحن 60 شدة (UC) إلى حساب PUBG Mobile عن طريق آي دي اللاعب. أدخل الآي دي بدقة وسيتم الشحن خلال دقائق.',
    },
    {
      cat: 'ببجي موبايل', name: 'شحن 325 UC — ببجي موبايل', price: 21000, image: '/img/pubg.svg', badge: '',
      fulfillment: 'manual', requiresPlayerId: true, playerLabel: 'آي دي اللاعب (Player ID)',
      desc: 'شحن 325 شدة (UC) إلى حساب PUBG Mobile. تأكد من صحة آي دي اللاعب قبل تأكيد الطلب.',
    },
    {
      cat: 'ببجي موبايل', name: 'شحن 660 UC — ببجي موبايل', price: 42000, image: '/img/pubg.svg', badge: 'الأكثر طلبًا',
      fulfillment: 'manual', requiresPlayerId: true, playerLabel: 'آي دي اللاعب (Player ID)',
      desc: 'شحن 660 شدة (UC) إلى حساب PUBG Mobile مباشرةً عبر آي دي اللاعب.',
    },
    {
      cat: 'إكس بوكس', name: 'Xbox Game Pass Ultimate — شهر', price: 45000, image: '/img/xbox.svg', badge: 'الأكثر مبيعًا',
      fulfillment: 'code', desc: 'كود اشتراك Xbox Game Pass Ultimate لمدة شهر واحد. يُسلَّم الكود تلقائيًا بعد الشراء.',
      prefix: 'XGPU1M', count: 5,
    },
    {
      cat: 'إكس بوكس', name: 'بطاقة إكس بوكس 10$', price: 40000, image: '/img/xbox.svg', badge: '',
      fulfillment: 'code', desc: 'بطاقة رصيد Xbox Live بقيمة 10 دولار لشراء الألعاب والإضافات من متجر إكس بوكس.',
      prefix: 'XBOX10', count: 4,
    },
    {
      cat: 'إكس بوكس', name: 'بطاقة إكس بوكس 25$', price: 97000, image: '/img/xbox.svg', badge: '',
      fulfillment: 'code', desc: 'بطاقة رصيد Xbox Live بقيمة 25 دولار. كود رقمي يُسلَّم فورًا.',
      prefix: 'XBOX25', count: 3,
    },
    {
      cat: 'بلايستيشن', name: 'بطاقة PSN 10$ — حساب أمريكي', price: 42000, image: '/img/psn.svg', badge: '',
      fulfillment: 'code', desc: 'بطاقة رصيد PlayStation Network بقيمة 10 دولار (region: US). تعمل على الحسابات الأمريكية.',
      prefix: 'PSN10US', count: 4,
    },
    {
      cat: 'بلايستيشن', name: 'بطاقة PSN 25$ — حساب أمريكي', price: 102000, image: '/img/psn.svg', badge: '',
      fulfillment: 'code', desc: 'بطاقة رصيد PlayStation Network بقيمة 25 دولار (region: US).',
      prefix: 'PSN25US', count: 2,
    },
    {
      cat: 'بطاقات رقمية', name: 'بطاقة Google Play 10$', price: 41000, image: '/img/gift.svg', badge: '',
      fulfillment: 'code', desc: 'بطاقة رصيد Google Play بقيمة 10 دولار لشراء التطبيقات والألعاب والاشتراكات.',
      prefix: 'GPLAY10', count: 6,
    },
    {
      cat: 'بطاقات رقمية', name: 'بطاقة iTunes 10$', price: 42000, image: '/img/gift.svg', badge: '',
      fulfillment: 'code', desc: 'بطاقة رصيد Apple iTunes بقيمة 10 دولار لحسابك في App Store.',
      prefix: 'ITUNES10', count: 4,
    },
  ];

  const insCat = db.prepare('INSERT INTO categories (name, icon, sort_order, active, created_at) VALUES (?, ?, ?, 1, ?)');
  const insProd = db.prepare(`INSERT INTO products
    (category_id, name, description, price, image_url, badge, fulfillment, requires_player_id, player_id_label, active, sort_order, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`);
  const insCode = db.prepare('INSERT OR IGNORE INTO codes (product_id, code, status, created_at) VALUES (?, ?, \'available\', ?)');

  db.exec('BEGIN IMMEDIATE');
  try {
    const catIds = {};
    let sort = 1;
    for (const c of categories) {
      const r = insCat.run(c.name, c.icon, c.sort, now);
      catIds[c.name] = Number(r.lastInsertRowid);
    }
    for (const p of products) {
      const r = insProd.run(
        catIds[p.cat], p.name, p.desc, p.price, p.image, p.badge || '', p.fulfillment,
        p.requiresPlayerId ? 1 : 0, p.playerLabel || 'آي دي اللاعب', sort++, now
      );
      const pid = Number(r.lastInsertRowid);
      if (p.fulfillment === 'code') {
        for (let i = 0; i < (p.count || 0); i++) {
          const part = () => crypto.randomBytes(2).toString('hex').toUpperCase();
          insCode.run(pid, `DEMO-${p.prefix}-${part()}-${part()}`, now);
        }
      }
    }
    db.prepare("INSERT INTO settings (key, value) VALUES ('seeded', '1')").run();
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

/** تنفيذ دالة داخل معاملة ذرية */
export function tx(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    throw err;
  }
}

/**
 * تعديل رصيد المحفظة بشكل ذرّي مع تسجيل العملية.
 * يجب استدعاؤها داخل معاملة (tx) أو أن تكون العملية الوحيدة.
 * تعيد الرصيد الجديد.
 */
export function applyWallet(db, userId, amount, type, reference = '', note = '') {
  const user = db.prepare('SELECT id, balance FROM users WHERE id = ?').get(userId);
  if (!user) throw new Error('المستخدم غير موجود');
  const next = Number(user.balance) + Number(amount);
  if (next < 0) {
    throw new HttpError(402, 'INSUFFICIENT_BALANCE', 'الرصيد غير كافٍ لإتمام العملية');
  }
  db.prepare('UPDATE users SET balance = ? WHERE id = ?').run(next, userId);
  db.prepare(
    'INSERT INTO wallet_transactions (user_id, amount, balance_after, type, reference, note) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(userId, amount, next, type, reference, note);
  return next;
}

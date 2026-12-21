import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  HttpError, field, toInt, parseAmount, parseSignedAmount, nowIso,
} from '../util.js';
import { getSettings, updateSettings, WRITABLE_KEYS } from '../settings.js';
import { applyWallet, tx } from '../db.js';
import { sanitizeUser } from '../auth.js';
import {
  requireAdmin, requireOwner, topupView, withdrawalView, orderView, attachOrderCodes,
} from './helpers.js';

const METHOD_LABEL = { madaar: 'المدار', libyana: 'ليبيانا', card: 'بطاقة أونلاين' };

function boolInt(value, fallback = 0) {
  if (value === undefined || value === null) return fallback ? 1 : 0;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number') return value ? 1 : 0;
  const s = String(value).toLowerCase();
  return s === '1' || s === 'true' || s === 'on' ? 1 : 0;
}

function likeParam(q) {
  return `%${String(q).toLowerCase().replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
}

function validateImageUrl(value) {
  const s = field(value, 'رابط الصورة', { max: 500 });
  if (!s) return '';
  if (/^https?:\/\/[^\s]+$/i.test(s)) return s;
  if (/^\/(uploads|img)\/[A-Za-z0-9._-]+$/.test(s)) return s;
  throw new HttpError(422, 'VALIDATION', 'رابط الصورة يجب أن يبدأ بـ http(s) أو يكون صورة مرفوعة من الجهاز');
}

function validateProduct(db, body, existing = null) {
  const pick = (key, fallback) => (body[key] !== undefined ? body[key] : existing ? existing[key] : fallback);
  const name = field(pick('name'), 'اسم المنتج', { required: true, min: 2, max: 120 });
  const categoryId = toInt(pick('category_id'), { min: 1, label: 'القسم' });
  const cat = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
  if (!cat) throw new HttpError(422, 'VALIDATION', 'القسم المحدد غير موجود');
  const description = field(pick('description', ''), 'الوصف', { max: 3000 });
  const price = parseAmount(pick('price'), { min: 100, max: 500_000_000, name: 'السعر' });
  const imageUrl = validateImageUrl(pick('image_url', ''));
  const badge = field(pick('badge', ''), 'الشارة', { max: 30 });
  const fulfillment = String(pick('fulfillment', 'code'));
  if (!['code', 'manual'].includes(fulfillment)) {
    throw new HttpError(422, 'VALIDATION', 'نوع التسليم يجب أن يكون كود تلقائي أو شحن يدوي');
  }
  const requiresPlayerId = boolInt(pick('requires_player_id', 0));
  const playerIdLabel = field(pick('player_id_label', 'آي دي اللاعب') || 'آي دي اللاعب', 'اسم حقل الآي دي', { max: 60 });
  return {
    name, category_id: categoryId, description, price, image_url: imageUrl, badge, fulfillment,
    requires_player_id: requiresPlayerId, player_id_label: playerIdLabel,
  };
}

function productAdminView(row) {
  return { ...row, requires_player_id: Boolean(row.requires_player_id), active: Boolean(row.active) };
}

const MAGIC = {
  png: (b) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  jpg: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  gif: (b) => b.length > 6 && (b.subarray(0, 6).toString('ascii') === 'GIF87a' || b.subarray(0, 6).toString('ascii') === 'GIF89a'),
  webp: (b) => b.length > 12 && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP',
};

export function registerAdminRoutes(router, ctx) {
  const { db, config } = ctx;

  /* --------------------------------- نظرة عامة --------------------------------- */

  router.add('GET', '/api/admin/overview', (c) => {
    requireAdmin(c);
    const one = (sql, ...p) => db.prepare(sql).get(...p);
    const totalSales = one("SELECT COALESCE(SUM(total),0) AS v FROM orders WHERE status != 'cancelled'").v;
    const todaySales = one("SELECT COALESCE(SUM(total),0) AS v FROM orders WHERE status != 'cancelled' AND date(created_at) = date('now')").v;
    const totalOrders = one('SELECT COUNT(*) AS v FROM orders').v;
    const todayOrders = one("SELECT COUNT(*) AS v FROM orders WHERE date(created_at) = date('now')").v;
    const usersCount = one('SELECT COUNT(*) AS v FROM users').v;
    const pendingTopups = one("SELECT COUNT(*) AS v FROM topups WHERE status = 'pending'").v;
    const pendingWithdrawals = one("SELECT COUNT(*) AS v FROM withdrawals WHERE status = 'pending'").v;
    const processingOrders = one("SELECT COUNT(*) AS v FROM orders WHERE status = 'processing'").v;
    const productsCount = one('SELECT COUNT(*) AS v FROM products').v;
    const codesAvailable = one("SELECT COUNT(*) AS v FROM codes WHERE status = 'available'").v;
    const lowStock = db.prepare(`
      SELECT p.id, p.name, p.image_url, p.price, p.active,
             (SELECT COUNT(*) FROM codes c WHERE c.product_id = p.id AND c.status = 'available') AS stock
      FROM products p
      WHERE p.active = 1 AND p.fulfillment = 'code'
      ORDER BY stock ASC, p.id ASC
      LIMIT 50
    `).all().filter((p) => p.stock <= 3).slice(0, 8);
    const recentOrders = db.prepare(`
      SELECT o.*, u.name AS user_name, u.email AS user_email
      FROM orders o JOIN users u ON u.id = o.user_id ORDER BY o.id DESC LIMIT 8
    `).all().map((row) => orderView(db, row));
    const pendingTopupsList = db.prepare(`
      SELECT t.*, u.name AS user_name, u.email AS user_email
      FROM topups t JOIN users u ON u.id = t.user_id
      WHERE t.status = 'pending' ORDER BY t.id ASC LIMIT 5
    `).all().map((row) => topupView(row));
    return {
      stats: {
        totalSales, todaySales, totalOrders, todayOrders, usersCount,
        pendingTopups, pendingWithdrawals, processingOrders, productsCount, codesAvailable,
      },
      lowStock,
      recentOrders,
      pendingTopups: pendingTopupsList,
    };
  });

  /* --------------------------------- الأقسام --------------------------------- */

  router.add('GET', '/api/admin/categories', (c) => {
    requireAdmin(c);
    const rows = db.prepare(`
      SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count
      FROM categories c ORDER BY c.sort_order, c.id
    `).all();
    return { categories: rows.map((r) => ({ ...r, active: Boolean(r.active) })) };
  });

  router.add('POST', '/api/admin/categories', (c) => {
    requireAdmin(c);
    const b = c.body || {};
    const name = field(b.name, 'اسم القسم', { required: true, min: 1, max: 40 });
    if (db.prepare('SELECT id FROM categories WHERE lower(name) = lower(?)').get(name)) {
      throw new HttpError(409, 'DUPLICATE', 'يوجد قسم بنفس الاسم');
    }
    const icon = field(b.icon, 'الأيقونة', { max: 16 });
    const sortOrder = toInt(b.sort_order, { min: -10000, max: 10000, label: 'الترتيب', fallback: 0 });
    const active = boolInt(b.active, 1);
    const res = db.prepare('INSERT INTO categories (name, icon, sort_order, active) VALUES (?, ?, ?, ?)')
      .run(name, icon, sortOrder, active);
    return { category: db.prepare('SELECT * FROM categories WHERE id = ?').get(Number(res.lastInsertRowid)) };
  });

  router.add('PATCH', '/api/admin/categories/:id', (c) => {
    requireAdmin(c);
    const id = toInt(c.params.id, { min: 1, label: 'القسم' });
    const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
    if (!existing) throw new HttpError(404, 'NOT_FOUND', 'القسم غير موجود');
    const b = c.body || {};
    const name = b.name !== undefined ? field(b.name, 'اسم القسم', { required: true, min: 1, max: 40 }) : existing.name;
    if (name.toLowerCase() !== existing.name.toLowerCase()
      && db.prepare('SELECT id FROM categories WHERE lower(name) = lower(?) AND id != ?').get(name, id)) {
      throw new HttpError(409, 'DUPLICATE', 'يوجد قسم بنفس الاسم');
    }
    const icon = b.icon !== undefined ? field(b.icon, 'الأيقونة', { max: 16 }) : existing.icon;
    const sortOrder = b.sort_order !== undefined ? toInt(b.sort_order, { min: -10000, max: 10000, label: 'الترتيب' }) : existing.sort_order;
    const active = b.active !== undefined ? boolInt(b.active) : existing.active;
    db.prepare('UPDATE categories SET name = ?, icon = ?, sort_order = ?, active = ? WHERE id = ?')
      .run(name, icon, sortOrder, active, id);
    return { category: db.prepare('SELECT * FROM categories WHERE id = ?').get(id) };
  });

  router.add('DELETE', '/api/admin/categories/:id', (c) => {
    requireAdmin(c);
    const id = toInt(c.params.id, { min: 1, label: 'القسم' });
    const existing = db.prepare('SELECT id FROM categories WHERE id = ?').get(id);
    if (!existing) throw new HttpError(404, 'NOT_FOUND', 'القسم غير موجود');
    const count = db.prepare('SELECT COUNT(*) AS c FROM products WHERE category_id = ?').get(id).c;
    if (count > 0) throw new HttpError(409, 'CATEGORY_IN_USE', 'لا يمكن حذف قسم يحتوي على منتجات — انقل المنتجات أو احذفها أولًا');
    db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    return { ok: true };
  });

  /* --------------------------------- المنتجات --------------------------------- */

  router.add('GET', '/api/admin/products', (c) => {
    requireAdmin(c);
    const rows = db.prepare(`
      SELECT p.*, c.name AS category_name,
        (SELECT COUNT(*) FROM codes cd WHERE cd.product_id = p.id AND cd.status = 'available') AS stock,
        (SELECT COUNT(*) FROM codes cd WHERE cd.product_id = p.id AND cd.status = 'sold') AS sold_count
      FROM products p JOIN categories c ON c.id = p.category_id
      ORDER BY c.sort_order, p.sort_order, p.id
    `).all();
    return { products: rows.map((r) => ({ ...productAdminView(r), stock: Number(r.stock), sold_count: Number(r.sold_count) })) };
  });

  router.add('POST', '/api/admin/products', (c) => {
    requireAdmin(c);
    const b = c.body || {};
    const p = validateProduct(db, b);
    const sortOrder = toInt(b.sort_order, { min: -10000, max: 10000, label: 'الترتيب', fallback: 0 });
    const active = boolInt(b.active, 1);
    const res = db.prepare(`
      INSERT INTO products (category_id, name, description, price, image_url, badge, fulfillment, requires_player_id, player_id_label, active, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(p.category_id, p.name, p.description, p.price, p.image_url, p.badge, p.fulfillment, p.requires_player_id, p.player_id_label, active, sortOrder);
    return { product: productAdminView(db.prepare('SELECT * FROM products WHERE id = ?').get(Number(res.lastInsertRowid))) };
  });

  router.add('PATCH', '/api/admin/products/:id', (c) => {
    requireAdmin(c);
    const id = toInt(c.params.id, { min: 1, label: 'المنتج' });
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!existing) throw new HttpError(404, 'NOT_FOUND', 'المنتج غير موجود');
    const b = c.body || {};
    const p = validateProduct(db, b, existing);
    const sortOrder = b.sort_order !== undefined ? toInt(b.sort_order, { min: -10000, max: 10000, label: 'الترتيب' }) : existing.sort_order;
    const active = b.active !== undefined ? boolInt(b.active) : existing.active;
    db.prepare(`
      UPDATE products SET category_id = ?, name = ?, description = ?, price = ?, image_url = ?, badge = ?,
        fulfillment = ?, requires_player_id = ?, player_id_label = ?, active = ?, sort_order = ?
      WHERE id = ?
    `).run(p.category_id, p.name, p.description, p.price, p.image_url, p.badge, p.fulfillment, p.requires_player_id, p.player_id_label, active, sortOrder, id);
    return { product: productAdminView(db.prepare('SELECT * FROM products WHERE id = ?').get(id)) };
  });

  router.add('DELETE', '/api/admin/products/:id', (c) => {
    requireAdmin(c);
    const id = toInt(c.params.id, { min: 1, label: 'المنتج' });
    const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(id);
    if (!existing) throw new HttpError(404, 'NOT_FOUND', 'المنتج غير موجود');
    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    return { ok: true };
  });

  // رفع صورة (تُرسل كـ data URL بعد ضغطها في المتصفح) — تُحفظ في DATA_DIR/uploads
  router.add('POST', '/api/admin/upload', (c) => {
    requireAdmin(c);
    ctx.rateLimit(`upload:${c.user.id}`, 40, 10 * 60 * 1000);
    const dataUrl = String(c.body?.dataUrl || '');
    const m = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!m) throw new HttpError(422, 'VALIDATION', 'صورة غير صالحة (PNG أو JPG أو WEBP أو GIF)');
    if (dataUrl.length > 2_200_000) throw new HttpError(413, 'IMAGE_TOO_LARGE', 'حجم الصورة كبير جدًا (الحد الأقصى 1.5 ميغابايت)');
    let ext = m[1] === 'jpeg' ? 'jpg' : m[1];
    const buf = Buffer.from(m[2], 'base64');
    if (ext === 'jpg' && !MAGIC.jpg(buf)) throw new HttpError(422, 'VALIDATION', 'محتوى الصورة لا يطابق صيغة JPG');
    if (!MAGIC[ext] || !MAGIC[ext](buf)) throw new HttpError(422, 'VALIDATION', 'محتوى الصورة غير صالح');
    const filename = `${crypto.randomBytes(12).toString('hex')}.${ext}`;
    fs.mkdirSync(ctx.uploadsDir, { recursive: true });
    fs.writeFileSync(path.join(ctx.uploadsDir, filename), buf);
    return { url: `/uploads/${filename}` };
  });

  /* --------------------------------- الأكواد --------------------------------- */

  router.add('GET', '/api/admin/products/:id/codes', (c) => {
    requireAdmin(c);
    const productId = toInt(c.params.id, { min: 1, label: 'المنتج' });
    const product = db.prepare('SELECT id, name, fulfillment FROM products WHERE id = ?').get(productId);
    if (!product) throw new HttpError(404, 'NOT_FOUND', 'المنتج غير موجود');
    const status = String(c.query.get('status') || 'available');
    let codes;
    if (status === 'all') {
      codes = db.prepare('SELECT id, code, status, order_id, created_at, sold_at FROM codes WHERE product_id = ? ORDER BY id DESC LIMIT 1000').all(productId);
    } else if (status === 'sold') {
      codes = db.prepare("SELECT id, code, status, order_id, created_at, sold_at FROM codes WHERE product_id = ? AND status = 'sold' ORDER BY id DESC LIMIT 1000").all(productId);
    } else {
      codes = db.prepare("SELECT id, code, status, order_id, created_at, sold_at FROM codes WHERE product_id = ? AND status = 'available' ORDER BY id ASC LIMIT 1000").all(productId);
    }
    const counts = {
      available: db.prepare("SELECT COUNT(*) AS c FROM codes WHERE product_id = ? AND status = 'available'").get(productId).c,
      sold: db.prepare("SELECT COUNT(*) AS c FROM codes WHERE product_id = ? AND status = 'sold'").get(productId).c,
    };
    return { product, counts, codes };
  });

  router.add('POST', '/api/admin/products/:id/codes', (c) => {
    requireAdmin(c);
    const productId = toInt(c.params.id, { min: 1, label: 'المنتج' });
    const product = db.prepare('SELECT id, name FROM products WHERE id = ?').get(productId);
    if (!product) throw new HttpError(404, 'NOT_FOUND', 'المنتج غير موجود');
    const raw = c.body?.codes;
    let parts;
    if (Array.isArray(raw)) parts = raw.map((x) => String(x));
    else parts = String(raw ?? '').split(/[\r\n,;]+/);
    const seen = new Set();
    const codes = [];
    for (const part of parts) {
      const code = part.trim();
      if (!code) continue;
      if (code.length > 300) throw new HttpError(422, 'VALIDATION', 'أحد الأكواد أطول من 300 حرف');
      const key = code.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      codes.push(code);
    }
    if (codes.length === 0) throw new HttpError(422, 'VALIDATION', 'أدخل كودًا واحدًا على الأقل (كل كود في سطر)');
    if (codes.length > 5000) throw new HttpError(422, 'VALIDATION', 'الحد الأقصى 5000 كود في المرة الواحدة');

    const insert = db.prepare("INSERT OR IGNORE INTO codes (product_id, code, status) VALUES (?, ?, 'available')");
    let added = 0;
    tx(db, () => {
      for (const code of codes) {
        const r = insert.run(productId, code);
        added += Number(r.changes || 0);
      }
    });
    const stock = db.prepare("SELECT COUNT(*) AS c FROM codes WHERE product_id = ? AND status = 'available'").get(productId).c;
    return { added, skipped: codes.length - added, stock };
  });

  router.add('DELETE', '/api/admin/codes/:id', (c) => {
    requireAdmin(c);
    const id = toInt(c.params.id, { min: 1, label: 'الكود' });
    const code = db.prepare('SELECT id, status, product_id FROM codes WHERE id = ?').get(id);
    if (!code) throw new HttpError(404, 'NOT_FOUND', 'الكود غير موجود');
    if (code.status === 'sold') throw new HttpError(409, 'CODE_SOLD', 'لا يمكن حذف كود تم بيعه');
    db.prepare('DELETE FROM codes WHERE id = ?').run(id);
    const stock = db.prepare("SELECT COUNT(*) AS c FROM codes WHERE product_id = ? AND status = 'available'").get(code.product_id).c;
    return { ok: true, stock };
  });

  /* --------------------------------- الطلبات --------------------------------- */

  router.add('GET', '/api/admin/orders', (c) => {
    requireAdmin(c);
    const status = String(c.query.get('status') || '');
    const q = String(c.query.get('q') || '').trim();
    const clauses = [];
    const params = [];
    if (['completed', 'processing', 'cancelled'].includes(status)) {
      clauses.push('o.status = ?');
      params.push(status);
    }
    if (q) {
      clauses.push(`(CAST(o.id AS TEXT) = ? OR lower(u.email) LIKE ? ESCAPE '\\' OR lower(u.name) LIKE ? ESCAPE '\\' OR lower(o.product_name) LIKE ? ESCAPE '\\' OR o.player_id LIKE ? ESCAPE '\\')`);
      const like = likeParam(q);
      params.push(q, like, like, like, like);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db.prepare(`
      SELECT o.*, u.name AS user_name, u.email AS user_email
      FROM orders o JOIN users u ON u.id = o.user_id
      ${where} ORDER BY o.id DESC LIMIT 200
    `).all(...params);
    return { orders: rows.map((row) => orderView(db, row)) };
  });

  router.add('POST', '/api/admin/orders/:id/complete', (c) => {
    requireAdmin(c);
    const id = toInt(c.params.id, { min: 1, label: 'الطلب' });
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'الطلب غير موجود');
    if (order.status !== 'processing') throw new HttpError(409, 'INVALID_STATUS', 'هذا الطلب ليس قيد التنفيذ');
    db.prepare("UPDATE orders SET status = 'completed', updated_at = ? WHERE id = ?").run(nowIso(), id);
    return { order: orderView(db, db.prepare('SELECT * FROM orders WHERE id = ?').get(id)) };
  });

  router.add('POST', '/api/admin/orders/:id/cancel', (c) => {
    requireAdmin(c);
    const id = toInt(c.params.id, { min: 1, label: 'الطلب' });
    const result = tx(db, () => {
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
      if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'الطلب غير موجود');
      if (order.status !== 'processing') {
        throw new HttpError(409, 'INVALID_STATUS', 'يمكن إلغاء الطلبات قيد التنفيذ فقط (الطلبات المكتملة تم تسليمها)');
      }
      db.prepare("UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ?").run(nowIso(), id);
      applyWallet(db, order.user_id, order.total, 'refund', `ORDER-${id}`, `استرجاع مبلغ الطلب رقم ${id} (${order.product_name})`);
      return orderView(db, db.prepare('SELECT * FROM orders WHERE id = ?').get(id));
    });
    return { order: result, refunded: result.total };
  });

  /* --------------------------------- طلبات شحن المحفظة --------------------------------- */

  router.add('GET', '/api/admin/topups', (c) => {
    requireAdmin(c);
    const status = String(c.query.get('status') || '');
    const method = String(c.query.get('method') || '');
    const clauses = [];
    const params = [];
    if (['pending', 'approved', 'rejected', 'expired', 'cancelled'].includes(status)) {
      clauses.push('t.status = ?');
      params.push(status);
    }
    if (['madaar', 'libyana', 'card'].includes(method)) {
      clauses.push('t.method = ?');
      params.push(method);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db.prepare(`
      SELECT t.*, u.name AS user_name, u.email AS user_email
      FROM topups t JOIN users u ON u.id = t.user_id
      ${where}
      ORDER BY CASE t.status WHEN 'pending' THEN 0 ELSE 1 END, t.id DESC
      LIMIT 150
    `).all(...params);
    return { topups: rows.map((row) => topupView(row)) };
  });

  router.add('GET', '/api/admin/topups/:id', (c) => {
    requireAdmin(c);
    const id = toInt(c.params.id, { min: 1, label: 'الطلب' });
    const row = db.prepare(`
      SELECT t.*, u.name AS user_name, u.email AS user_email
      FROM topups t JOIN users u ON u.id = t.user_id WHERE t.id = ?
    `).get(id);
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'طلب الشحن غير موجود');
    return { topup: topupView(row, { includeReceipt: true }) };
  });

  router.add('POST', '/api/admin/topups/:id/approve', (c) => {
    const admin = requireAdmin(c);
    const id = toInt(c.params.id, { min: 1, label: 'الطلب' });
    const note = field(c.body?.note, 'ملاحظة', { max: 300 });
    const result = tx(db, () => {
      const t = db.prepare('SELECT * FROM topups WHERE id = ?').get(id);
      if (!t) throw new HttpError(404, 'NOT_FOUND', 'طلب الشحن غير موجود');
      if (t.gateway === 'dpay') {
        throw new HttpError(409, 'GATEWAY_MANAGED', 'طلبات الدفع عبر بوابة DPay تُعتمد تلقائيًا من البوابة ولا تحتاج موافقة يدوية');
      }
      if (t.status !== 'pending') throw new HttpError(409, 'INVALID_STATUS', 'تمت مراجعة هذا الطلب مسبقًا');
      const balance = applyWallet(db, t.user_id, t.amount, 'topup', `TOPUP-${t.id}`, `شحن محفظة (${METHOD_LABEL[t.method] || t.method}) - مرجع: ${t.reference || '-'}`);
      db.prepare("UPDATE topups SET status = 'approved', admin_note = ?, reviewed_at = ?, reviewed_by = ? WHERE id = ?")
        .run(note, nowIso(), admin.id, id);
      return { topup: topupView(db.prepare('SELECT * FROM topups WHERE id = ?').get(id)), balance };
    });
    return result;
  });

  router.add('POST', '/api/admin/topups/:id/reject', (c) => {
    const admin = requireAdmin(c);
    const id = toInt(c.params.id, { min: 1, label: 'الطلب' });
    const note = field(c.body?.note, 'سبب الرفض', { max: 300 });
    const t = db.prepare('SELECT * FROM topups WHERE id = ?').get(id);
    if (!t) throw new HttpError(404, 'NOT_FOUND', 'طلب الشحن غير موجود');
    if (t.status !== 'pending') throw new HttpError(409, 'INVALID_STATUS', 'تمت مراجعة هذا الطلب مسبقًا');
    db.prepare("UPDATE topups SET status = 'rejected', admin_note = ?, reviewed_at = ?, reviewed_by = ? WHERE id = ? AND status = 'pending'")
      .run(note, nowIso(), admin.id, id);
    return { topup: topupView(db.prepare('SELECT * FROM topups WHERE id = ?').get(id)) };
  });

  /* --------------------------------- طلبات السحب --------------------------------- */

  router.add('GET', '/api/admin/withdrawals', (c) => {
    requireAdmin(c);
    const status = String(c.query.get('status') || '');
    const clauses = [];
    const params = [];
    if (['pending', 'paid', 'rejected'].includes(status)) {
      clauses.push('w.status = ?');
      params.push(status);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = db.prepare(`
      SELECT w.*, u.name AS user_name, u.email AS user_email
      FROM withdrawals w JOIN users u ON u.id = w.user_id
      ${where}
      ORDER BY CASE w.status WHEN 'pending' THEN 0 ELSE 1 END, w.id DESC
      LIMIT 150
    `).all(...params);
    return { withdrawals: rows.map(withdrawalView) };
  });

  router.add('POST', '/api/admin/withdrawals/:id/paid', (c) => {
    const admin = requireAdmin(c);
    const id = toInt(c.params.id, { min: 1, label: 'الطلب' });
    const note = field(c.body?.note, 'ملاحظة', { max: 300 });
    const w = db.prepare('SELECT * FROM withdrawals WHERE id = ?').get(id);
    if (!w) throw new HttpError(404, 'NOT_FOUND', 'طلب السحب غير موجود');
    if (w.status !== 'pending') throw new HttpError(409, 'INVALID_STATUS', 'تمت معالجة هذا الطلب مسبقًا');
    db.prepare("UPDATE withdrawals SET status = 'paid', admin_note = ?, processed_at = ?, processed_by = ? WHERE id = ? AND status = 'pending'")
      .run(note, nowIso(), admin.id, id);
    return { withdrawal: withdrawalView(db.prepare('SELECT * FROM withdrawals WHERE id = ?').get(id)) };
  });

  router.add('POST', '/api/admin/withdrawals/:id/reject', (c) => {
    const admin = requireAdmin(c);
    const id = toInt(c.params.id, { min: 1, label: 'الطلب' });
    const note = field(c.body?.note, 'سبب الرفض', { max: 300 });
    const result = tx(db, () => {
      const w = db.prepare('SELECT * FROM withdrawals WHERE id = ?').get(id);
      if (!w) throw new HttpError(404, 'NOT_FOUND', 'طلب السحب غير موجود');
      if (w.status !== 'pending') throw new HttpError(409, 'INVALID_STATUS', 'تمت معالجة هذا الطلب مسبقًا');
      db.prepare("UPDATE withdrawals SET status = 'rejected', admin_note = ?, processed_at = ?, processed_by = ? WHERE id = ? AND status = 'pending'")
        .run(note, nowIso(), admin.id, id);
      const balance = applyWallet(db, w.user_id, w.amount, 'withdraw_refund', `WD-${w.id}`, 'إعادة مبلغ طلب سحب مرفوض');
      return { withdrawal: withdrawalView(db.prepare('SELECT * FROM withdrawals WHERE id = ?').get(id)), balance };
    });
    return result;
  });

  /* --------------------------------- المستخدمون والصلاحيات --------------------------------- */

  router.add('GET', '/api/admin/users', (c) => {
    requireAdmin(c);
    const q = String(c.query.get('q') || '').trim();
    const params = [];
    let where = '';
    if (q) {
      const like = likeParam(q);
      where = `WHERE lower(u.email) LIKE ? ESCAPE '\\' OR lower(u.name) LIKE ? ESCAPE '\\'`;
      params.push(like, like);
    }
    const rows = db.prepare(`
      SELECT u.id, u.email, u.name, u.picture, u.role, u.balance, u.provider, u.created_at, u.last_login_at,
        (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders_count,
        (SELECT COALESCE(SUM(o.total),0) FROM orders o WHERE o.user_id = u.id AND o.status != 'cancelled') AS total_spent
      FROM users u ${where}
      ORDER BY CASE u.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, u.id ASC
      LIMIT 300
    `).all(...params);
    return { users: rows };
  });

  router.add('POST', '/api/admin/users/:id/role', (c) => {
    const owner = requireOwner(c);
    const id = toInt(c.params.id, { min: 1, label: 'المستخدم' });
    const role = String(c.body?.role || '');
    if (!['user', 'admin', 'owner'].includes(role)) {
      throw new HttpError(422, 'VALIDATION', 'الصلاحية يجب أن تكون: user أو admin أو owner');
    }
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!target) throw new HttpError(404, 'NOT_FOUND', 'المستخدم غير موجود');
    if (target.role === role) return { user: sanitizeUser(target) };
    if (target.role === 'owner' && role !== 'owner') {
      const owners = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'owner'").get().c;
      if (owners <= 1) throw new HttpError(409, 'LAST_OWNER', 'لا يمكن إزالة صلاحية آخر مالك في المتجر');
    }
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id);
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    return { user: sanitizeUser(updated) };
  });

  router.add('POST', '/api/admin/users/:id/balance', (c) => {
    const owner = requireOwner(c);
    const id = toInt(c.params.id, { min: 1, label: 'المستخدم' });
    const amount = parseSignedAmount(c.body?.amount, { min: 1, max: 500_000_000, name: 'المبلغ' });
    const note = field(c.body?.note, 'سبب التعديل', { required: true, min: 2, max: 200 });
    const result = tx(db, () => {
      const target = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
      if (!target) throw new HttpError(404, 'NOT_FOUND', 'المستخدم غير موجود');
      const balance = applyWallet(
        db, id, amount, amount > 0 ? 'admin_credit' : 'admin_debit', 'ADJUST',
        `تعديل يدوي بواسطة المالك: ${note}`
      );
      return { user: sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id)), balance };
    });
    return result;
  });

  /* --------------------------------- الإعدادات --------------------------------- */

  router.add('GET', '/api/admin/settings', (c) => {
    requireAdmin(c);
    return {
      settings: getSettings(db),
      meta: {
        cardMode: ctx.cardMode,
        dpayMode: ctx.dpay ? ctx.dpay.mode : null,
        publicUrlConfigured: /^https:\/\//i.test(String(config.publicUrl || '')),
        ownerEmailConfigured: Boolean(config.ownerEmail),
        googleConfigured: Boolean(config.googleClientId),
        demoLogin: Boolean(config.allowDemoLogin),
        writableKeys: WRITABLE_KEYS,
      },
    };
  });

  router.add('PUT', '/api/admin/settings', (c) => {
    requireOwner(c);
    const body = c.body && typeof c.body === 'object' ? (c.body.settings && typeof c.body.settings === 'object' ? c.body.settings : c.body) : {};
    const patch = {};
    for (const key of WRITABLE_KEYS) {
      if (Object.prototype.hasOwnProperty.call(body, key)) patch[key] = body[key];
    }
    if (Object.keys(patch).length === 0) throw new HttpError(422, 'VALIDATION', 'لا توجد إعدادات للحفظ');
    const result = updateSettings(db, patch);
    return result;
  });
}

export { METHOD_LABEL, attachOrderCodes };

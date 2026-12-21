import { HttpError, toInt, field, nowIso, formatDirhams } from '../util.js';
import { assertTermsAccepted } from '../settings.js';
import { applyWallet, tx } from '../db.js';
import { requireUser, orderView, attachOrderCodes } from './helpers.js';

const PLAYER_ID_RE = /^[\p{L}\p{N}_.\-@ ]+$/u;

export function registerOrderRoutes(router, ctx) {
  const { db } = ctx;

  // شراء منتج: خصم تلقائي من المحفظة + تسليم الكود أو بدء التنفيذ اليدوي
  router.add('POST', '/api/orders', (c) => {
    const user = requireUser(c);
    ctx.rateLimit(`order:${user.id}`, 60, 5 * 60 * 1000);
    const body = c.body || {};
    const termsVersion = assertTermsAccepted(db, body);
    const productId = toInt(body.product_id, { min: 1, label: 'المنتج' });
    const qty = toInt(body.qty ?? 1, { min: 1, max: 10, label: 'الكمية' });

    const result = tx(db, () => {
      const product = db.prepare(
        'SELECT p.*, c.active AS category_active FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?'
      ).get(productId);
      if (!product || !product.active || !product.category_active) {
        throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'المنتج غير موجود أو غير متوفر حاليًا');
      }

      let playerId = '';
      if (product.requires_player_id) {
        playerId = field(body.player_id, product.player_id_label || 'آي دي اللاعب', {
          required: true, min: 2, max: 80, pattern: PLAYER_ID_RE, patternMessage: 'آي دي اللاعب يحتوي على رموز غير مسموحة',
        });
      }

      const isCode = product.fulfillment === 'code';
      let picked = [];
      if (isCode) {
        picked = db.prepare(
          "SELECT id, code FROM codes WHERE product_id = ? AND status = 'available' ORDER BY id LIMIT ?"
        ).all(product.id, qty);
        if (picked.length < qty) {
          throw new HttpError(409, 'OUT_OF_STOCK', 'الكمية المطلوبة غير متوفرة حاليًا', { available: picked.length });
        }
      }

      const total = product.price * qty;
      const fresh = db.prepare('SELECT balance FROM users WHERE id = ?').get(user.id);
      if (!fresh || fresh.balance < total) {
        throw new HttpError(
          402, 'INSUFFICIENT_BALANCE',
          `رصيد محفظتك غير كافٍ. المطلوب ${formatDirhams(total)} د.ل والمتاح ${formatDirhams(fresh ? fresh.balance : 0)} د.ل`,
          { required: total, balance: fresh ? fresh.balance : 0 }
        );
      }

      const acceptedAt = nowIso();
      const status = isCode ? 'completed' : 'processing';
      const ins = db.prepare(`
        INSERT INTO orders (user_id, product_id, product_name, product_image, unit_price, qty, total, player_id, status, terms_version, terms_accepted_at, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        user.id, product.id, product.name, product.image_url || '', product.price, qty, total,
        playerId, status, termsVersion, acceptedAt, acceptedAt, acceptedAt
      );
      const orderId = Number(ins.lastInsertRowid);

      const balance = applyWallet(db, user.id, -total, 'purchase', `ORDER-${orderId}`, `${product.name} × ${qty}`);

      if (isCode) {
        const markSold = db.prepare("UPDATE codes SET status = 'sold', order_id = ?, sold_at = ? WHERE id = ? AND status = 'available'");
        const insCode = db.prepare('INSERT INTO order_codes (order_id, code_id, code) VALUES (?, ?, ?)');
        for (const code of picked) {
          markSold.run(orderId, acceptedAt, code.id);
          insCode.run(orderId, code.id, code.code);
        }
      }

      const order = orderView(db, db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId));
      return { order, balance };
    });

    return { order: result.order, balance: result.balance };
  });

  router.add('GET', '/api/orders', (c) => {
    const user = requireUser(c);
    const rows = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 200').all(user.id);
    return { orders: rows.map((row) => attachOrderCodes(db, row)) };
  });

  router.add('GET', '/api/orders/:id', (c) => {
    const user = requireUser(c);
    const id = toInt(c.params.id, { min: 1, label: 'الطلب' });
    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
    if (!row) throw new HttpError(404, 'ORDER_NOT_FOUND', 'الطلب غير موجود');
    const isStaff = user.role === 'admin' || user.role === 'owner';
    if (row.user_id !== user.id && !isStaff) throw new HttpError(404, 'ORDER_NOT_FOUND', 'الطلب غير موجود');
    return { order: attachOrderCodes(db, row) };
  });
}

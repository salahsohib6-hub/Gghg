import { HttpError, toInt } from '../util.js';
import { getPublicSettings } from '../settings.js';

const PRODUCT_SELECT = `
  SELECT p.id, p.category_id, c.name AS category_name, c.icon AS category_icon,
         p.name, p.description, p.price, p.image_url, p.badge, p.fulfillment,
         p.requires_player_id, p.player_id_label, p.active, p.sort_order, p.created_at
  FROM products p JOIN categories c ON c.id = p.category_id
`;

export function productPublicView(row, stock) {
  const isCode = row.fulfillment === 'code';
  return {
    id: row.id,
    category_id: row.category_id,
    category_name: row.category_name,
    category_icon: row.category_icon || '',
    name: row.name,
    description: row.description,
    price: row.price,
    image_url: row.image_url,
    badge: row.badge,
    fulfillment: row.fulfillment,
    requires_player_id: Boolean(row.requires_player_id),
    player_id_label: row.player_id_label,
    stock: isCode ? Number(stock || 0) : null,
    sold_out: isCode ? Number(stock || 0) <= 0 : false,
    created_at: row.created_at,
  };
}

export function stockOf(db, productId) {
  return db.prepare("SELECT COUNT(*) AS c FROM codes WHERE product_id = ? AND status = 'available'").get(productId).c;
}

export function registerStoreRoutes(router, ctx) {
  const { db } = ctx;

  // واجهة المتجر العامة: الأقسام والمنتجات النشطة
  router.add('GET', '/api/store', () => {
    const categories = db.prepare('SELECT id, name, icon, sort_order FROM categories WHERE active = 1 ORDER BY sort_order, id').all();
    const rows = db.prepare(`${PRODUCT_SELECT} WHERE p.active = 1 AND c.active = 1 ORDER BY p.sort_order, p.id`).all();
    const stockStmt = db.prepare("SELECT COUNT(*) AS c FROM codes WHERE product_id = ? AND status = 'available'");
    const counts = new Map();
    const products = rows.map((row) => {
      const stock = row.fulfillment === 'code' ? stockStmt.get(row.id).c : null;
      counts.set(row.category_id, (counts.get(row.category_id) || 0) + 1);
      return productPublicView(row, stock);
    });
    return {
      settings: getPublicSettings(db),
      categories: categories.map((cat) => ({ ...cat, product_count: counts.get(cat.id) || 0 })),
      products,
    };
  });

  router.add('GET', '/api/products/:id', (c) => {
    const id = toInt(c.params.id, { min: 1, label: 'المنتج' });
    const row = db.prepare(`${PRODUCT_SELECT} WHERE p.id = ? AND p.active = 1 AND c.active = 1`).get(id);
    if (!row) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'المنتج غير موجود أو غير متوفر حاليًا');
    const stock = row.fulfillment === 'code' ? stockOf(db, row.id) : null;
    return { product: productPublicView(row, stock) };
  });
}

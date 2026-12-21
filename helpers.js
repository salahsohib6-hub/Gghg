import { HttpError } from '../util.js';

export function requireUser(c) {
  if (!c.user) throw new HttpError(401, 'UNAUTHENTICATED', 'يجب تسجيل الدخول أولًا');
  return c.user;
}

export function requireAdmin(c) {
  const user = requireUser(c);
  if (user.role !== 'admin' && user.role !== 'owner') {
    throw new HttpError(403, 'FORBIDDEN', 'هذه العملية تتطلب صلاحية مشرف أو مالك');
  }
  return user;
}

export function requireOwner(c) {
  const user = requireUser(c);
  if (user.role !== 'owner') {
    throw new HttpError(403, 'OWNER_ONLY', 'هذه العملية تتطلب صلاحية المالك');
  }
  return user;
}

export function topupView(row, { includeReceipt = false } = {}) {
  if (!row) return null;
  const out = {
    id: row.id,
    user_id: row.user_id,
    amount: row.amount,
    method: row.method,
    reference: row.reference,
    sender_phone: row.sender_phone,
    note: row.note,
    status: row.status,
    gateway: row.gateway,
    gateway_url: row.gateway === 'dpay' && row.status === 'pending' ? row.gateway_url : '',
    gateway_payment_id: row.gateway_payment_id || '',
    admin_note: row.admin_note,
    terms_version: row.terms_version,
    created_at: row.created_at,
    reviewed_at: row.reviewed_at,
    has_receipt: Boolean(row.receipt),
  };
  if (includeReceipt) out.receipt = row.receipt || '';
  if (row.user_name !== undefined) out.user_name = row.user_name;
  if (row.user_email !== undefined) out.user_email = row.user_email;
  return out;
}

export function withdrawalView(row) {
  return {
    id: row.id,
    user_id: row.user_id,
    amount: row.amount,
    method: row.method,
    account_number: row.account_number,
    account_name: row.account_name,
    status: row.status,
    admin_note: row.admin_note,
    created_at: row.created_at,
    processed_at: row.processed_at,
    ...(row.user_name !== undefined ? { user_name: row.user_name } : {}),
    ...(row.user_email !== undefined ? { user_email: row.user_email } : {}),
  };
}

export function attachOrderCodes(db, order) {
  const codes = db.prepare('SELECT id, code FROM order_codes WHERE order_id = ? ORDER BY id').all(order.id);
  return { ...order, codes };
}

export function orderView(db, row) {
  if (!row) return null;
  const base = {
    id: row.id,
    user_id: row.user_id,
    product_id: row.product_id,
    product_name: row.product_name,
    product_image: row.product_image,
    unit_price: row.unit_price,
    qty: row.qty,
    total: row.total,
    player_id: row.player_id,
    status: row.status,
    terms_version: row.terms_version,
    terms_accepted_at: row.terms_accepted_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
  if (row.user_name !== undefined) base.user_name = row.user_name;
  if (row.user_email !== undefined) base.user_email = row.user_email;
  return attachOrderCodes(db, base);
}

export function normalizePhone(value) {
  return String(value || '').replace(/[\s\-()]/g, '');
}

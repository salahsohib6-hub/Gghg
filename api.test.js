import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, makeClient, TERMS_V1 } from './helpers.js';

const PNG_1X1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

let srv;
let owner, sara, ali, guest;
const state = {};

before(async () => {
  srv = await startTestServer();
  owner = makeClient(srv.base);
  sara = makeClient(srv.base);
  ali = makeClient(srv.base);
  guest = makeClient(srv.base);
});

after(async () => {
  await srv.close();
});

test('الإعدادات العامة والمتجر', async () => {
  const cfg = await guest.get('/api/config');
  assert.equal(cfg.status, 200);
  assert.equal(cfg.data.demoLogin, true);
  assert.equal(cfg.data.googleClientId, '');
  assert.equal(cfg.data.cardMode, 'demo');
  assert.equal(cfg.data.storeName, 'PROGAMING');
  assert.match(cfg.headers.get('content-security-policy') || '', /frame-ancestors 'none'/);

  const store = await guest.get('/api/store');
  assert.equal(store.status, 200);
  assert.equal(store.data.settings.store_name, 'PROGAMING');
  assert.equal(store.data.categories.length, 5);
  const pubg = store.data.categories.find((c) => c.name === 'ببجي موبايل');
  assert.equal(pubg.product_count, 3, 'الأقسام ذات الشحن اليدوي تُحسب أيضًا');
  assert.equal(store.data.products.length, 13);
  const steam = store.data.products.find((p) => p.name === 'بطاقة ستيم 10$');
  assert.equal(steam.price, 38000);
  assert.equal(steam.stock, 6);
  assert.equal(steam.sold_out, false);
  const pubgProduct = store.data.products.find((p) => p.name.includes('60 UC'));
  assert.equal(pubgProduct.requires_player_id, true);
  assert.equal(pubgProduct.stock, null);
  assert.equal(pubgProduct.sold_out, false);

  const terms = await guest.get('/api/terms');
  assert.equal(terms.status, 200);
  assert.equal(terms.data.version, 1);
  assert.ok(terms.data.text.length > 100);

  const detail = await guest.get(`/api/products/${steam.id}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.data.product.id, steam.id);
});

test('الحماية الأساسية: جلسة، CSRF، صلاحيات', async () => {
  assert.equal((await guest.get('/api/wallet')).status, 401);
  assert.equal((await guest.post('/api/orders', { product_id: 1 })).status, 401);
  const csrf = await guest.post('/api/auth/demo', { email: 'x@y.com', name: 'x' }, { noClientHeader: true });
  assert.equal(csrf.status, 403);
  assert.equal(csrf.data.error.code, 'CSRF');
  const badOrigin = await guest.post('/api/auth/demo', { email: 'x@y.com', name: 'x' }, { headers: { Origin: 'https://evil.example' } });
  assert.equal(badOrigin.status, 403);

  const me = await guest.get('/api/me');
  assert.equal(me.status, 200);
  assert.equal(me.data.user, null);
});

test('تسجيل الدخول: أول حساب يصبح المالك', async () => {
  const r1 = await owner.post('/api/auth/demo', { email: 'owner@progaming.ly', name: 'مالك المتجر' });
  assert.equal(r1.status, 200, JSON.stringify(r1.data));
  assert.equal(r1.data.user.role, 'owner');
  assert.ok(owner.getCookie().startsWith('pg_session='));

  const r2 = await sara.post('/api/auth/demo', { email: 'sara@example.com', name: 'سارة' });
  assert.equal(r2.data.user.role, 'user');
  const r3 = await ali.post('/api/auth/demo', { email: 'ali@example.com', name: 'علي' });
  assert.equal(r3.data.user.role, 'user');
  state.aliId = r3.data.user.id;
  state.saraId = r2.data.user.id;
  state.ownerId = r1.data.user.id;

  // بريد غير صالح
  const bad = await guest.post('/api/auth/demo', { email: 'not-an-email', name: 'تجربة' });
  assert.equal(bad.status, 422);

  // مستخدم عادي لا يستطيع الوصول للإدارة
  const forbidden = await sara.get('/api/admin/overview');
  assert.equal(forbidden.status, 403);
  const forbidden2 = await sara.post('/api/admin/categories', { name: 'قسم' });
  assert.equal(forbidden2.status, 403);
  const guestAdmin = await guest.get('/api/admin/overview');
  assert.equal(guestAdmin.status, 401);
});

test('لوحة التحكم: إدارة الأقسام والمنتجات والصور والأكواد', async () => {
  const cat = await owner.post('/api/admin/categories', { name: 'اختبار', icon: '🧪', sort_order: 99 });
  assert.equal(cat.status, 200, JSON.stringify(cat.data));
  state.catId = cat.data.category.id;
  const dup = await owner.post('/api/admin/categories', { name: 'اختبار' });
  assert.equal(dup.status, 409);

  const p1 = await owner.post('/api/admin/products', {
    name: 'كود تجريبي', category_id: state.catId, price: '10.500', fulfillment: 'code',
    image_url: '/img/gift.svg', badge: 'جديد', description: 'منتج اختبار',
  });
  assert.equal(p1.status, 200, JSON.stringify(p1.data));
  assert.equal(p1.data.product.price, 10500);
  assert.equal(p1.data.product.fulfillment, 'code');
  state.codeProductId = p1.data.product.id;

  const p2 = await owner.post('/api/admin/products', {
    name: 'شحن يدوي', category_id: state.catId, price: 5, fulfillment: 'manual',
    requires_player_id: true, player_id_label: 'آي دي الحساب', description: 'شحن مباشر',
  });
  assert.equal(p2.status, 200, JSON.stringify(p2.data));
  assert.equal(p2.data.product.price, 5000);
  assert.equal(p2.data.product.requires_player_id, true);
  state.manualProductId = p2.data.product.id;

  const patched = await owner.patch(`/api/admin/products/${state.codeProductId}`, { price: '12' });
  assert.equal(patched.status, 200);
  assert.equal(patched.data.product.price, 12000);

  // تحقق من المدخلات
  assert.equal((await owner.post('/api/admin/products', { name: 'x', category_id: state.catId, price: 'abc', fulfillment: 'code' })).status, 422);
  assert.equal((await owner.post('/api/admin/products', { name: 'x', category_id: state.catId, price: 5, fulfillment: 'code', image_url: 'javascript:alert(1)' })).status, 422);
  assert.equal((await owner.post('/api/admin/products', { name: 'x', category_id: 99999, price: 5, fulfillment: 'code' })).status, 422);
  assert.equal((await owner.post('/api/admin/products', { name: 'x', category_id: state.catId, price: 5, fulfillment: 'weird' })).status, 422);

  // المنتج ظاهر في المتجر مع sold_out لأن المخزون صفر
  let store = await guest.get('/api/store');
  let pub = store.data.products.find((p) => p.id === state.codeProductId);
  assert.equal(pub.price, 12000);
  assert.equal(pub.sold_out, true);
  assert.equal(pub.stock, 0);

  // إضافة أكواد دفعة واحدة مع تكرار
  const add1 = await owner.post(`/api/admin/products/${state.codeProductId}/codes`, { codes: 'AAA-111\nAAA-222\nAAA-111\n\nBBB-333' });
  assert.equal(add1.status, 200, JSON.stringify(add1.data));
  assert.equal(add1.data.added, 3);
  assert.equal(add1.data.stock, 3);

  const add2 = await owner.post(`/api/admin/products/${state.codeProductId}/codes`, { codes: 'AAA-111\nCCC-444' });
  assert.equal(add2.data.added, 1);
  assert.equal(add2.data.skipped, 1);
  assert.equal(add2.data.stock, 4);

  const list = await owner.get(`/api/admin/products/${state.codeProductId}/codes?status=available`);
  assert.equal(list.status, 200);
  assert.equal(list.data.codes.length, 4);
  assert.equal(list.data.counts.available, 4);
  const bbb = list.data.codes.find((cd) => cd.code === 'BBB-333');
  const delCode = await owner.del(`/api/admin/codes/${bbb.id}`);
  assert.equal(delCode.status, 200);
  assert.equal(delCode.data.stock, 3);

  store = await guest.get('/api/store');
  pub = store.data.products.find((p) => p.id === state.codeProductId);
  assert.equal(pub.stock, 3);
  assert.equal(pub.sold_out, false);

  // رفع صورة
  const up = await owner.post('/api/admin/upload', { dataUrl: PNG_1X1 });
  assert.equal(up.status, 200, JSON.stringify(up.data));
  assert.match(up.data.url, /^\/uploads\/[a-f0-9]+\.png$/);
  const img = await fetch(srv.base + up.data.url);
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/png');
  assert.ok((await img.arrayBuffer()).byteLength > 10);
  assert.equal((await owner.post('/api/admin/upload', { dataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' })).status, 422);
  assert.equal((await owner.post('/api/admin/upload', { dataUrl: 'data:image/png;base64,aGVsbG8=' })).status, 422);

  // لا يمكن حذف قسم يحتوي على منتجات
  const delCat = await owner.del(`/api/admin/categories/${state.catId}`);
  assert.equal(delCat.status, 409);

  // منتج غير موجود
  assert.equal((await owner.patch('/api/admin/products/999999', { price: 10 })).status, 404);
  assert.equal(await (async () => (await owner.get('/api/nope')).status)(), 404);
});

test('شحن المحفظة بالحوالة: الشروط، المراجعة، والاعتماد', async () => {
  const base = { amount: '50', method: 'madaar', reference: 'TRX-001', sender_phone: '0912345678' };

  // بدون موافقة الشروط
  let r = await sara.post('/api/topups', base);
  assert.equal(r.status, 422);
  assert.equal(r.data.error.code, 'TERMS_REQUIRED');

  // نسخة شروط خاطئة
  r = await sara.post('/api/topups', { ...base, terms_accepted: true, terms_version: 7 });
  assert.equal(r.status, 409);
  assert.equal(r.data.error.code, 'TERMS_CHANGED');

  // رقم الاستلام غير مضبوط بعد
  r = await sara.post('/api/topups', { ...base, ...TERMS_V1 });
  assert.equal(r.status, 409);
  assert.equal(r.data.error.code, 'METHOD_NOT_CONFIGURED');

  // المالك يضبط أرقام الحوالة
  const settings = await owner.put('/api/admin/settings', {
    madaar_number: '0910000001', madaar_name: 'PROGAMING', libyana_number: '0910000002', libyana_name: 'PROGAMING', min_topup: '5',
  });
  assert.equal(settings.status, 200, JSON.stringify(settings.data));
  assert.equal(settings.data.termsChanged, false);
  assert.equal(settings.data.terms_version, 1);

  // إنشاء طلب شحن يدوي
  r = await sara.post('/api/topups', { ...base, ...TERMS_V1 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.topup.status, 'pending');
  assert.equal(r.data.topup.amount, 50000);
  assert.equal(r.data.topup.reference, 'TRX-001');
  state.saraTopup1 = r.data.topup.id;

  // مرجع مكرر
  r = await sara.post('/api/topups', { ...base, ...TERMS_V1 });
  assert.equal(r.status, 409);
  assert.equal(r.data.error.code, 'DUPLICATE_REFERENCE');

  // نفس المرجع لكن بطريقة أخرى مقبول
  r = await sara.post('/api/topups', { ...base, method: 'libyana', ...TERMS_V1 });
  assert.equal(r.status, 200);
  state.saraTopup2 = r.data.topup.id;

  // مبلغ أقل من الحد الأدنى
  r = await sara.post('/api/topups', { ...base, amount: '2', reference: 'TRX-LOW', ...TERMS_V1 });
  assert.equal(r.status, 422);

  // هاتف غير صالح
  r = await sara.post('/api/topups', { ...base, reference: 'TRX-PHONE', sender_phone: 'abc', ...TERMS_V1 });
  assert.equal(r.status, 422);

  // إيصال غير صالح
  r = await sara.post('/api/topups', { ...base, reference: 'TRX-REC', receipt: 'data:text/html;base64,PHNjcmlwdD4=', ...TERMS_V1 });
  assert.equal(r.status, 422);

  // طلب لعلي مع إيصال صورة
  r = await ali.post('/api/topups', { amount: '20', method: 'libyana', reference: 'TRX-ALI-1', sender_phone: '0921112233', receipt: PNG_1X1, ...TERMS_V1 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.topup.has_receipt, true);
  state.aliTopup1 = r.data.topup.id;

  // الرصيد لم يتغير قبل الموافقة
  assert.equal((await sara.get('/api/me')).data.user.balance, 0);

  // المستخدم لا يستطيع الموافقة
  assert.equal((await sara.post(`/api/admin/topups/${state.saraTopup1}/approve`, {})).status, 403);

  // قائمة الإدارة + تفاصيل مع الإيصال
  const pend = await owner.get('/api/admin/topups?status=pending');
  assert.equal(pend.status, 200);
  assert.ok(pend.data.topups.length >= 3);
  assert.equal(pend.data.topups[0].receipt, undefined);
  const detail = await owner.get(`/api/admin/topups/${state.aliTopup1}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.data.topup.receipt, PNG_1X1);
  assert.equal(detail.data.topup.user_email, 'ali@example.com');

  // الموافقة على طلب سارة
  let ap = await owner.post(`/api/admin/topups/${state.saraTopup1}/approve`, { note: 'تم التحقق من الحوالة' });
  assert.equal(ap.status, 200, JSON.stringify(ap.data));
  assert.equal(ap.data.topup.status, 'approved');
  assert.equal(ap.data.balance, 50000);
  assert.equal((await sara.get('/api/me')).data.user.balance, 50000);
  assert.equal((await owner.post(`/api/admin/topups/${state.saraTopup1}/approve`, {})).status, 409);

  // رفض الطلب الثاني
  const rej = await owner.post(`/api/admin/topups/${state.saraTopup2}/reject`, { note: 'لم يصل المبلغ' });
  assert.equal(rej.status, 200);
  assert.equal(rej.data.topup.status, 'rejected');
  assert.equal(rej.data.topup.admin_note, 'لم يصل المبلغ');

  // اعتماد طلب علي
  ap = await owner.post(`/api/admin/topups/${state.aliTopup1}/approve`, {});
  assert.equal(ap.status, 200);
  assert.equal(ap.data.balance, 20000);

  // سجل العمليات
  const txs = await sara.get('/api/wallet/transactions');
  assert.equal(txs.data.transactions.length, 1);
  assert.equal(txs.data.transactions[0].type, 'topup');
  assert.equal(txs.data.transactions[0].amount, 50000);
  assert.equal(txs.data.transactions[0].balance_after, 50000);
});

test('الشراء: خصم تلقائي وتسليم كود فوري', async () => {
  // بدون شروط
  let r = await sara.post('/api/orders', { product_id: state.codeProductId, qty: 1 });
  assert.equal(r.status, 422);
  assert.equal(r.data.error.code, 'TERMS_REQUIRED');
  r = await sara.post('/api/orders', { product_id: state.codeProductId, qty: 1, terms_accepted: true, terms_version: 99 });
  assert.equal(r.status, 409);
  assert.equal(r.data.error.code, 'TERMS_CHANGED');

  r = await sara.post('/api/orders', { product_id: state.codeProductId, qty: 1, ...TERMS_V1 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.order.status, 'completed');
  assert.equal(r.data.order.total, 12000);
  assert.equal(r.data.order.unit_price, 12000);
  assert.equal(r.data.order.terms_version, 1);
  assert.ok(r.data.order.terms_accepted_at);
  assert.equal(r.data.order.codes.length, 1);
  assert.equal(r.data.order.codes[0].code, 'AAA-111');
  assert.equal(r.data.balance, 38000);
  state.saraOrder1 = r.data.order.id;

  // المخزون نقص
  const store = await guest.get('/api/store');
  assert.equal(store.data.products.find((p) => p.id === state.codeProductId).stock, 2);

  // الكمية أكبر من المخزون
  r = await sara.post('/api/orders', { product_id: state.codeProductId, qty: 5, ...TERMS_V1 });
  assert.equal(r.status, 409);
  assert.equal(r.data.error.code, 'OUT_OF_STOCK');
  assert.equal((await sara.get('/api/me')).data.user.balance, 38000);

  // رصيد غير كافٍ (المطلوب 24.000 د.ل ورصيد علي 20.000)
  r = await ali.post('/api/orders', { product_id: state.codeProductId, qty: 2, ...TERMS_V1 });
  assert.equal(r.status, 402);
  assert.equal(r.data.error.code, 'INSUFFICIENT_BALANCE');

  // طلبات سارة
  const mine = await sara.get('/api/orders');
  assert.equal(mine.status, 200);
  assert.equal(mine.data.orders[0].id, state.saraOrder1);
  assert.equal(mine.data.orders[0].codes[0].code, 'AAA-111');
  // سارة لا ترى طلب غيره (غير موجود)
  assert.equal((await ali.get(`/api/orders/${state.saraOrder1}`)).status, 404);

  // طلب منتج غير موجود
  r = await sara.post('/api/orders', { product_id: 999999, qty: 1, ...TERMS_V1 });
  assert.equal(r.status, 404);
});

test('الشحن اليدوي: آي دي اللاعب، إكمال الطلب، والإلغاء مع الاسترجاع', async () => {
  // نسيان آي دي اللاعب
  let r = await ali.post('/api/orders', { product_id: state.manualProductId, qty: 1, ...TERMS_V1 });
  assert.equal(r.status, 422);
  assert.equal((await ali.get('/api/me')).data.user.balance, 20000);

  // آي دي غير صالح
  r = await ali.post('/api/orders', { product_id: state.manualProductId, qty: 1, player_id: '<script>', ...TERMS_V1 });
  assert.equal(r.status, 422);

  r = await ali.post('/api/orders', { product_id: state.manualProductId, qty: 1, player_id: 'player@123', ...TERMS_V1 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.order.status, 'processing');
  assert.equal(r.data.order.player_id, 'player@123');
  assert.equal(r.data.order.codes.length, 0);
  assert.equal(r.data.balance, 15000);
  state.aliOrder1 = r.data.order.id;

  // الإدارة: قائمة قيد التنفيذ ثم الإكمال
  const list = await owner.get('/api/admin/orders?status=processing&q=player@123');
  assert.equal(list.status, 200);
  assert.ok(list.data.orders.some((o) => o.id === state.aliOrder1));
  assert.equal(list.data.orders[0].user_email, 'ali@example.com');
  const done = await owner.post(`/api/admin/orders/${state.aliOrder1}/complete`, {});
  assert.equal(done.status, 200);
  assert.equal(done.data.order.status, 'completed');
  assert.equal((await owner.post(`/api/admin/orders/${state.aliOrder1}/complete`, {})).status, 409);
  assert.equal((await owner.post(`/api/admin/orders/${state.aliOrder1}/cancel`, {})).status, 409);

  // طلب ثانٍ ثم إلغاؤه واسترجاع المبلغ
  r = await ali.post('/api/orders', { product_id: state.manualProductId, qty: 1, player_id: '99887766', ...TERMS_V1 });
  assert.equal(r.status, 200);
  assert.equal(r.data.balance, 10000);
  const order2 = r.data.order.id;
  const cancel = await owner.post(`/api/admin/orders/${order2}/cancel`, {});
  assert.equal(cancel.status, 200);
  assert.equal(cancel.data.refunded, 5000);
  assert.equal(cancel.data.order.status, 'cancelled');
  assert.equal((await ali.get('/api/me')).data.user.balance, 15000);
  const txs = await ali.get('/api/wallet/transactions');
  assert.equal(txs.data.transactions[0].type, 'refund');
  assert.equal(txs.data.transactions[0].amount, 5000);
});

test('سحب الرصيد: الحجز، الرفض مع الإعادة، والدفع', async () => {
  let r = await ali.post('/api/withdrawals', { amount: '20', method: 'madaar', account_number: '0912345678', account_name: 'علي', ...TERMS_V1 });
  assert.equal(r.status, 402);
  assert.equal(r.data.error.code, 'INSUFFICIENT_BALANCE');

  r = await ali.post('/api/withdrawals', { amount: '10', method: 'madaar', account_number: '0912345678', account_name: 'علي' });
  assert.equal(r.status, 422);
  assert.equal(r.data.error.code, 'TERMS_REQUIRED');

  r = await ali.post('/api/withdrawals', { amount: '10', method: 'madaar', account_number: '0912345678', account_name: 'علي', ...TERMS_V1 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.balance, 5000);
  assert.equal(r.data.withdrawal.status, 'pending');
  const wd1 = r.data.withdrawal.id;

  // الرفض يعيد المبلغ
  const rej = await owner.post(`/api/admin/withdrawals/${wd1}/reject`, { note: 'رقم الحساب غير صحيح' });
  assert.equal(rej.status, 200);
  assert.equal(rej.data.withdrawal.status, 'rejected');
  assert.equal(rej.data.balance, 15000);
  assert.equal((await owner.post(`/api/admin/withdrawals/${wd1}/reject`, {})).status, 409);

  // طلب جديد ثم الدفع
  r = await ali.post('/api/withdrawals', { amount: '5', method: 'libyana', account_number: '0921112233', account_name: 'علي', ...TERMS_V1 });
  assert.equal(r.status, 200);
  const wd2 = r.data.withdrawal.id;
  assert.equal(r.data.balance, 10000);
  const adminList = await owner.get('/api/admin/withdrawals?status=pending');
  assert.ok(adminList.data.withdrawals.some((w) => w.id === wd2));
  const paid = await owner.post(`/api/admin/withdrawals/${wd2}/paid`, { note: 'تم التحويل' });
  assert.equal(paid.status, 200);
  assert.equal(paid.data.withdrawal.status, 'paid');
  assert.equal((await ali.get('/api/me')).data.user.balance, 10000);
  assert.equal((await owner.post(`/api/admin/withdrawals/${wd2}/paid`, {})).status, 409);

  const mine = await ali.get('/api/withdrawals');
  assert.equal(mine.data.withdrawals.length, 2);
});

test('الدفع بالبطاقة (الوضع التجريبي): بطاقة الاختبار فقط ولا تُقبل بطاقات أخرى', async () => {
  let r = await sara.post('/api/wallet/card/checkout', { amount: '20', ...TERMS_V1 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.mode, 'demo');
  assert.equal(r.data.topup.status, 'pending');
  assert.equal(r.data.topup.gateway, 'demo');
  const topupId = r.data.topup.id;

  // بطاقة حقيقية الشكل لكنها ليست بطاقة الاختبار
  r = await sara.post('/api/wallet/card/demo/pay', {
    topup_id: topupId, card: { number: '4111 1111 1111 1111', expiry: '12/30', cvc: '123', name: 'SARA TEST' },
  });
  assert.equal(r.status, 422);
  assert.equal(r.data.error.code, 'TEST_CARD_ONLY');
  assert.equal((await sara.get('/api/me')).data.user.balance, 38000);

  // بطاقة الاختبار مع تاريخ منتهٍ
  r = await sara.post('/api/wallet/card/demo/pay', {
    topup_id: topupId, card: { number: '4242 4242 4242 4242', expiry: '01/20', cvc: '123', name: 'SARA TEST' },
  });
  assert.equal(r.status, 422);

  // بطاقة الاختبار الصحيحة
  r = await sara.post('/api/wallet/card/demo/pay', {
    topup_id: topupId, card: { number: '4242 4242 4242 4242', expiry: '12/30', cvc: '123', name: 'SARA TEST' },
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.ok, true);
  assert.equal(r.data.balance, 58000);
  assert.equal((await sara.get('/api/me')).data.user.balance, 58000);

  // إعادة الدفع لنفس الطلب مرفوضة
  r = await sara.post('/api/wallet/card/demo/pay', {
    topup_id: topupId, card: { number: '4242 4242 4242 4242', expiry: '12/30', cvc: '123', name: 'SARA TEST' },
  });
  assert.equal(r.status, 409);

  // مستخدم آخر لا يستطيع دفع طلب غيره
  const other = await ali.post('/api/wallet/card/checkout', { amount: '5', ...TERMS_V1 });
  const aliTopup = other.data.topup.id;
  r = await sara.post('/api/wallet/card/demo/pay', {
    topup_id: aliTopup, card: { number: '4242 4242 4242 4242', expiry: '12/30', cvc: '123', name: 'SARA TEST' },
  });
  assert.equal(r.status, 404);
  assert.equal((await ali.get('/api/me')).data.user.balance, 10000);

  // مبلغ بثلاث منازل غير مسموح للبطاقة
  r = await sara.post('/api/wallet/card/checkout', { amount: '20.055', ...TERMS_V1 });
  assert.equal(r.status, 422);

  // بدون شروط
  r = await sara.post('/api/wallet/card/checkout', { amount: '20' });
  assert.equal(r.status, 422);
  assert.equal(r.data.error.code, 'TERMS_REQUIRED');
});

test('الإدارة: ترقية مشرف، تعديل الرصيد، الإعدادات وتحديث نسخة الشروط', async () => {
  // المالك يرقي عليًا إلى مشرف
  let r = await owner.post(`/api/admin/users/${state.aliId}/role`, { role: 'admin' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.user.role, 'admin');
  assert.equal((await ali.get('/api/admin/overview')).status, 200);

  // المشرف لا يملك صلاحيات المالك
  assert.equal((await ali.put('/api/admin/settings', { announcement: 'x' })).status, 403);
  assert.equal((await ali.post(`/api/admin/users/${state.saraId}/role`, { role: 'admin' })).status, 403);
  assert.equal((await ali.post(`/api/admin/users/${state.aliId}/balance`, { amount: '5', note: 'تجربة' })).status, 403);
  assert.equal((await ali.post('/api/admin/users/1/role', { role: 'user' })).status, 403);
  assert.equal((await ali.put('/api/admin/settings', { announcement: 'x' }, { noClientHeader: true })).status, 403);

  // المالك يعدل رصيد علي
  r = await owner.post(`/api/admin/users/${state.aliId}/balance`, { amount: '5', note: 'مكافأة' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.balance, 15000);
  r = await owner.post(`/api/admin/users/${state.aliId}/balance`, { amount: '-100', note: 'خصم كبير' });
  assert.equal(r.status, 402);
  r = await owner.post(`/api/admin/users/${state.aliId}/balance`, { amount: '5' });
  assert.equal(r.status, 422);

  // تحقق من الإعدادات
  assert.equal((await owner.put('/api/admin/settings', { min_topup: '100', max_topup: '50' })).status, 422);
  assert.equal((await owner.put('/api/admin/settings', { evil_key: '1' })).status, 422);
  assert.equal((await owner.put('/api/admin/settings', { store_name: '' })).status, 422);
  assert.equal((await owner.put('/api/admin/settings', { madaar_number: 'abc' })).status, 422);

  // تحديث الشروط يرفع النسخة
  const newTerms = 'الشروط والأحكام المحدثة — نسخة تجريبية 2. ' + 'يلتزم المستخدم باستخدام المتجر بشكل قانوني ولا يحق له استرجاع الأكواد بعد ظهورها. '.repeat(3);
  r = await owner.put('/api/admin/settings', { terms_text: newTerms, store_name: 'PROGAMING PRO' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.termsChanged, true);
  assert.equal(r.data.terms_version, 2);
  const terms = await guest.get('/api/terms');
  assert.equal(terms.data.version, 2);
  assert.ok(terms.data.text.includes('نسخة تجريبية 2'));
  const store = await guest.get('/api/store');
  assert.equal(store.data.settings.store_name, 'PROGAMING PRO');

  // الشراء بنسخة الشروط القديمة مرفوض
  r = await sara.post('/api/orders', { product_id: state.codeProductId, qty: 1, ...TERMS_V1 });
  assert.equal(r.status, 409);
  assert.equal(r.data.error.code, 'TERMS_CHANGED');
  assert.equal(r.data.error.details.terms_version, 2);
  r = await sara.post('/api/topups', { amount: '10', method: 'madaar', reference: 'TRX-OLD-TERMS', sender_phone: '0912345678', ...TERMS_V1 });
  assert.equal(r.status, 409);

  // الشراء بنسخة الشروط الجديدة ناجح
  r = await sara.post('/api/orders', { product_id: state.codeProductId, qty: 1, terms_accepted: true, terms_version: 2 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.order.codes[0].code, 'AAA-222');
  assert.equal(r.data.order.terms_version, 2);
  assert.equal(r.data.balance, 46000);
  assert.equal((await sara.get('/api/admin/overview')).status, 403);
});

test('صلاحية المالك: المنح، السحب، وحماية آخر مالك', async () => {
  // المالك يمنح سارة صلاحية مالك
  let r = await owner.post(`/api/admin/users/${state.saraId}/role`, { role: 'owner' });
  assert.equal(r.status, 200);
  assert.equal(r.data.user.role, 'owner');
  assert.equal((await sara.get('/api/me')).data.user.role, 'owner');

  // سارة (مالك) تستطيع تعديل الإعدادات
  r = await sara.put('/api/admin/settings', { announcement: 'إعلان من المالك الجديد' });
  assert.equal(r.status, 200);

  // سارة تسحب صلاحية المالك من المالك الأصلي (يوجد مالك آخر)
  r = await sara.post(`/api/admin/users/${state.ownerId}/role`, { role: 'user' });
  assert.equal(r.status, 200);
  assert.equal(r.data.user.role, 'user');
  assert.equal((await owner.get('/api/admin/overview')).status, 403);

  // لا يمكن إزالة صلاحية آخر مالك
  r = await sara.post(`/api/admin/users/${state.saraId}/role`, { role: 'admin' });
  assert.equal(r.status, 409);
  assert.equal(r.data.error.code, 'LAST_OWNER');

  // سارة تعيد المالك الأصلي
  r = await sara.post(`/api/admin/users/${state.ownerId}/role`, { role: 'owner' });
  assert.equal(r.status, 200);
  r = await owner.post(`/api/admin/users/${state.saraId}/role`, { role: 'user' });
  assert.equal(r.status, 200);
  assert.equal((await sara.get('/api/admin/overview')).status, 403);
  assert.equal((await owner.post(`/api/admin/users/${state.ownerId}/role`, { role: 'admin' })).status, 409);

  // صلاحية غير صالحة
  assert.equal((await owner.post(`/api/admin/users/${state.saraId}/role`, { role: 'superuser' })).status, 422);

  // قائمة المستخدمين
  const users = await owner.get('/api/admin/users');
  assert.equal(users.status, 200);
  assert.equal(users.data.users[0].email, 'owner@progaming.ly');
  assert.equal(users.data.users[0].role, 'owner');

  // نظرة عامة
  const ov = await owner.get('/api/admin/overview');
  assert.equal(ov.status, 200);
  assert.ok(ov.data.stats.totalSales > 0);
  assert.ok(ov.data.recentOrders.length >= 1);
  assert.equal(ov.data.stats.pendingTopups, 1, 'طلب الدفع التجريبي المعلق لعلي');
});

test('تسجيل الخروج وأمان المسارات', async () => {
  const logout = await ali.post('/api/auth/logout', {});
  assert.equal(logout.status, 200);
  assert.equal((await ali.get('/api/me')).data.user, null);
  assert.equal((await ali.get('/api/admin/overview')).status, 401);

  // منع اجتياز المسارات
  const t1 = await fetch(srv.base + '/uploads/..%2fprogaming.db');
  assert.ok([400, 404].includes(t1.status));
  const t2 = await fetch(srv.base + '/..%2f..%2fetc/passwd');
  assert.ok([400, 404].includes(t2.status));

  // لا يمكن الوصول لملفات البيانات مباشرة
  const t3 = await fetch(srv.base + '/progaming.db');
  assert.equal(t3.status, 404);

  // جلسة مزيفة
  const fake = await fetch(srv.base + '/api/me', { headers: { Cookie: 'pg_session=invalid-token' } });
  assert.equal((await fake.json()).user, null);
});

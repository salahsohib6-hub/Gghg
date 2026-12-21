import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { startTestServer, makeClient, TERMS_V1 } from './helpers.js';
import { buildConfig } from '../src/app.js';

const TOKEN = 'sb_tk_test_token_123';
const SECRET = 'whsec_test_secret_456';
const PUBLIC_URL = 'https://shop.example.com';

/** بوابة DPay وهمية للاختبار: POST create + GET session */
async function startMockDpay(token) {
  const sessions = new Map();
  const requests = [];
  let seq = 0;
  let failNextCreate = false;
  let failGet = false;
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString('utf8');
    let json = null;
    try { json = raw ? JSON.parse(raw) : null; } catch { /* ignore */ }
    requests.push({ method: req.method, url: req.url, headers: req.headers, body: json });
    const send = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
    };
    if (req.method === 'POST' && req.url === '/api/v2/checkout-sessions') {
      if (failNextCreate) { failNextCreate = false; return send(500, { detail: 'فشل مؤقت في البوابة' }); }
      if (req.headers.authorization !== `Bearer ${token}`) return send(401, { message: 'Invalid token' });
      assert.equal(json.currency, 'LYD');
      assert.ok(/^\d+\.\d{2}$/.test(json.amount), 'amount must be 2dp string');
      const idem = req.headers['idempotency-key'];
      const existing = [...sessions.values()].find((s) => s._idem === idem);
      if (existing) return send(200, { data: existing });
      seq += 1;
      const id = `cs_test_${seq}`;
      const data = {
        id, url: `https://pay.example/checkout/${id}`, status: 'open',
        amount: json.amount, currency: json.currency, reference: json.reference,
        metadata: json.metadata, customer: json.customer, live: false, _idem: idem,
      };
      sessions.set(id, data);
      return send(200, { data });
    }
    const m = /^\/api\/v2\/checkout-sessions\/([^/]+)$/.exec(req.url);
    if (req.method === 'GET' && m) {
      if (req.headers.authorization !== `Bearer ${token}`) return send(401, { message: 'Invalid token' });
      if (failGet) return send(503, { message: 'temporarily down' });
      const s = sessions.get(decodeURIComponent(m[1]));
      if (!s) return send(404, { message: 'not found' });
      return send(200, { data: s });
    }
    return send(404, { message: 'not found' });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  return {
    baseUrl,
    sessions,
    requests,
    setFailNextCreate: (v) => { failNextCreate = v; },
    setFailGet: (v) => { failGet = v; },
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

function sign(raw, timestamp = Math.floor(Date.now() / 1000), secret = SECRET) {
  const signature = crypto.createHmac('sha256', secret).update(`${timestamp}.${raw}`).digest('hex');
  return {
    'content-type': 'application/json',
    'x-dpay-timestamp': String(timestamp),
    'x-dpay-signature': signature,
  };
}

let mock, srv, user, guest;
const state = {};

before(async () => {
  mock = await startMockDpay(TOKEN);
  srv = await startTestServer({
    cardMode: 'dpay',
    dpayToken: TOKEN,
    dpayWebhookSecret: SECRET,
    dpayBaseUrl: mock.baseUrl,
    publicUrl: PUBLIC_URL,
  });
  user = makeClient(srv.base);
  guest = makeClient(srv.base);
  const login = await user.post('/api/auth/demo', { email: 'owner@progaming.ly', name: 'المالك' });
  assert.equal(login.data.user.role, 'owner');
});

after(async () => {
  await srv.close();
  await mock.close();
});

async function balanceOf(client) {
  return (await client.get('/api/me')).data.user.balance;
}

test('إعداد البطاقة: DPay مفعّل والمتجر يعرض الوضع الصحيح', async () => {
  const cfg = await guest.get('/api/config');
  assert.equal(cfg.data.cardMode, 'dpay');
  const admin = await user.get('/api/admin/settings');
  assert.equal(admin.data.meta.cardMode, 'dpay');
  assert.equal(admin.data.meta.dpayMode, 'sandbox');
  assert.equal(admin.data.meta.publicUrlConfigured, true);
});

test('إنشاء جلسة دفع مستضافة: بيانات صحيحة ولا تُخزَّن بيانات بطاقة', async () => {
  const r = await user.post('/api/wallet/card/checkout', { amount: '20', ...TERMS_V1 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.mode, 'dpay');
  assert.equal(r.data.checkoutUrl, `https://pay.example/checkout/cs_test_1`);
  assert.equal(r.data.sessionId, 'cs_test_1');
  const topup = r.data.topup;
  assert.equal(topup.gateway, 'dpay');
  assert.equal(topup.status, 'pending');
  assert.equal(topup.reference, `TOPUP-${topup.id}`);
  assert.equal(topup.gateway_url, 'https://pay.example/checkout/cs_test_1');
  state.t1 = topup.id;

  const req = mock.requests.filter((q) => q.method === 'POST').at(-1);
  assert.equal(req.headers.authorization, `Bearer ${TOKEN}`);
  assert.equal(req.headers['idempotency-key'], `pg:topup:${topup.id}`);
  assert.equal(req.body.amount, '20.00');
  assert.equal(req.body.currency, 'LYD');
  assert.equal(req.body.reference, `TOPUP-${topup.id}`);
  assert.equal(req.body.return_url, `${PUBLIC_URL}/api/payments/dpay/return?topup=${topup.id}`);
  assert.equal(req.body.cancel_url, `${PUBLIC_URL}/#/wallet`);
  assert.equal(req.body.locale, 'ar');
  assert.equal(req.body.metadata.topup_id, String(topup.id));
  assert.equal(req.body.customer.email, 'owner@progaming.ly');
  // لا يوجد أي حقل بطاقة في الطلب المرسل للبوابة
  const flat = JSON.stringify(req.body).toLowerCase();
  for (const forbidden of ['card_number', 'cvv', 'cvc', 'pan']) assert.ok(!flat.includes(forbidden));

  // الرصيد لم يُضف بعد
  assert.equal(await balanceOf(user), 0);

  // طلب بدون شروط أو بمبلغ غير صالح
  assert.equal((await user.post('/api/wallet/card/checkout', { amount: '20' })).status, 422);
  assert.equal((await user.post('/api/wallet/card/checkout', { amount: '20.055', ...TERMS_V1 })).status, 422);
  assert.equal((await user.post('/api/wallet/card/checkout', { amount: '200000', ...TERMS_V1 })).status, 422);
});

test('صفحة العودة: تتحقق من DPay ولا تثق بمعاملات الرابط', async () => {
  // الجلسة ما تزال open
  let r = await guest.get(`/api/payments/dpay/return?topup=${state.t1}&checkout_session_id=cs_test_1&status=paid`);
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), `/#/wallet?topup=${state.t1}&result=pending`);
  assert.equal(await balanceOf(user), 0);

  // الجلسة أصبحت paid لدى البوابة — حتى لو أرسل المتصفح status=failed نعيد القراءة من البوابة
  mock.sessions.get('cs_test_1').status = 'paid';
  mock.sessions.get('cs_test_1').payment = { pay_method: 'moamalat', tx_id: 'TX-9001' };
  r = await guest.get(`/api/payments/dpay/return?topup=${state.t1}&checkout_session_id=cs_test_1&status=failed`);
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), `/#/wallet?topup=${state.t1}&result=paid`);
  assert.equal(await balanceOf(user), 20000);

  // إعادة تحميل صفحة العودة لا تضيف الرصيد مرة أخرى
  r = await guest.get(`/api/payments/dpay/return?topup=${state.t1}&checkout_session_id=cs_test_1&status=paid`);
  assert.equal(r.headers.get('location'), `/#/wallet?topup=${state.t1}&result=paid`);
  assert.equal(await balanceOf(user), 20000);

  // معرّف غير صالح
  r = await guest.get('/api/payments/dpay/return?topup=999999');
  assert.equal(r.headers.get('location'), '/#/wallet?result=failed');

  const txs = await user.get('/api/wallet/transactions');
  assert.equal(txs.data.transactions.filter((t) => t.type === 'topup').length, 1);
  assert.equal(txs.data.transactions[0].reference, `TOPUP-${state.t1}`);
  assert.equal(txs.data.transactions[0].amount, 20000);
});

test('webhook: رفض التوقيع الخاطئ والطابع القديم وidempotency', async () => {
  const r = await user.post('/api/wallet/card/checkout', { amount: '15.50', ...TERMS_V1 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  state.t2 = r.data.topup.id;
  state.s2 = r.data.sessionId;
  const s2 = mock.sessions.get(state.s2);

  const before = await balanceOf(user);

  // توقيع خاطئ
  let raw = JSON.stringify({ event: 'checkout.completed', live: false, checkout_session_id: state.s2 });
  let wh = await guest.post('/api/payments/dpay/webhook', raw, { raw: true, headers: sign(raw, undefined, 'wrong-secret') });
  assert.equal(wh.status, 400);
  assert.equal(wh.data.error.code, 'INVALID_SIGNATURE');

  // طابع زمني قديم
  wh = await guest.post('/api/payments/dpay/webhook', raw, { raw: true, headers: sign(raw, Math.floor(Date.now() / 1000) - 1000) });
  assert.equal(wh.status, 400);
  assert.equal(wh.data.error.code, 'STALE_WEBHOOK');

  // توقيع صحيح لكن حالة الجلسة open → يبقى معلقًا
  wh = await guest.post('/api/payments/dpay/webhook', raw, { raw: true, headers: sign(raw) });
  assert.equal(wh.status, 200);
  assert.equal(await balanceOf(user), before);

  // بيئة مختلفة (live=true بينما العميل sandbox) → يُتجاهل
  raw = JSON.stringify({ event: 'checkout.completed', live: true, checkout_session_id: state.s2 });
  wh = await guest.post('/api/payments/dpay/webhook', raw, { raw: true, headers: sign(raw) });
  assert.equal(wh.status, 200);
  assert.equal(wh.data.ignored, 'environment');
  assert.equal(await balanceOf(user), before);

  // جلسة paid + webhook صحيح → إضافة الرصيد مرة واحدة
  s2.status = 'paid';
  s2.payment = { pay_method: 'sadad', tx_id: 'TX-777' };
  raw = JSON.stringify({ event: 'checkout.completed', live: false, checkout_session_id: state.s2, amount: '15.50', currency: 'LYD', reference: `TOPUP-${state.t2}` });
  wh = await guest.post('/api/payments/dpay/webhook', raw, { raw: true, headers: sign(raw) });
  assert.equal(wh.status, 200);
  assert.equal(await balanceOf(user), before + 15500);

  // تكرار نفس الإشعار → لا يضاعف الرصيد
  wh = await guest.post('/api/payments/dpay/webhook', raw, { raw: true, headers: sign(raw) });
  assert.equal(wh.status, 200);
  assert.equal(await balanceOf(user), before + 15500);

  // صفحة العودة مرة أخرى → أيضًا لا تضاعف
  await guest.get(`/api/payments/dpay/return?topup=${state.t2}`);
  assert.equal(await balanceOf(user), before + 15500);

  const detail = await user.get(`/api/admin/topups/${state.t2}`);
  assert.equal(detail.data.topup.status, 'approved');
  assert.equal(detail.data.topup.gateway_payment_id, 'TX-777');
  assert.match(detail.data.topup.admin_note, /سداد/);

  // لا يمكن اعتماد طلب DPay يدويًا
  const manual = await user.post(`/api/admin/topups/${state.t2}/approve`, {});
  assert.equal(manual.status, 409);
  assert.equal(manual.data.error.code, 'GATEWAY_MANAGED');

  // جلسة مجهولة → يُتجاهل
  raw = JSON.stringify({ event: 'checkout.completed', live: false, checkout_session_id: 'cs_unknown' });
  wh = await guest.post('/api/payments/dpay/webhook', raw, { raw: true, headers: sign(raw) });
  assert.equal(wh.status, 200);
  assert.equal(wh.data.ignored, 'unknown_session');
});

test('عدم تطابق المبلغ: لا يُضاف الرصيد وتُسجَّل ملاحظة للمراجعة', async () => {
  const before = await balanceOf(user);
  const r = await user.post('/api/wallet/card/checkout', { amount: '30', ...TERMS_V1 });
  assert.equal(r.status, 200);
  const topupId = r.data.topup.id;
  const s = mock.sessions.get(r.data.sessionId);
  s.status = 'paid';
  s.amount = '10.00'; // مبلغ أقل مما طُلب
  s.payment = { pay_method: 'mpgs', tx_id: 'TX-LOW' };

  const raw = JSON.stringify({ event: 'checkout.completed', live: false, checkout_session_id: s.id });
  const wh = await guest.post('/api/payments/dpay/webhook', raw, { raw: true, headers: sign(raw) });
  assert.equal(wh.status, 200);
  assert.equal(await balanceOf(user), before, 'يجب ألا يُضاف أي رصيد عند اختلاف المبلغ');

  const detail = await user.get(`/api/admin/topups/${topupId}`);
  assert.equal(detail.data.topup.status, 'pending');
  assert.match(detail.data.topup.admin_note, /يطابق/);

  // تصحيح المبلغ لدى البوابة ثم المطابقة اليدوية/الدورية
  s.amount = '30.00';
  const rec = await srv.app.reconcile();
  assert.ok(rec.checked >= 1);
  assert.equal(await balanceOf(user), before + 30000);
  assert.equal((await user.get(`/api/admin/topups/${topupId}`)).data.topup.status, 'approved');
});

test('webhook عند تعذّر الاتصال بالبوابة: يُعتمد على جسم الإشعار الموقّع', async () => {
  const before = await balanceOf(user);
  const r = await user.post('/api/wallet/card/checkout', { amount: '12', ...TERMS_V1 });
  assert.equal(r.status, 200);
  const topupId = r.data.topup.id;
  const s = mock.sessions.get(r.data.sessionId);
  mock.setFailGet(true);
  const raw = JSON.stringify({
    event: 'checkout.completed', live: false, checkout_session_id: s.id,
    amount: '12.00', currency: 'LYD', reference: `TOPUP-${topupId}`, status: 'paid',
    payment: { pay_method: 'edfali', tx_id: 'TX-OFFLINE' },
  });
  const wh = await guest.post('/api/payments/dpay/webhook', raw, { raw: true, headers: sign(raw) });
  mock.setFailGet(false);
  assert.equal(wh.status, 200);
  assert.equal(await balanceOf(user), before + 12000);
  assert.equal((await user.get(`/api/admin/topups/${topupId}`)).data.topup.gateway_payment_id, 'TX-OFFLINE');
});

test('انتهاء الجلسة وإلغاؤها: لا يُضاف رصيد', async () => {
  const r = await user.post('/api/wallet/card/checkout', { amount: '9', ...TERMS_V1 });
  const topupId = r.data.topup.id;
  const s = mock.sessions.get(r.data.sessionId);
  s.status = 'expired';
  const raw = JSON.stringify({ event: 'checkout.expired', live: false, checkout_session_id: s.id });
  const wh = await guest.post('/api/payments/dpay/webhook', raw, { raw: true, headers: sign(raw) });
  assert.equal(wh.status, 200);
  const row = srv.app.db.prepare('SELECT status FROM topups WHERE id = ?').get(topupId);
  assert.equal(row.status, 'expired');
  const ret = await guest.get(`/api/payments/dpay/return?topup=${topupId}`);
  assert.equal(ret.headers.get('location'), `/#/wallet?topup=${topupId}&result=expired`);
});

test('المطابقة الدورية تعتمد الطلبات المدفوعة المعلّقة', async () => {
  const before = await balanceOf(user);
  const r = await user.post('/api/wallet/card/checkout', { amount: '25', ...TERMS_V1 });
  const topupId = r.data.topup.id;
  const s = mock.sessions.get(r.data.sessionId);
  s.status = 'paid';
  s.payment = { pay_method: 'mobicash', tx_id: 'TX-RECON' };

  const result = await srv.app.reconcile();
  assert.ok(result.checked >= 1);
  assert.equal(await balanceOf(user), before + 25000);
  const row = srv.app.db.prepare('SELECT status FROM topups WHERE id = ?').get(topupId);
  assert.equal(row.status, 'approved');

  // تشغيل ثانٍ لا يضاعف
  await srv.app.reconcile();
  assert.equal(await balanceOf(user), before + 25000);
});

test('فشل إنشاء الجلسة لدى البوابة: رسالة واضحة ولا يبقى طلب معلّق بلا جلسة', async () => {
  const countBefore = srv.app.db.prepare("SELECT COUNT(*) AS c FROM topups WHERE gateway = 'dpay'").get().c;
  mock.setFailNextCreate(true);
  const r = await user.post('/api/wallet/card/checkout', { amount: '11', ...TERMS_V1 });
  assert.equal(r.status, 502);
  assert.equal(r.data.error.code, 'DPAY_ERROR');
  const countAfter = srv.app.db.prepare("SELECT COUNT(*) AS c FROM topups WHERE gateway = 'dpay'").get().c;
  assert.equal(countAfter, countBefore, 'يجب حذف الطلب المعلّق الذي فشل إنشاء جلسته');
});

test('إعداد الوضع الافتراضي للبطاقات حسب البيئة', () => {
  assert.equal(buildConfig({ NODE_ENV: 'development' }, { dataDir: '/tmp/x' }).cardMode, 'demo');
  assert.equal(buildConfig({ NODE_ENV: 'production' }, { dataDir: '/tmp/x' }).cardMode, 'disabled');
  assert.equal(buildConfig({ DPAY_TOKEN: 'sb_tk_abc' }, { dataDir: '/tmp/x' }).cardMode, 'dpay');
  assert.equal(buildConfig({ DPAY_TOKEN: 'live_abc', NODE_ENV: 'production' }, { dataDir: '/tmp/x' }).cardMode, 'dpay');
  // الوضع التجريبي لا يعمل في الإنتاج حتى لو طُلب صراحة
  assert.equal(buildConfig({ CARD_MODE: 'demo', NODE_ENV: 'production' }, { dataDir: '/tmp/x' }).cardMode, 'disabled');
  // demo login يُغلق تلقائيًا عند تهيئة قوقل ويُفتح عند غيابها
  assert.equal(buildConfig({}, { dataDir: '/tmp/x' }).allowDemoLogin, true);
  assert.equal(buildConfig({ GOOGLE_CLIENT_ID: 'abc.apps.googleusercontent.com' }, { dataDir: '/tmp/x' }).allowDemoLogin, false);
  assert.equal(buildConfig({ GOOGLE_CLIENT_ID: 'abc', ALLOW_DEMO_LOGIN: 'true' }, { dataDir: '/tmp/x' }).allowDemoLogin, true);
});

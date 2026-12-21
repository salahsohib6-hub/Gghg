import { HttpError, parseAmount, field, toInt, to2dpString, nowIso, randomToken, normalizeDigits } from '../util.js';
import { getWalletSettings, assertTermsAccepted, getSetting } from '../settings.js';
import { applyWallet, tx } from '../db.js';
import { requireUser, topupView, withdrawalView, normalizePhone } from './helpers.js';

const RECEIPT_RE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const PHONE_RE = /^\+?[0-9]{9,15}$/;
const ACCOUNT_RE = /^[0-9+\-]{6,20}$/;

function publicWalletInfo(db) {
  const w = getWalletSettings(db);
  const { terms_text, ...rest } = w;
  return rest;
}

function assertReceipt(receipt) {
  if (receipt === undefined || receipt === null || receipt === '') return '';
  const s = String(receipt);
  if (s.length > 1_500_000) throw new HttpError(413, 'RECEIPT_TOO_LARGE', 'صورة الإيصال كبيرة جدًا (الحد الأقصى حوالي 1 ميغابايت)');
  if (!RECEIPT_RE.test(s)) throw new HttpError(422, 'VALIDATION', 'صورة الإيصال يجب أن تكون صورة PNG أو JPG أو WEBP أو GIF');
  return s;
}

/** يعيد طلب الشحن إذا كان البوابة ما تزال بانتظار الدفع (في وضع DPay) */
function maybeRefreshDpayTopup(ctx, topup) {
  // لا نستدعي البوابة أثناء الطلب لتجنب البطء؛ التحديث يتم عبر صفحة العودة أو الـ webhook أو المطابقة الدورية.
  return topup;
}

export function registerWalletRoutes(router, ctx) {
  const { db, config } = ctx;

  router.add('GET', '/api/wallet', (c) => {
    const user = requireUser(c);
    const fresh = db.prepare('SELECT balance FROM users WHERE id = ?').get(user.id);
    return {
      balance: fresh.balance,
      wallet: publicWalletInfo(db),
      cardMode: ctx.cardMode,
    };
  });

  router.add('GET', '/api/wallet/transactions', (c) => {
    const user = requireUser(c);
    const rows = db.prepare(
      'SELECT id, amount, balance_after, type, reference, note, created_at FROM wallet_transactions WHERE user_id = ? ORDER BY id DESC LIMIT 100'
    ).all(user.id);
    return { transactions: rows };
  });

  /* ------------------------- شحن المحفظة عبر الحوالة ------------------------- */

  router.add('POST', '/api/topups', (c) => {
    const user = requireUser(c);
    ctx.rateLimit(`topup:${user.id}`, 20, 10 * 60 * 1000);
    const body = c.body || {};
    const method = String(body.method || '');
    if (!['madaar', 'libyana'].includes(method)) {
      throw new HttpError(422, 'VALIDATION', 'طريقة الشحن غير صحيحة');
    }
    const w = getWalletSettings(db);
    const termsVersion = assertTermsAccepted(db, body);
    const receiveNumber = method === 'madaar' ? w.madaar_number : w.libyana_number;
    if (!receiveNumber) {
      throw new HttpError(409, 'METHOD_NOT_CONFIGURED', 'لم يتم ضبط رقم الاستلام لهذه الطريقة بعد، تواصل مع الإدارة');
    }
    const amount = parseAmount(body.amount, {
      min: w.min_topup, max: w.max_topup, name: 'مبلغ الشحن',
    });
    const reference = field(body.reference, 'رقم العملية (المرجع)', { required: true, min: 3, max: 60 });
    const senderPhone = normalizePhone(normalizeDigits(body.sender_phone));
    if (!PHONE_RE.test(senderPhone)) {
      throw new HttpError(422, 'VALIDATION', 'رقم هاتف المحوّل منه غير صحيح (مثال: 0912345678)');
    }
    const note = field(body.note, 'الملاحظات', { max: 300 });
    const receipt = assertReceipt(body.receipt);

    const duplicate = db.prepare(
      "SELECT id FROM topups WHERE method = ? AND lower(reference) = lower(?) AND status IN ('pending','approved')"
    ).get(method, reference);
    if (duplicate) {
      throw new HttpError(409, 'DUPLICATE_REFERENCE', 'رقم العملية هذا مستخدم مسبقًا في طلب آخر');
    }
    const pendingCount = db.prepare("SELECT COUNT(*) AS c FROM topups WHERE user_id = ? AND status = 'pending'").get(user.id).c;
    if (pendingCount >= 10) {
      throw new HttpError(409, 'TOO_MANY_PENDING', 'لديك طلبات شحن معلقة كثيرة، انتظر مراجعتها أولًا');
    }

    const res = db.prepare(`
      INSERT INTO topups (user_id, amount, method, reference, sender_phone, note, receipt, status, terms_version, terms_accepted_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
    `).run(user.id, amount, method, reference, senderPhone, note, receipt, termsVersion, nowIso());
    const row = db.prepare('SELECT * FROM topups WHERE id = ?').get(Number(res.lastInsertRowid));
    return { topup: topupView(row) };
  });

  router.add('GET', '/api/topups', (c) => {
    const user = requireUser(c);
    const rows = db.prepare(
      'SELECT * FROM topups WHERE user_id = ? ORDER BY id DESC LIMIT 100'
    ).all(user.id).map((row) => topupView(maybeRefreshDpayTopup(ctx, row)));
    return { topups: rows };
  });

  /* ------------------------- شحن المحفظة بالبطاقة أونلاين ------------------------- */

  router.add('POST', '/api/wallet/card/checkout', async (c) => {
    const user = requireUser(c);
    ctx.rateLimit(`card:${user.id}`, 20, 10 * 60 * 1000);
    const body = c.body || {};
    if (ctx.cardMode === 'disabled') {
      throw new HttpError(409, 'CARD_DISABLED', 'الدفع بالبطاقة غير مفعّل حاليًا، استخدم الحوالة أو تواصل مع الإدارة');
    }
    const w = getWalletSettings(db);
    const termsVersion = assertTermsAccepted(db, body);
    const amount = parseAmount(body.amount, { min: w.min_topup, max: w.max_topup, name: 'مبلغ الشحن' });
    const amount2dp = to2dpString(amount); // البوابة تقبل منزلتين عشريتين كحد أقصى

    if (ctx.cardMode === 'demo') {
      const res = db.prepare(`
        INSERT INTO topups (user_id, amount, method, reference, status, gateway, terms_version, terms_accepted_at)
        VALUES (?, ?, 'card', '', 'pending', 'demo', ?, ?)
      `).run(user.id, amount, termsVersion, nowIso());
      const id = Number(res.lastInsertRowid);
      db.prepare('UPDATE topups SET reference = ? WHERE id = ?').run(`CARD-${id}`, id);
      const row = db.prepare('SELECT * FROM topups WHERE id = ?').get(id);
      return { mode: 'demo', topup: topupView(row), amount, checkoutUrl: '' };
    }

    // وضع DPay: إنشاء جلسة دفع مستضافة
    const publicUrl = String(config.publicUrl || '').replace(/\/+$/, '');
    if (!/^https:\/\//i.test(publicUrl)) {
      throw new HttpError(409, 'PUBLIC_URL_REQUIRED', 'بوابة الدفع بالبطاقة تحتاج رابطًا عامًا آمنًا (PUBLIC_URL بصيغة https) في إعدادات الخادم');
    }
    const res = db.prepare(`
      INSERT INTO topups (user_id, amount, method, reference, status, gateway, terms_version, terms_accepted_at)
      VALUES (?, ?, 'card', '', 'pending', 'dpay', ?, ?)
    `).run(user.id, amount, termsVersion, nowIso());
    const id = Number(res.lastInsertRowid);
    const reference = `TOPUP-${id}`;
    db.prepare('UPDATE topups SET reference = ? WHERE id = ?').run(reference, id);

    let session;
    try {
      session = await ctx.dpay.createCheckout({
        amount2dp,
        description: `شحن محفظة PROGAMING - ${reference}`,
        reference,
        returnUrl: `${publicUrl}/api/payments/dpay/return?topup=${id}`,
        cancelUrl: `${publicUrl}/#/wallet`,
        customer: { name: user.name, email: user.email, phone: user.phone },
        metadata: { topup_id: String(id), user_id: String(user.id) },
        idempotencyKey: `pg:topup:${id}`,
      });
    } catch (err) {
      // فشل إنشاء الجلسة: احذف الطلب المعلّق حتى لا يبقى بلا جلسة
      db.prepare("DELETE FROM topups WHERE id = ? AND status = 'pending' AND gateway_session_id = ''").run(id);
      throw err;
    }
    db.prepare('UPDATE topups SET gateway_session_id = ?, gateway_url = ? WHERE id = ?').run(session.id, session.url, id);
    return { mode: 'dpay', topup: topupView(db.prepare('SELECT * FROM topups WHERE id = ?').get(id)), checkoutUrl: session.url, sessionId: session.id };
  });

  // وضع تجريبي فقط: يحاكي الدفع ببطاقة اختبارية. لا تُقبل إلا البطاقة 4242 4242 4242 4242 ولا تُخزَّن أي بيانات بطاقة.
  router.add('POST', '/api/wallet/card/demo/pay', (c) => {
    const user = requireUser(c);
    ctx.rateLimit(`cardpay:${user.id}`, 30, 10 * 60 * 1000);
    if (ctx.cardMode !== 'demo') {
      throw new HttpError(409, 'DEMO_DISABLED', 'الوضع التجريبي للبطاقات غير مفعّل');
    }
    const body = c.body || {};
    const topupId = toInt(body.topup_id, { min: 1, label: 'طلب الشحن' });
    const card = body.card && typeof body.card === 'object' ? body.card : {};
    const number = normalizeDigits(card.number).replace(/[\s-]/g, '');
    const expiry = normalizeDigits(card.expiry).trim();
    const cvc = normalizeDigits(card.cvc).trim();
    const holder = String(card.name || '').trim();

    if (number !== '4242424242424242') {
      throw new HttpError(422, 'TEST_CARD_ONLY',
        'الوضع التجريبي: يُقبل فقط رقم البطاقة الاختبارية 4242 4242 4242 4242. لاستقبال بطاقات حقيقية فعّل بوابة دفع مرخصة (DPay).');
    }
    const m = /^(0[1-9]|1[0-2])\s*\/\s*(\d{2})$/.exec(expiry);
    if (!m) throw new HttpError(422, 'VALIDATION', 'تاريخ الانتهاء غير صحيح (الصيغة MM/YY)');
    const expMonth = Number(m[1]);
    const expYear = 2000 + Number(m[2]);
    const now = new Date();
    const endOfExpiryMonth = new Date(expYear, expMonth, 1, 0, 0, 0);
    if (endOfExpiryMonth.getTime() <= now.getTime()) {
      throw new HttpError(422, 'VALIDATION', 'البطاقة منتهية الصلاحية');
    }
    if (!/^\d{3,4}$/.test(cvc)) throw new HttpError(422, 'VALIDATION', 'رمز الأمان (CVV) غير صحيح');
    if (holder.length < 2 || holder.length > 60) throw new HttpError(422, 'VALIDATION', 'الاسم على البطاقة مطلوب');

    const result = tx(db, () => {
      const topup = db.prepare('SELECT * FROM topups WHERE id = ? AND user_id = ?').get(topupId, user.id);
      if (!topup) throw new HttpError(404, 'TOPUP_NOT_FOUND', 'طلب الشحن غير موجود');
      if (topup.gateway !== 'demo' || topup.status !== 'pending') {
        throw new HttpError(409, 'TOPUP_NOT_PAYABLE', 'طلب الشحن هذا غير متاح للدفع (قد يكون مدفوعًا أو منتهيًا)');
      }
      const balance = applyWallet(db, user.id, topup.amount, 'topup', `TOPUP-${topup.id}`, 'شحن محفظة بالبطاقة (وضع تجريبي)');
      db.prepare(
        "UPDATE topups SET status = 'approved', gateway_payment_id = ?, admin_note = ?, reviewed_at = ? WHERE id = ?"
      ).run(`demo_${randomToken(6)}`, 'دفع تجريبي بالبطاقة (بطاقة اختبارية)', nowIso(), topup.id);
      return { balance, topupId: topup.id, amount: topup.amount };
    });
    return { ok: true, demo: true, ...result };
  });

  /* ------------------------- سحب الرصيد ------------------------- */

  router.add('POST', '/api/withdrawals', (c) => {
    const user = requireUser(c);
    ctx.rateLimit(`withdraw:${user.id}`, 15, 10 * 60 * 1000);
    const body = c.body || {};
    const method = String(body.method || '');
    if (!['madaar', 'libyana'].includes(method)) {
      throw new HttpError(422, 'VALIDATION', 'طريقة السحب غير صحيحة');
    }
    const w = getWalletSettings(db);
    const termsVersion = assertTermsAccepted(db, body);
    const amount = parseAmount(body.amount, { min: w.min_withdraw, max: w.max_topup, name: 'مبلغ السحب' });
    const accountNumber = normalizeDigits(field(body.account_number, 'رقم الحساب', { required: true, max: 20 }));
    if (!ACCOUNT_RE.test(accountNumber)) {
      throw new HttpError(422, 'VALIDATION', 'رقم الحساب غير صحيح (مثال: 0912345678)');
    }
    const accountName = field(body.account_name, 'الاسم على الحساب', { required: true, min: 2, max: 60 });
    const note = field(body.note, 'الملاحظات', { max: 200 });

    const result = tx(db, () => {
      const fresh = db.prepare('SELECT balance FROM users WHERE id = ?').get(user.id);
      if (fresh.balance < amount) {
        throw new HttpError(402, 'INSUFFICIENT_BALANCE', 'رصيد محفظتك غير كافٍ لطلب السحب', {
          required: amount, balance: fresh.balance,
        });
      }
      const ins = db.prepare(`
        INSERT INTO withdrawals (user_id, amount, method, account_number, account_name, admin_note, status)
        VALUES (?, ?, ?, ?, ?, ?, 'pending')
      `).run(user.id, amount, method, accountNumber, accountName, note);
      const id = Number(ins.lastInsertRowid);
      const balance = applyWallet(
        db, user.id, -amount, 'withdraw', `WD-${id}`,
        `طلب سحب إلى ${method === 'madaar' ? 'المدار' : 'ليبيانا'} - ${accountNumber}`
      );
      return { withdrawal: db.prepare('SELECT * FROM withdrawals WHERE id = ?').get(id), balance, termsVersion };
    });
    return { withdrawal: withdrawalView(result.withdrawal), balance: result.balance };
  });

  router.add('GET', '/api/withdrawals', (c) => {
    const user = requireUser(c);
    const rows = db.prepare('SELECT * FROM withdrawals WHERE user_id = ? ORDER BY id DESC LIMIT 100').all(user.id);
    return { withdrawals: rows.map(withdrawalView) };
  });
}

export { getSetting };

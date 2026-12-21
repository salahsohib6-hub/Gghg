import { HttpError, to2dpString, nowIso, hoursAgoIso } from '../util.js';
import { applyWallet, tx } from '../db.js';
import { money2 } from '../dpay.js';
import { sendJson, sendRedirect, errorResponse } from '../http.js';

const PAY_METHOD_LABEL = {
  moamalat: 'بطاقة مصرفية محلية (معاملات)',
  sadad: 'سداد',
  edfali: 'إدفعلي',
  mobicash: 'موبي كاش',
  masrefypay: 'مصرفي باي',
  yousrpay: 'يسر باي',
  saharapay: 'صحارى باي',
  mpgs: 'ماستركارد',
};

/**
 * تطبيق نتيجة جلسة DPay على طلب شحن المحفظة — دالة واحدة متكررة الأثر (idempotent)
 * تُستدعى من: صفحة العودة، الـ webhook، والمطابقة الدورية.
 */
export function applyDpayCheckout(ctx, topupId, checkout) {
  const { db } = ctx;
  if (!ctx.dpay) return { result: 'unavailable', topupId };
  const topup = db.prepare('SELECT * FROM topups WHERE id = ?').get(topupId);
  if (!topup || topup.gateway !== 'dpay') return { result: 'missing', topupId };

  const expectedRef = `TOPUP-${topupId}`;
  const sessionId = checkout.id || checkout.checkout_session_id || '';
  const sessionOk = String(sessionId) === String(topup.gateway_session_id) && Boolean(topup.gateway_session_id);
  const amountOk = money2(checkout.amount) !== null && money2(checkout.amount) === to2dpString(topup.amount);
  const currencyOk = String(checkout.currency || '') === 'LYD';
  const refOk = String(checkout.reference ?? '') === expectedRef;
  const liveOk = typeof checkout.live === 'boolean' ? checkout.live === ctx.dpay.live : true;

  if (!sessionOk || !liveOk) {
    console.error('[dpay] session mismatch', { topupId, sessionOk, liveOk });
    db.prepare("UPDATE topups SET admin_note = ? WHERE id = ? AND status = 'pending'")
      .run('DPay: بيانات الجلسة لا تطابق الطلب — يتطلب مراجعة يدوية', topupId);
    return { result: 'mismatch', topupId };
  }

  const status = String(checkout.status || 'open');
  // انتهاء/إلغاء الجلسة لا يغيّر الرصيد، لذا لا نطلب تطابق المبلغ هنا
  if (status === 'expired' || status === 'cancelled') {
    db.prepare("UPDATE topups SET status = ? WHERE id = ? AND status = 'pending'").run(status, topupId);
    return { result: status, topupId };
  }

  if (status === 'paid') {
    // قبل إضافة أي رصيد: يجب أن تطابق الجلسة المبلغ والعملة والمرجع
    if (!amountOk || !currencyOk || !refOk) {
      console.error('[dpay] paid checkout mismatch', { topupId, amountOk, currencyOk, refOk });
      db.prepare("UPDATE topups SET admin_note = ? WHERE id = ? AND status = 'pending'")
        .run('DPay: المبلغ أو المرجع لا يطابق الطلب — يتطلب مراجعة يدوية', topupId);
      return { result: 'mismatch', topupId };
    }
    const out = tx(db, () => {
      const fresh = db.prepare('SELECT * FROM topups WHERE id = ?').get(topupId);
      const already = db.prepare("SELECT id FROM wallet_transactions WHERE type = 'topup' AND reference = ?").get(expectedRef);
      const payment = checkout.payment || {};
      const methodLabel = PAY_METHOD_LABEL[payment.pay_method] || payment.pay_method || 'بطاقة';
      const paymentRef = String(payment.tx_id || payment.session_id || checkout.payment_id || '');
      if (already) {
        if (fresh.status !== 'approved') {
          db.prepare("UPDATE topups SET status = 'approved', gateway_payment_id = ?, reviewed_at = ? WHERE id = ?")
            .run(paymentRef, nowIso(), topupId);
        }
        return { result: 'already', topupId };
      }
      const balance = applyWallet(
        db, fresh.user_id, fresh.amount, 'topup', expectedRef,
        `شحن محفظة عبر DPay (${methodLabel})`
      );
      db.prepare(`
        UPDATE topups SET status = 'approved', gateway_payment_id = ?, admin_note = ?, reviewed_at = ?, reviewed_by = NULL
        WHERE id = ?
      `).run(paymentRef, `تم الدفع عبر DPay (${methodLabel})`, nowIso(), topupId);
      return { result: 'paid', topupId, balance };
    });
    return out;
  }

  return { result: 'pending', topupId };
}

export function registerPaymentRoutes(router, ctx) {
  // عودة العميل من صفحة DPay المستضافة — نقرأ الحالة الحقيقية من DPay ثم نعيد التوجيه إلى المحفظة
  router.add('GET', '/api/payments/dpay/return', async (c) => {
    const walletUrl = '/#/wallet';
    if (!ctx.dpay) return sendRedirect(c.res, `${walletUrl}?result=unavailable`, 303);
    const rawId = Number(c.query.get('topup'));
    if (!Number.isInteger(rawId) || rawId < 1) return sendRedirect(c.res, `${walletUrl}?result=failed`, 303);
    const topup = ctx.db.prepare('SELECT * FROM topups WHERE id = ?').get(rawId);
    if (!topup || topup.gateway !== 'dpay' || !topup.gateway_session_id) {
      return sendRedirect(c.res, `${walletUrl}?result=failed`, 303);
    }
    try {
      // نتجاهل قيم الاستعلام (checkout_session_id/status) لأنها مجرد تلميح من المتصفح
      const checkout = await ctx.dpay.getCheckout(topup.gateway_session_id);
      const applied = applyDpayCheckout(ctx, topup.id, checkout);
      const result = ['paid', 'already'].includes(applied.result) ? 'paid' : applied.result;
      return sendRedirect(c.res, `${walletUrl}?topup=${topup.id}&result=${encodeURIComponent(result)}`, 303);
    } catch (err) {
      console.error('[dpay-return]', err?.message || err);
      return sendRedirect(c.res, `${walletUrl}?topup=${topup.id}&result=pending`, 303);
    }
  });

  // webhook من DPay — التحقق من التوقيع على البايتات الخام
  router.add('POST', '/api/payments/dpay/webhook', async (c) => {
    if (!ctx.dpay) return sendJson(c.res, 404, { error: { code: 'NOT_CONFIGURED', message: 'DPay غير مهيأ' } });
    let event;
    try {
      event = ctx.dpay.verifyWebhook(c.rawBody.toString('utf8'), c.req.headers);
    } catch (err) {
      return errorResponse(c.res, err);
    }
    // تجاهل أحداث البيئة الأخرى (اختبار/مباشر)
    if (typeof event.live === 'boolean' && event.live !== ctx.dpay.live) {
      return sendJson(c.res, 200, { ok: true, ignored: 'environment' });
    }
    const sessionId = event.checkout_session_id || event?.data?.checkout_session_id || '';
    const type = String(event.event || '');
    if (!sessionId) return sendJson(c.res, 200, { ok: true, ignored: 'no_session' });

    const topup = ctx.db.prepare('SELECT * FROM topups WHERE gateway = ? AND gateway_session_id = ?').get('dpay', String(sessionId));
    if (!topup) return sendJson(c.res, 200, { ok: true, ignored: 'unknown_session' });

    try {
      if (type === 'checkout.completed' || type === 'payment.paid') {
        // مصدر الحقيقة هو القراءة من DPay؛ وإن تعذّر الاتصال نعتمد على جسم الإشعار الموقّع
        let checkout = null;
        try { checkout = await ctx.dpay.getCheckout(topup.gateway_session_id); } catch (err) {
          console.error('[dpay-webhook] fetch failed, using event body:', err?.message || err);
        }
        if (checkout) applyDpayCheckout(ctx, topup.id, checkout);
        else applyDpayCheckout(ctx, topup.id, { ...event, id: sessionId });
      } else if (type === 'checkout.expired' || type === 'checkout.cancelled') {
        let checkout = null;
        try { checkout = await ctx.dpay.getCheckout(topup.gateway_session_id); } catch (err) {
          console.error('[dpay-webhook] fetch failed, using event body:', err?.message || err);
        }
        if (checkout) applyDpayCheckout(ctx, topup.id, checkout);
        else applyDpayCheckout(ctx, topup.id, {
          ...event, id: sessionId,
          status: type === 'checkout.expired' ? 'expired' : 'cancelled',
        });
      }
    } catch (err) {
      console.error('[dpay-webhook] apply failed:', err?.message || err);
    }
    return sendJson(c.res, 200, { ok: true });
  }, { raw: true });
}

/** مهمة المطابقة الدورية: تفحص الطلبات المعلّقة لدى DPay وتطبّق نفس الانتقال */
export async function reconcileDpay(ctx) {
  if (!ctx.dpay) return { checked: 0 };
  const rows = ctx.db.prepare(`
    SELECT id, gateway_session_id FROM topups
    WHERE gateway = 'dpay' AND status = 'pending' AND gateway_session_id != '' AND created_at >= ?
    ORDER BY id ASC LIMIT 25
  `).all(hoursAgoIso(24));
  let checked = 0;
  for (const row of rows) {
    try {
      const checkout = await ctx.dpay.getCheckout(row.gateway_session_id);
      applyDpayCheckout(ctx, row.id, checkout);
      checked += 1;
    } catch (err) {
      console.error(`[dpay-reconcile] topup #${row.id}:`, err?.message || err);
    }
  }
  return { checked };
}

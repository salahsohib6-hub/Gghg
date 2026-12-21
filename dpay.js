import crypto from 'node:crypto';
import { HttpError } from './util.js';

/**
 * عميل بوابة DPay (https://dpay.ly) — جلسات دفع مستضافة v2.
 * لا تمرّ بيانات البطاقة أبدًا عبر خادمنا: العميل يدفع على صفحة DPay المستضافة.
 */
export function createDpayClient({ token, webhookSecret = '', baseUrl = 'https://dpay.ly', fetchImpl = fetch }) {
  const mode = String(token || '').startsWith('sb_tk_') ? 'sandbox' : 'live';
  const apiBase = `${String(baseUrl).replace(/\/+$/, '')}/api`;

  async function api(method, path, { body, idempotencyKey } = {}) {
    const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
    let resp;
    try {
      resp = await fetchImpl(`${apiBase}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw new HttpError(502, 'DPAY_UNAVAILABLE', 'تعذّر الاتصال ببوابة الدفع DPay، حاول مرة أخرى');
    }
    const text = await resp.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* ignore */ }
    if (!resp.ok) {
      const detail = json?.detail || json?.message || (Array.isArray(json?.errors) ? json.errors.join(', ') : '');
      console.error(`[dpay] ${method} ${path} -> ${resp.status} ${detail}`);
      throw new HttpError(502, 'DPAY_ERROR', detail ? `بوابة الدفع: ${detail}` : 'حدث خطأ في بوابة الدفع، حاول مرة أخرى');
    }
    return json;
  }

  /** إنشاء جلسة دفع مستضافة. amount2dp نص بمنزلتين عشريتين مثل "20.00" */
  async function createCheckout({ amount2dp, description, reference, returnUrl, cancelUrl, customer, metadata, idempotencyKey }) {
    const payload = {
      amount: amount2dp,
      currency: 'LYD',
      description,
      reference,
      return_url: returnUrl,
      cancel_url: cancelUrl,
      metadata,
      locale: 'ar',
      expires_in_minutes: 30,
    };
    if (customer && (customer.name || customer.email || customer.phone)) {
      payload.customer = {};
      if (customer.name) payload.customer.name = String(customer.name).slice(0, 80);
      if (customer.email) payload.customer.email = String(customer.email).slice(0, 120);
      if (customer.phone) payload.customer.phone = String(customer.phone).slice(0, 20);
    }
    const json = await api('POST', '/v2/checkout-sessions', { body: payload, idempotencyKey });
    if (!json?.data?.id || !json?.data?.url) {
      throw new HttpError(502, 'DPAY_ERROR', 'رد غير متوقع من بوابة الدفع');
    }
    return json.data;
  }

  /** قراءة الحالة الحقيقية للجلسة من DPay */
  async function getCheckout(sessionId) {
    const json = await api('GET', `/v2/checkout-sessions/${encodeURIComponent(sessionId)}`);
    if (!json?.data?.id) throw new HttpError(502, 'DPAY_ERROR', 'رد غير متوقع من بوابة الدفع');
    return json.data;
  }

  /**
   * التحقق من توقيع الـ webhook على البايتات الخام.
   * الترويسات: X-DPAY-Timestamp, X-DPAY-Signature = hex(HMAC-SHA256(secret, timestamp + "." + rawBody))
   */
  function verifyWebhook(rawBody, headers) {
    if (!webhookSecret) throw new HttpError(500, 'DPAY_WEBHOOK_NOT_CONFIGURED', 'سرّ webhook غير مهيأ');
    const timestamp = String(headers['x-dpay-timestamp'] || '');
    const signature = String(headers['x-dpay-signature'] || '').toLowerCase();
    if (!timestamp || !/^\d+$/.test(timestamp) || !/^[0-9a-f]{64}$/.test(signature)) {
      throw new HttpError(400, 'INVALID_SIGNATURE', 'توقيع الإشعار مفقود أو غير صالح');
    }
    if (Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp)) > 300) {
      throw new HttpError(400, 'STALE_WEBHOOK', 'الإشعار قديم أو الطابع الزمني غير صالح');
    }
    const expected = crypto.createHmac('sha256', webhookSecret).update(`${timestamp}.${rawBody}`).digest('hex');
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(signature, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new HttpError(400, 'INVALID_SIGNATURE', 'توقيع الإشعار غير صحيح');
    }
    let event;
    try { event = JSON.parse(rawBody); } catch { throw new HttpError(400, 'INVALID_PAYLOAD', 'جسم الإشعار غير صالح'); }
    return event;
  }

  return { mode, live: mode === 'live', createCheckout, getCheckout, verifyWebhook };
}

/** مقارنة مبلغ DPay (نص أو رقم) مع المبلغ المتوقع بمنزلتين عشريتين */
export function money2(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return (Math.round(n * 100) / 100).toFixed(2);
}

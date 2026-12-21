import crypto from 'node:crypto';

/** خطأ HTTP موحّد تُرجعه الواجهة البرمجية */
export class HttpError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** تحويل الأرقام العربية/الفارسية إلى أرقام لاتينية */
export function normalizeDigits(value) {
  return String(value ?? '')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** 1 دينار ليبي = 1000 درهم. كل المبالغ تُخزَّن كأعداد صحيحة بالدرهم. */
export function parseAmount(input, { min = 100, max = 1_000_000_000, name = 'المبلغ' } = {}) {
  if (input === null || input === undefined || input === '') {
    throw new HttpError(422, 'VALIDATION', `${name} مطلوب`);
  }
  const raw = normalizeDigits(input).replace(/[,\s_]/g, '').replace(/٫/g, '.');
  if (!/^\d{1,10}(\.\d{1,3})?$/.test(raw)) {
    throw new HttpError(422, 'VALIDATION', `${name} غير صحيح (مثال: 20 أو 20.500)`);
  }
  const [whole, frac = ''] = raw.split('.');
  const dirhams = Number(whole) * 1000 + Number((frac + '000').slice(0, 3));
  if (!Number.isSafeInteger(dirhams) || dirhams < min) {
    throw new HttpError(422, 'VALIDATION', `أقل ${name} هو ${formatNumber(min / 1000)} د.ل`);
  }
  if (dirhams > max) {
    throw new HttpError(422, 'VALIDATION', `أكبر ${name} هو ${formatNumber(max / 1000)} د.ل`);
  }
  return dirhams;
}

export function parseSignedAmount(input, { min = 1, max = 1_000_000_000, name = 'المبلغ' } = {}) {
  const s = normalizeDigits(input).trim();
  const sign = s.startsWith('-') ? -1 : 1;
  const body = s.replace(/^[+-]/, '');
  const abs = parseAmount(body, { min, max, name });
  return sign * abs;
}

export function formatNumber(n, decimals = 3) {
  return Number(n).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** 20000 -> "20.000" */
export function formatDirhams(d) {
  return formatNumber(Number(d) / 1000, 3);
}

/** لبوابات الدفع التي تقبل منزلتين عشريتين فقط (مثل DPay) */
export function to2dpString(dirhams) {
  if (!Number.isInteger(dirhams) || dirhams % 10 !== 0) {
    throw new HttpError(422, 'VALIDATION', 'المبلغ يجب ألا يتجاوز منزلتين عشريتين (مثال: 20 أو 20.50)');
  }
  return (dirhams / 1000).toFixed(2);
}

/** نص مُنقّح مع تحقق */
export function field(value, label, { min = 0, max = 300, required = false, pattern, patternMessage, trim = true } = {}) {
  let s = value === null || value === undefined ? '' : String(value);
  s = trim ? s.trim() : s;
  if (!s) {
    if (required) throw new HttpError(422, 'VALIDATION', `${label} مطلوب`);
    return '';
  }
  if (s.length < min) throw new HttpError(422, 'VALIDATION', `${label} قصير جدًا`);
  if (s.length > max) throw new HttpError(422, 'VALIDATION', `${label} طويل جدًا (الحد ${max} حرفًا)`);
  if (pattern && !pattern.test(s)) throw new HttpError(422, 'VALIDATION', patternMessage || `${label} غير صحيح`);
  return s;
}

export function toInt(value, { min = -Infinity, max = Infinity, label = 'القيمة', fallback = undefined } = {}) {
  if (value === undefined || value === null || value === '') {
    if (fallback !== undefined) return fallback;
    throw new HttpError(422, 'VALIDATION', `${label} مطلوب`);
  }
  const n = Number(normalizeDigits(value));
  if (!Number.isInteger(n)) throw new HttpError(422, 'VALIDATION', `${label} يجب أن يكون رقمًا صحيحًا`);
  if (n < min || n > max) throw new HttpError(422, 'VALIDATION', `${label} خارج النطاق المسموح`);
  return n;
}

export function parseJsonArray(value, label = 'القيمة') {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch { /* ignore */ }
  }
  throw new HttpError(422, 'VALIDATION', `${label} غير صحيحة`);
}

export function nowIso() {
  return new Date().toISOString();
}

export function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function hoursAgoIso(hours) {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

export function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value || ''));
}

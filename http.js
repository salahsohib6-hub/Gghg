import { HttpError } from './util.js';

export class Router {
  constructor() {
    this.routes = [];
  }

  add(method, pattern, handler, opts = {}) {
    const keys = [];
    const regex = new RegExp(
      '^' + pattern.replace(/:[a-zA-Z_]+/g, (m) => { keys.push(m.slice(1)); return '([^/]+)'; }) + '/?$'
    );
    this.routes.push({ method, regex, keys, handler, raw: Boolean(opts.raw) });
  }

  find(method, pathname) {
    for (const route of this.routes) {
      if (route.method !== method) continue;
      const m = route.regex.exec(pathname);
      if (!m) continue;
      const params = {};
      route.keys.forEach((key, i) => {
        try { params[key] = decodeURIComponent(m[i + 1]); } catch { params[key] = m[i + 1]; }
      });
      return { route, params };
    }
    return null;
  }
}

/** قراءة جسم الطلب الخام مع حد أقصى للحجم */
export function readRawBody(req, limitBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let done = false;
    req.on('data', (chunk) => {
      if (done) return;
      size += chunk.length;
      if (size > limitBytes) {
        done = true;
        req.pause();
        reject(new HttpError(413, 'PAYLOAD_TOO_LARGE', 'حجم الطلب كبير جدًا'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => { if (!done) { done = true; resolve(Buffer.concat(chunks)); } });
    req.on('error', (err) => { if (!done) { done = true; reject(err); } });
  });
}

export function parseJsonBuffer(buffer) {
  if (!buffer || buffer.length === 0) return {};
  try {
    const data = JSON.parse(buffer.toString('utf8'));
    if (data === null || typeof data !== 'object') {
      throw new HttpError(400, 'INVALID_JSON', 'جسم الطلب يجب أن يكون JSON');
    }
    return data;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, 'INVALID_JSON', 'تعذّر قراءة بيانات الطلب (JSON غير صالح)');
  }
}

export function sendJson(res, status, data) {
  if (res.headersSent) return;
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

export function sendRedirect(res, location, status = 302) {
  res.writeHead(status, { Location: location, 'Cache-Control': 'no-store' });
  res.end();
}

export function errorResponse(res, err) {
  if (err instanceof HttpError) {
    return sendJson(res, err.status, {
      error: { code: err.code, message: err.message, ...(err.details !== undefined ? { details: err.details } : {}) },
    });
  }
  console.error('[error]', err);
  return sendJson(res, 500, { error: { code: 'INTERNAL', message: 'حدث خطأ غير متوقع في الخادم' } });
}

/** حدّ بسيط للطلبات في الذاكرة */
export function createRateLimiter() {
  const buckets = new Map();
  return function rateLimit(key, limit, windowMs) {
    const now = Date.now();
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) if (v.resetAt < now) buckets.delete(k);
    }
    let b = buckets.get(key);
    if (!b || b.resetAt < now) {
      b = { count: 0, resetAt: now + windowMs };
      buckets.set(key, b);
    }
    b.count += 1;
    if (b.count > limit) {
      throw new HttpError(429, 'RATE_LIMITED', 'محاولات كثيرة جدًا، يرجى الانتظار قليلًا ثم المحاولة مجددًا');
    }
  };
}

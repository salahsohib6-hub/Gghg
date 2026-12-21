import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import {
  Router, readRawBody, parseJsonBuffer, sendJson, errorResponse, createRateLimiter,
} from './http.js';
import { HttpError } from './util.js';
import { getAuthUser } from './auth.js';
import { createDpayClient } from './dpay.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerStoreRoutes } from './routes/store.js';
import { registerWalletRoutes } from './routes/wallet.js';
import { registerOrderRoutes } from './routes/orders.js';
import { registerAdminRoutes } from './routes/admin.js';
import { registerPaymentRoutes, reconcileDpay } from './routes/payments.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

const CSP = [
  "default-src 'self'",
  "img-src 'self' data: blob: https:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "script-src 'self' https://accounts.google.com",
  "frame-src https://accounts.google.com",
  "connect-src 'self' https://accounts.google.com",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/** قراءة ملف .env بسيط (KEY=VALUE) دون الكتابة فوق متغيرات البيئة الموجودة */
export function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, 'utf8');
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const idx = line.indexOf('=');
    if (idx < 1) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env) || process.env[key] === '') process.env[key] = value;
  }
}

export function buildConfig(env = process.env, overrides = {}) {
  const isProd = (overrides.nodeEnv ?? env.NODE_ENV) === 'production';
  const dataDir = path.resolve(overrides.dataDir || env.DATA_DIR || path.join(ROOT_DIR, 'data'));
  const publicDir = path.resolve(overrides.publicDir || path.join(ROOT_DIR, 'public'));
  const googleClientId = String(overrides.googleClientId ?? env.GOOGLE_CLIENT_ID ?? '').trim();
  const ownerEmail = String(overrides.ownerEmail ?? env.OWNER_EMAIL ?? '').trim().toLowerCase();
  const dpayToken = String(overrides.dpayToken ?? env.DPAY_TOKEN ?? '').trim();
  const dpayWebhookSecret = String(overrides.dpayWebhookSecret ?? env.DPAY_WEBHOOK_SECRET ?? '').trim();
  const dpayBaseUrl = String(overrides.dpayBaseUrl ?? env.DPAY_BASE_URL ?? 'https://dpay.ly').trim();
  const publicUrl = String(overrides.publicUrl ?? env.PUBLIC_URL ?? '').trim().replace(/\/+$/, '');

  let allowDemoLogin;
  if (overrides.allowDemoLogin !== undefined) allowDemoLogin = Boolean(overrides.allowDemoLogin);
  else if (env.ALLOW_DEMO_LOGIN !== undefined && env.ALLOW_DEMO_LOGIN !== '') {
    allowDemoLogin = ['1', 'true', 'yes', 'on'].includes(String(env.ALLOW_DEMO_LOGIN).toLowerCase());
  } else allowDemoLogin = !googleClientId;

  let seedDemo;
  if (overrides.seedDemo !== undefined) seedDemo = Boolean(overrides.seedDemo);
  else if (env.SEED_DEMO !== undefined && env.SEED_DEMO !== '') {
    seedDemo = ['1', 'true', 'yes', 'on'].includes(String(env.SEED_DEMO).toLowerCase());
  } else seedDemo = true;

  let cardMode = String(overrides.cardMode ?? env.CARD_MODE ?? '').toLowerCase();
  if (!['dpay', 'demo', 'disabled'].includes(cardMode)) {
    cardMode = dpayToken ? 'dpay' : (isProd ? 'disabled' : 'demo');
  }
  if (cardMode === 'dpay' && !dpayToken) cardMode = 'disabled';
  if (cardMode === 'demo' && isProd && overrides.allowProdDemo !== true) cardMode = 'disabled';

  return {
    isProd,
    port: Number(overrides.port ?? env.PORT ?? 3000),
    host: overrides.host ?? env.HOST ?? '0.0.0.0',
    dataDir,
    uploadsDir: path.join(dataDir, 'uploads'),
    publicDir,
    googleClientId,
    ownerEmail,
    allowDemoLogin,
    seedDemo,
    cardMode,
    dpayToken,
    dpayWebhookSecret,
    dpayBaseUrl,
    publicUrl,
    sessionDays: Number(overrides.sessionDays ?? env.SESSION_DAYS ?? 30) || 30,
    reconcileMs: overrides.reconcileMs ?? (env.RECONCILE_MS !== undefined ? Number(env.RECONCILE_MS) : 5 * 60 * 1000),
    maxBodyBytes: 3 * 1024 * 1024,
    webhookMaxBytes: 512 * 1024,
    fetchImpl: overrides.fetchImpl || fetch,
  };
}

function serveFile(res, filePath, stat, cacheControl) {
  const ext = path.extname(filePath).toLowerCase();
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': cacheControl,
  };
  res.writeHead(200, headers);
  const stream = fs.createReadStream(filePath);
  stream.on('error', () => { if (!res.headersSent) res.writeHead(500); res.end(); });
  stream.pipe(res);
}

function safeResolve(baseDir, urlPath) {
  let decoded;
  try { decoded = decodeURIComponent(urlPath); } catch { return null; }
  if (decoded.includes('\0')) return null;
  const rel = decoded.replace(/^\/+/, '');
  const full = path.resolve(baseDir, rel);
  if (full !== baseDir && !full.startsWith(baseDir + path.sep)) return null;
  return full;
}

export function createApp(overrides = {}, env = process.env) {
  const config = buildConfig(env, overrides);
  const db = openDb(config.dataDir, { seedDemo: config.seedDemo });
  fs.mkdirSync(config.uploadsDir, { recursive: true });

  const dpay = config.cardMode === 'dpay'
    ? createDpayClient({
      token: config.dpayToken,
      webhookSecret: config.dpayWebhookSecret,
      baseUrl: config.dpayBaseUrl,
      fetchImpl: config.fetchImpl,
    })
    : null;

  const ctx = {
    db,
    config,
    dpay,
    cardMode: config.cardMode,
    dataDir: config.dataDir,
    uploadsDir: config.uploadsDir,
    publicDir: config.publicDir,
    rateLimit: createRateLimiter(),
  };

  const router = new Router();
  registerAuthRoutes(router, ctx);
  registerStoreRoutes(router, ctx);
  registerWalletRoutes(router, ctx);
  registerOrderRoutes(router, ctx);
  registerAdminRoutes(router, ctx);
  registerPaymentRoutes(router, ctx);

  function clientIp(req) {
    const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    return xff || req.socket?.remoteAddress || 'unknown';
  }

  async function handleApi(req, res, url) {
    const match = router.find(req.method, url.pathname);
    if (!match) {
      return sendJson(res, 404, { error: { code: 'NOT_FOUND', message: 'المسار المطلوب غير موجود' } });
    }
    const { route, params } = match;
    const isWebhook = url.pathname === '/api/payments/dpay/webhook';
    const mutating = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);

    if (mutating && !isWebhook) {
      // حماية CSRF: الطلبات المعدِّلة يجب أن تحمل ترويسة خاصة بالواجهة وتكون من نفس الأصل
      if (req.headers['x-pg-client'] !== 'web') {
        throw new HttpError(403, 'CSRF', 'طلب غير مسموح (ترويسة العميل مفقودة)');
      }
      const origin = req.headers.origin;
      if (origin) {
        let originHost = '';
        try { originHost = new URL(origin).host; } catch { originHost = ''; }
        if (originHost !== req.headers.host) throw new HttpError(403, 'CSRF', 'طلب من أصل غير مسموح');
      }
    }

    let rawBody = Buffer.alloc(0);
    let body = {};
    if (mutating) {
      const limit = isWebhook ? config.webhookMaxBytes : config.maxBodyBytes;
      rawBody = await readRawBody(req, limit);
      if (route.raw) body = {};
      else if (rawBody.length > 0) body = parseJsonBuffer(rawBody);
    }

    const user = getAuthUser(db, req);
    const c = {
      ctx, req, res, params, body, rawBody, user,
      query: url.searchParams,
      ip: clientIp(req),
    };
    const result = await route.handler(c);
    if (result !== undefined) sendJson(res, 200, result);
  }

  const server = http.createServer(async (req, res) => {
    // ترويسات أمان أساسية
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('Content-Security-Policy', CSP);

    let url;
    try {
      url = new URL(req.url, 'http://localhost');
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Bad Request');
    }

    try {
      if (url.pathname.startsWith('/api/')) {
        return await handleApi(req, res, url);
      }
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(405, { Allow: 'GET, HEAD' });
        return res.end();
      }

      // الملفات المرفوعة من لوحة التحكم
      if (url.pathname.startsWith('/uploads/')) {
        const filePath = safeResolve(config.uploadsDir, url.pathname.slice('/uploads/'.length));
        if (!filePath) { res.writeHead(400); return res.end(); }
        let stat;
        try { stat = fs.statSync(filePath); } catch { stat = null; }
        if (!stat || !stat.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Not found'); }
        if (req.method === 'HEAD') { res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream', 'Content-Length': stat.size }); return res.end(); }
        return serveFile(res, filePath, stat, 'public, max-age=86400');
      }

      // الملفات الثابتة للواجهة
      const relative = url.pathname === '/' ? 'index.html' : url.pathname;
      const filePath = safeResolve(config.publicDir, relative);
      if (!filePath) { res.writeHead(400); return res.end(); }
      let stat;
      try { stat = fs.statSync(filePath); } catch { stat = null; }
      if (!stat || !stat.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Not found');
      }
      if (req.method === 'HEAD') {
        res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream', 'Content-Length': stat.size });
        return res.end();
      }
      const ext = path.extname(filePath).toLowerCase();
      const cache = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.ico'].includes(ext)
        ? 'public, max-age=86400'
        : 'no-cache';
      return serveFile(res, filePath, stat, cache);
    } catch (err) {
      if (res.headersSent) { try { res.end(); } catch { /* ignore */ } return; }
      return errorResponse(res, err);
    }
  });

  let reconcileTimer = null;
  if (ctx.dpay && config.reconcileMs > 0) {
    reconcileTimer = setInterval(() => {
      reconcileDpay(ctx).catch((err) => console.error('[dpay-reconcile]', err?.message || err));
    }, config.reconcileMs);
    if (typeof reconcileTimer.unref === 'function') reconcileTimer.unref();
  }

  async function close() {
    if (reconcileTimer) clearInterval(reconcileTimer);
    await new Promise((resolve) => server.close(() => resolve()));
    try { db.close(); } catch { /* ignore */ }
  }

  return { server, ctx, db, config, router, close, reconcile: () => reconcileDpay(ctx) };
}

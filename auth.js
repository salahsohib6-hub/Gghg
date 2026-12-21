import { HttpError, field, isEmail, normalizeDigits } from '../util.js';
import {
  verifyGoogleCredential, upsertUser, createSession, setSessionCookie,
  clearSessionCookie, destroySession, sanitizeUser, parseCookies, SESSION_COOKIE,
} from '../auth.js';
import { getPublicSettings, getTermsVersion, getSetting } from '../settings.js';

export function registerAuthRoutes(router, ctx) {
  const { db, config } = ctx;

  // إعدادات عامة للواجهة
  router.add('GET', '/api/config', () => ({
    googleClientId: config.googleClientId || '',
    demoLogin: Boolean(config.allowDemoLogin),
    cardMode: ctx.cardMode,
    storeName: getSetting(db, 'store_name'),
  }));

  router.add('GET', '/api/terms', () => {
    const s = getPublicSettings(db);
    return {
      version: getTermsVersion(db),
      text: getSetting(db, 'terms_text'),
      updated_at: getSetting(db, 'terms_updated_at') || '',
      store_name: s.store_name,
    };
  });

  // تسجيل الدخول عبر Google Identity Services (ID Token)
  router.add('POST', '/api/auth/google', async (c) => {
    c.ip && ctx.rateLimit(`auth:${c.ip}`, 40, 10 * 60 * 1000);
    const credential = field(c.body?.credential, 'رمز تسجيل الدخول', { required: true, max: 6000 });
    const profile = await verifyGoogleCredential(credential, config.googleClientId);
    const user = upsertUser(db, profile, config);
    const session = createSession(db, user.id, c.req.headers['user-agent'], config.sessionDays);
    setSessionCookie(c.req, c.res, session.token, session.maxAgeSeconds);
    return { user: sanitizeUser(user) };
  });

  // تسجيل دخول تجريبي (يُستخدم عند عدم تهيئة قوقل أو للتجربة المحلية)
  router.add('POST', '/api/auth/demo', (c) => {
    c.ip && ctx.rateLimit(`auth:${c.ip}`, 40, 10 * 60 * 1000);
    if (!config.allowDemoLogin) {
      throw new HttpError(403, 'DEMO_DISABLED', 'تسجيل الدخول التجريبي غير مفعّل، استخدم تسجيل الدخول عبر قوقل');
    }
    const email = field(c.body?.email, 'البريد الإلكتروني', { required: true, max: 120 }).toLowerCase();
    if (!isEmail(email)) throw new HttpError(422, 'VALIDATION', 'البريد الإلكتروني غير صحيح');
    const name = field(c.body?.name, 'الاسم', { required: true, min: 2, max: 60 });
    const user = upsertUser(db, { email, name, picture: '', provider: 'demo' }, config);
    const session = createSession(db, user.id, c.req.headers['user-agent'], config.sessionDays);
    setSessionCookie(c.req, c.res, session.token, session.maxAgeSeconds);
    return { user: sanitizeUser(user) };
  });

  router.add('POST', '/api/auth/logout', (c) => {
    const token = parseCookies(c.req)[SESSION_COOKIE];
    destroySession(db, token);
    clearSessionCookie(c.req, c.res);
    return { ok: true };
  });

  router.add('GET', '/api/me', (c) => ({ user: sanitizeUser(c.user) }));
}

export { normalizeDigits };

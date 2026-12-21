import { HttpError, field, parseAmount, nowIso } from './util.js';

export const DEFAULT_TERMS = `مرحبًا بك في PROGAMING. باستخدامك للمتجر أو شحن المحفظة أو الشراء فإنك توافق على الشروط والأحكام التالية:

1. جميع الأسعار بالدينار الليبي وتشمل قيمة المنتج فقط.
2. الأرصدة المضافة إلى المحفظة تُستخدم لشراء المنتجات المعروضة في المتجر، ولا يمكن تحويلها إلى مستخدم آخر.
3. عند شراء منتج رقمي (أكواد أو شحن ألعاب) يتم خصم المبلغ من المحفظة تلقائيًا بعد موافقتك على الشروط، ويتم تسليم الكود أو بدء تنفيذ الشحن مباشرة.
4. أكواد المنتجات الرقمية غير قابلة للاستبدال أو الاسترجاع بعد ظهورها، لذا تأكد من اختيار المنتج والكمية بشكل صحيح.
5. في منتجات الشحن المباشر التي تتطلب آي دي اللاعب، يتحمل المستخدم مسؤولية إدخال الآي دي الصحيح، والمتجر غير مسؤول عن الشحن إلى حساب خاطئ.
6. طلبات شحن المحفظة عبر الحوالة تُراجع من الإدارة وتُضاف إلى رصيدك بعد التأكد من وصول المبلغ. أي عملية برقم مرجعي غير صحيح أو مكرر سيتم رفضها.
7. يمكنك طلب سحب الرصيد المتبقي إلى حساب المدار أو ليبيانا. يُخصم المبلغ من المحفظة فور تقديم الطلب، ويُعاد إلى المحفظة إذا رُفض الطلب.
8. يلتزم المستخدم بعدم استخدام المتجر في أي أنشطة غير قانونية أو احتيالية، وللمتجر الحق في إيقاف أي حساب مخالف.
9. قد يتم تحديث هذه الشروط في أي وقت، ويُطلب منك الموافقة على النسخة الجديدة قبل إتمام أي عملية.

للاستفسار والمساعدة تواصل معنا عبر وسائل التواصل الموضحة في صفحة الحساب.`;

/** الإعدادات الافتراضية. المبالغ هنا مخزنة بالدرهم (1 د.ل = 1000 درهم). */
export const DEFAULT_SETTINGS = {
  store_name: 'PROGAMING',
  store_tagline: 'متجر شحن الألعاب الأول في ليبيا',
  announcement: 'أهلًا بك في PROGAMING — شحن فوري وتلقائي لستيم وببجي وإكس بوكس ⚡',
  support_whatsapp: '',
  support_telegram: '',
  madaar_number: '',
  madaar_name: 'PROGAMING',
  libyana_number: '',
  libyana_name: 'PROGAMING',
  transfer_note: 'حوّل المبلغ إلى أحد الأرقام أعلاه، ثم أدخل رقم العملية ورقم هاتفك المحوّل منه. تتم المراجعة خلال دقائق.',
  min_topup: '5000',
  max_topup: '5000000',
  min_withdraw: '5000',
  terms_text: DEFAULT_TERMS,
  terms_version: '1',
  terms_updated_at: '',
};

const PHONE_RE = /^[0-9+\-\s]{6,20}$/;

/** قواعد التحقق لكل إعداد (ما عدا terms_version التي تُدار تلقائيًا) */
const VALIDATORS = {
  store_name: (v) => field(v, 'اسم المتجر', { required: true, min: 2, max: 40 }),
  store_tagline: (v) => field(v, 'الشعار', { max: 120 }),
  announcement: (v) => field(v, 'الإعلان', { max: 300 }),
  support_whatsapp: (v) => field(v, 'رقم واتساب', { max: 150 }),
  support_telegram: (v) => field(v, 'معرّف تيليجرام', { max: 150 }),
  madaar_number: (v) => field(v, 'رقم المدار', { max: 20, pattern: PHONE_RE, patternMessage: 'رقم المدار غير صحيح' }),
  madaar_name: (v) => field(v, 'اسم حساب المدار', { max: 60 }),
  libyana_number: (v) => field(v, 'رقم ليبيانا', { max: 20, pattern: PHONE_RE, patternMessage: 'رقم ليبيانا غير صحيح' }),
  libyana_name: (v) => field(v, 'اسم حساب ليبيانا', { max: 60 }),
  transfer_note: (v) => field(v, 'ملاحظات التحويل', { max: 500 }),
  min_topup: (v) => String(parseAmount(v, { min: 1000, max: 100000, name: 'الحد الأدنى للشحن' })),
  max_topup: (v) => String(parseAmount(v, { min: 2000, max: 50_000_000, name: 'الحد الأقصى للشحن' })),
  min_withdraw: (v) => String(parseAmount(v, { min: 1000, max: 100_000, name: 'الحد الأدنى للسحب' })),
  terms_text: (v) => field(v, 'الشروط والأحكام', { required: true, min: 50, max: 20000, trim: true }),
};

export const WRITABLE_KEYS = Object.keys(VALIDATORS);

/** قراءة كل الإعدادات مع دمج الافتراضيات */
export function getSettings(db) {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const out = { ...DEFAULT_SETTINGS };
  for (const row of rows) out[row.key] = row.value;
  return out;
}

export function getSetting(db, key) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : DEFAULT_SETTINGS[key];
}

export function getTermsVersion(db) {
  return Number(getSetting(db, 'terms_version') || 1);
}

/** الإعدادات العامة التي تظهر للزوار */
export function getPublicSettings(db) {
  const s = getSettings(db);
  return {
    store_name: s.store_name,
    store_tagline: s.store_tagline,
    announcement: s.announcement,
    support_whatsapp: s.support_whatsapp,
    support_telegram: s.support_telegram,
    terms_version: Number(s.terms_version),
  };
}

/** الإعدادات الخاصة بالمستخدم المسجل (بيانات الحوالة والحدود) */
export function getWalletSettings(db) {
  const s = getSettings(db);
  return {
    madaar_number: s.madaar_number,
    madaar_name: s.madaar_name,
    libyana_number: s.libyana_number,
    libyana_name: s.libyana_name,
    transfer_note: s.transfer_note,
    min_topup: Number(s.min_topup),
    max_topup: Number(s.max_topup),
    min_withdraw: Number(s.min_withdraw),
    terms_version: Number(s.terms_version),
    terms_text: s.terms_text,
    terms_updated_at: s.terms_updated_at,
    support_whatsapp: s.support_whatsapp,
    support_telegram: s.support_telegram,
  };
}

/** حفظ إعدادات (للمالك فقط). يعيد الإعدادات كاملة بعد الحفظ. */
export function updateSettings(db, patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    throw new HttpError(422, 'VALIDATION', 'بيانات الإعدادات غير صحيحة');
  }
  const current = getSettings(db);
  const next = { ...current };
  for (const key of Object.keys(patch)) {
    if (!WRITABLE_KEYS.includes(key)) {
      throw new HttpError(422, 'VALIDATION', `إعداد غير معروف: ${key}`);
    }
    next[key] = VALIDATORS[key](patch[key] === null || patch[key] === undefined ? '' : patch[key]);
  }
  if (Number(next.min_topup) > Number(next.max_topup)) {
    throw new HttpError(422, 'VALIDATION', 'الحد الأدنى للشحن يجب أن يكون أقل من الحد الأقصى');
  }
  if (Number(next.min_withdraw) > Number(next.max_topup)) {
    throw new HttpError(422, 'VALIDATION', 'الحد الأدنى للسحب يجب أن يكون أقل من الحد الأقصى للشحن');
  }
  const termsChanged = next.terms_text !== current.terms_text;
  if (termsChanged) {
    next.terms_version = String(Number(current.terms_version || 1) + 1);
    next.terms_updated_at = nowIso();
  }
  const upsert = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const key of WRITABLE_KEYS) {
      if (next[key] !== undefined && (key in patch || termsChanged)) {
        upsert.run(key, String(next[key]));
      }
    }
    if (termsChanged) {
      upsert.run('terms_version', next.terms_version);
      upsert.run('terms_updated_at', next.terms_updated_at);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return { settings: getSettings(db), termsChanged, terms_version: Number(next.terms_version) };
}

/** يتحقق من أن المستخدم وافق على أحدث نسخة من الشروط */
export function assertTermsAccepted(db, body) {
  if (body?.terms_accepted !== true && body?.terms_accepted !== 'true' && body?.terms_accepted !== 1) {
    throw new HttpError(422, 'TERMS_REQUIRED', 'يجب الموافقة على الشروط والأحكام أولًا');
  }
  const current = getTermsVersion(db);
  const accepted = Number(body?.terms_version ?? current);
  if (!Number.isInteger(accepted) || accepted !== current) {
    throw new HttpError(409, 'TERMS_CHANGED', 'تم تحديث الشروط والأحكام، يرجى قراءة النسخة الجديدة والموافقة عليها', {
      terms_version: current,
    });
  }
  return current;
}

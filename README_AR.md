# PROGAMING — متجر شحن الألعاب (ليبيا)

> **النسخة الخاصة (نسخة المالك)** — المتجر يبدأ فارغًا تمامًا، وأول حساب يسجّل الدخول يصبح «مالك» تلقائيًا.

متجر إلكتروني كامل بواجهة عربية (RTL) وتصميم موبايل أولًا يعمل كتطبيق **PWA** قابل للتثبيت:
شحن محفظة بالدينار الليبي، شراء بطاقات الألعاب (ستيم، ببجي موبايل، إكس بوكس، بلايستيشن…) بخصم تلقائي من المحفظة وتسليم فوري للأكواد، شحن يدوي عبر حوالة **المدار** أو **ليبيانا**، سحب رصيد، دفع بالبطاقة عبر بوابة **DPay** المستضافة، ولوحة تحكم كاملة للإدارة والمالك.

- **الخادم:** Node.js بدون أي تبعيات خارجية (`node:http` + `node:sqlite`).
- **الواجهة:** JavaScript خام (ES Modules) + CSS بدون خطوة بناء.
- **قاعدة البيانات:** SQLite داخل `data/progaming.db`.

---

## التشغيل السريع

```bash
cd متجر
cp .env.example .env      # اختياري
node server.js
```

ثم افتح `http://localhost:3000`.

- المتجر يبدأ **فارغًا** (`SEED_DEMO=0`): لا أقسام، لا منتجات، لا أكواد، لا مستخدمين.
- **أول حساب يسجّل الدخول يصبح «مالك» (owner)** تلقائيًا.
- من لوحة التحكم أضف: الإعدادات ← الأقسام ← المنتجات ← الأكواد.

### إيقاف الخادم
`Ctrl+C` أو `kill <PID>`.

---

## تثبيت التطبيق (APK / PWA)

### الطريقة 1: GitHub Actions (APK جاهز)
1. ارفع هذا المشروع إلى GitHub.
2. في **Settings → Secrets and variables → Actions** أضف:
   - `KEYSTORE_PASSWORD`: كلمة مرور keystore (أنشئها بنفسك)
   - `KEY_PASSWORD`: كلمة مرور المفتاح
3. نفّذ Workflow يدويًا من **Actions → Build Android APK → Run workflow** وأدخل رابط متجرك HTTPS.
4. حمّل ملف `.apk` من Artifacts.

> ⚠️ الـ APK هو غلاف TWA لموقعك؛ يجب أن يكون المتجر منشورًا على HTTPS ويعمل دائمًا.

### الطريقة 2: PWABuilder (بدون برمجة)
1. انشر المتجر على HTTPS.
2. ادخل الرابط في [pwabuilder.com](https://www.pwabuilder.com).
3. اضغط **Build → Android** وحمّل الـ APK/AAB.

### الطريقة 3: PWA مباشر (بدون APK)
افتح المتجر في Chrome على الهاتف ← قائمة ⋮ ← **«تثبيت التطبيق»** ← تظهر أيقونة PROGAMING مع التطبيقات.

> التثبيت الكامل يتطلب HTTPS أو localhost.

---

## متغيرات البيئة (`.env`)

| المتغير | الافتراضي | الوصف |
|---|---|---|
| `PORT` | `3000` | منفذ الخادم |
| `HOST` | `0.0.0.0` | عنوان الاستماع |
| `NODE_ENV` | `development` | ضعه `production` عند النشر |
| `SEED_DEMO` | `0` | `0` = متجر فارغ (النسخة الخاصة)، `1` = بيانات تجريبية |
| `PUBLIC_URL` | فارغ | رابط HTTPS العام (مطلوب لـ DPay وTWA) |
| `GOOGLE_CLIENT_ID` | فارغ | OAuth Client ID لتسجيل الدخول بقوقل |
| `OWNER_EMAIL` | فارغ | بريد المالك الثابت (اختياري) |
| `ALLOW_DEMO_LOGIN` | تلقائي | `0` لإيقاف الدخول التجريبي في الإنتاج |
| `DPAY_TOKEN` | فارغ | رمز تكامل DPay |
| `DPAY_WEBHOOK_SECRET` | فارغ | سرّ webhook من DPay |
| `CARD_MODE` | تلقائي | `dpay` \| `demo` \| `disabled` |

---

## إدارة المتجر من لوحة التحكم

ادخل بحساب **مالك** ثم افتح `#/admin`:

| التبويب | الوظائف |
|---|---|
| **الإعدادات** | اسم المتجر، الإعلان، أرقام المدار/ليبيانا، واتساب/تيليجرام، الشروط |
| **الأقسام** | إضافة/تعديل/حذف قسم (اسم، أيقونة، ترتيب) |
| **المنتجات** | إضافة منتج: الاسم، القسم، السعر، الصورة، طريقة التسليم (كود/يدوي) |
| **الأكواد** | لصق أكواد دفعة واحدة (سطر لكل كود) |
| **الطلبات** | تأكيد التسليم، إلغاء واسترداد |
| **شحن المحفظة** | اعتماد/رفض طلبات الحوالة |
| **طلبات السحب** | تعليم مدفوع أو رفض |
| **المستخدمون** | تغيير الصلاحية، تعديل الرصيد |

### الأدوار
- **عضو:** شراء، شحن، سحب.
- **مشرف:** كل ما سبق + إدارة المحتوى والطلبات.
- **مالك:** كل شيء + الإعدادات + صلاحيات + أرصدة.

---

## الدفع بالبطاقة — DPay

- **الحقيقي:** العميل يُحوَّل لصفحة DPay الآمنة؛ لا تمر بيانات البطاقة بخوادمنا أبدًا.
- **التجريبي:** بطاقة `4242 4242 4242 4242` فقط (في التطوير).

لتفعيل DPay:
```env
DPAY_TOKEN=sb_tk_...        # أو live_... للإنتاج
DPAY_WEBHOOK_SECRET=whsec_...
PUBLIC_URL=https://your-domain.com
NODE_ENV=production
```

أضف webhook في لوحة DPay: `https://your-domain.com/api/payments/dpay/webhook`

---

## الأمان

- كوكي جلسة `HttpOnly` + `SameSite=Lax` + `Secure` خلف HTTPS.
- CSRF: ترويسة `X-PG-Client: web` + تطابق Origin.
- CSP صارم: لا سكربتات مضمّنة.
- المال: أعداد صحيحة بالدرهم (1 د.ل = 1000 درهم) داخل معاملات.
- لا تُخزَّن بيانات بطاقات أبدًا.

---

## الصور الترويجية

مولّد صور Python/Pillow/Tajawal في [`tools/promo/`](tools/promo/):

```bash
python3 tools/promo/gen.py          # كل الصور
python3 tools/promo/gen.py cover    # صورة محددة
```

المخرجات:
- `public/img/hero-art.png` (640×560 شفافة)
- `public/img/promo-cover.png` + `media/promo-cover.png` (1200×630)
- `media/promo-story.png` (1080×1920)
- `media/app-interior.png` (1760×1120)
- `public/img/screen-{home,wallet}.png` + `media/app-{home,wallet,admin}.png` (720×1280)

---

## الاختبارات

```bash
npm test    # 22 اختبارًا
```

---

## هيكل المشروع

```
متجر/
  server.js
  .env / .env.example
  src/          # app.js db.js auth.js dpay.js routes/
  public/       # index.html manifest.webmanifest sw.js css/ js/ img/ icons/
  tests/        # api.test.js dpay.test.js helpers.js
  tools/promo/  # gen.py lib.py phone.py screens.py fonts/
  media/        # صور ترويجية ولقطات
  data/         # (تُنشأ تلقائيًا) progaming.db uploads/
  .github/workflows/build-apk.yml
```

---

## خطوات الإطلاق

1. جهّز نطاق HTTPS (`PUBLIC_URL=https://...`).
2. `NODE_ENV=production` + `GOOGLE_CLIENT_ID` + `ALLOW_DEMO_LOGIN=0`.
3. من لوحة المالك: أرقام المدار/ليبيانا، وسائل التواصل، الشروط.
4. أضف الأقسام والمنتجات والأكواد الحقيقية.
5. فعّل DPay باختبار sandbox أولًا ثم انتقل للإنتاج.
6. جرّب دورة كاملة: شحن → شراء → كود → سحب.
7. أنشئ APK عبر GitHub Actions أو PWABuilder.
8. نسخ احتياطية دورية لمجلد `data/`.

</parameter>
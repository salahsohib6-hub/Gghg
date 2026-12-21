# مولّد الصور الترويجية — PROGAMING

يولّد صور المتجر الترويجية برمجيًا باستخدام **Python 3 + Pillow** (بدون أي اعتماديات أخرى)، وبخط **Tajawal** المضمن في `fonts/` (رخصة SIL OFL).

## التشغيل

من جذر المشروع (`متجر/`):

```bash
python3 tools/promo/gen.py                 # كل الصور
python3 tools/promo/gen.py cover story     # صور محددة فقط
```

الأسماء المتاحة: `screens` (لقطات 720×1280)، `hero` (صورة البطل الشفافة)، `cover` (الغلاف 1200×630)، `story` (ستوري 1080×1920)، `interior` (لوحة «من داخل التطبيق»).

## المخرجات

| الملف | المقاس |
|---|---|
| `public/img/promo-cover.png` + `media/promo-cover.png` | 1200×630 |
| `media/promo-story.png` | 1080×1920 |
| `media/app-interior.png` | 1760×1120 |
| `public/img/hero-art.png` (خلفية شفافة) | 640×560 |
| `public/img/screen-home.png` + `media/app-home.png` | 720×1280 |
| `public/img/screen-wallet.png` + `media/app-wallet.png` | 720×1280 |
| `media/app-admin.png` | 720×1280 |

نسخ مصغّرة للمعاينة تُحفظ في `pgimg-previews/` داخل `TMPDIR` (أو داخل هذا المجلد إن لم يكن `TMPDIR` مضبوطًا).

## الملفات

- `gen.py`: التصاميم نفسها (العناوين، الشرائح، توزيع العناصر).
- `screens.py`: شاشة الرئيسية `render_home` وسلة/شاشة المحفظة.
- `screens_compact.py`: نسختان مدمجتان للمحفظة ولوحة التحكم تناسبان مقاس 720×1280.
- `phone.py`: إطار الهاتف، شريط الحالة، الشريط العلوي، شريط التثبيت، الشريط السفلي، شارات الألعاب.
- `lib.py`: أدوات الرسم (تدرجات، توهّج، نصوص عربية RTL عبر raqm، أيقونات متجهة، شعار المتجر).
- `fonts/`: خطوط Tajawal (Regular / Bold / ExtraBold / Black).

## ملاحظات

- النصوص العربية تُرسم باتجاه RTL عبر HarfBuzz (raqm)؛ إن كان Pillow لديك بلا دعم raqm قد تظهر الحروف منفصلة.
- خط Tajawal لا يحتوي رسومًا إيموجي — استخدم الأيقونات المتجهة في `lib.py` وليس الإيموجي داخل الصور.
- بعد إعادة توليد صور `public/img/` ارفع رقم إصدار الكاش في `public/sw.js` (`progaming-shell-vN`) حتى تُحدَّث لدى المستخدمين.

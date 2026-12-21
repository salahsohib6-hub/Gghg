# -*- coding: utf-8 -*-
"""توليد الصور الترويجية لـ PROGAMING: الغلاف الخارجي، ستوري، لوحة الداخل، وصورة البطل."""
import os, sys
from PIL import Image
from lib import *
from phone import *
from screens import render_home, render_wallet, render_admin
from screens_compact import render_wallet_compact, render_admin_compact

PREV = os.path.join(TMP or HERE, 'pgimg-previews')
os.makedirs(MEDIA, exist_ok=True)
os.makedirs(PUB, exist_ok=True)
os.makedirs(PREV, exist_ok=True)

STOPS_TEXT = [(0, '#c4b5fd'), (0.55, '#67e8f9'), (1, '#f9a8d4')]
STOPS_BTN = [(0, '#7c3aed'), (1, '#06b6d4')]
STOPS_PINK = [(0, '#ec4899'), (1, '#f59e0b')]


def neon_bg(a, grid=True, step=46):
    g = gradient(a.w, a.h, [(0, '#1a0f4a'), (0.36, '#0c0b24'), (0.72, '#07070f'), (1, '#051626')], angle=150)
    a.img.paste(g, (0, 0))
    a.glow(a.w * 0.86, a.h * 0.02, a.w * 0.34, a.h * 0.42, '#7c3aed', 0.55, blur=a.w * 0.09)
    a.glow(a.w * 0.04, a.h * 0.62, a.w * 0.30, a.h * 0.45, '#06b6d4', 0.26, blur=a.w * 0.09)
    a.glow(a.w * 0.52, a.h * 1.04, a.w * 0.36, a.h * 0.34, '#ec4899', 0.22, blur=a.w * 0.09)
    if grid:
        k = getattr(a, 'k', 1)
        hl, wl = (a.hl, a.wl) if hasattr(a, 'hl') else (a.h / k, a.w / k)
        for x in range(0, int(wl) + 1, step):
            a.line([(x, 0), (x, hl)], fill=(255, 255, 255, 9), width=1)
        for y in range(0, int(hl) + 1, step):
            a.line([(0, y), (wl, y)], fill=(255, 255, 255, 9), width=1)
        # تلاشي الشبكة نحو الأسفل
        fade = gradient(a.w, a.h, [(0, (7, 7, 15, 0)), (0.55, (7, 7, 15, 40)), (1, (7, 7, 15, 150))], angle=90)
        a.img.alpha_composite(fade)


def float_tile(s, cx, cy, size, key, shadow=True):
    cols, txt, lab = brand_style(key)
    brand_tile_s(s, cx, cy, size, lab, cols[0], cols[1], fsize=size * (0.25 if len(lab) > 4 else 0.28), text_col=txt, glow=cols[0])


def glass_card(s, x0, y0, x1, y1, r=18):
    s.rrect((x0, y0, x1, y1), r, fill=(17, 17, 36, 235), outline=(124, 58, 237, 150), width=1.4, shadow=(0, 12, 22, 110))


# ============================== 1) الغلاف الخارجي 1200×630 ==============================

def build_cover():
    s = SArt(1200, 630, 2, '#07070f')
    neon_bg(s, step=44)
    # الهاتف يمينًا (مقصوص من الأسفل)
    scr = render_home(390, 780, k=0.86, install=False)
    ph = phone_frame(scr, bezel=0.05, pad_side=0.06, radius=0.13)
    px, py = 772, 52
    s.glow(px + ph.w / 2, py + 300, 250, 300, '#7c3aed', 0.5, blur=70)
    s.img.alpha_composite(ph.img, (int(px * s.k), int(py * s.k)))
    # بطاقات عائمة حول الهاتف
    float_tile(s, 790, 148, 74, 'pubg')
    float_tile(s, 1152, 322, 88, 'steam')
    float_tile(s, 778, 372, 64, 'psn')
    # بطاقة «تم التسليم» عائمة
    glass_card(s, 626, 486, 962, 562, r=20)
    s.grad_rrect((922, 498, 950, 526), 9, [(0, '#22c55e'), (1, '#0d9488')], angle=135)
    icon_check(s, 936, 512, 14, fill='#ffffff', width=2.6)
    s.t((908, 505), 'تم التسليم فورًا', 'black', 19, fill='#ffffff', anchor='rm', dir='rtl')
    s.t((908, 531), 'بطاقة ستيم 10$ — الكود جاهز في طلباتك', 'reg', 14.5, fill='#c3cbea', anchor='rm', dir='rtl')

    # ===== المحتوى النصي (يمينه عند x=rx) =====
    rx = 734
    # الشعار + الاسم
    lg = brand_logo(int(74 * s.k))
    s.img.alpha_composite(lg, (int((rx - 74) * s.k), int(46 * s.k)))
    s.gt((rx - 74 - 16, 83), 'PROGAMING', 'black', 60, STOPS_TEXT, anchor='rm', dir='ltr', shadow=(0, 5, 10, 150))
    # العنوان الكبير
    s.t((rx, 176), 'اشحن ألعابك المفضلة', 'black', 57, fill='#ffffff', anchor='rm', dir='rtl')
    t2 = 'بضغطة واحدة'
    tw, _ = s.m(t2, 'black', 76)
    s.gt((rx, 252), t2, 'black', 76, STOPS_TEXT, anchor='rm', dir='rtl', shadow=(0, 8, 16, 170))
    bx = rx - tw - 42
    s.glow(bx, 252, 34, 34, '#f59e0b', 0.6, blur=16)
    icon_bolt(s, bx, 252, 60, fill='#fbbf24')
    # الوصف
    s.t((rx, 318), 'بطاقات ستيم وببجي موبايل وإكس بوكس وبلايستيشن وبطاقات رقمية', 'bold', 21, fill='#dbe3ff', anchor='rm', dir='rtl')
    s.t((rx, 349), 'أسعار بالدينار الليبي — محفظة ذكية — شحن آمن', 'reg', 21, fill='#9aa4c7', anchor='rm', dir='rtl')
    # شرائح المزايا
    y = 382
    chips = [('تسليم أكواد فوري', icon_bolt, '#86efac', (34, 197, 94, 30), (34, 197, 94, 95)),
             ('خصم تلقائي من المحفظة', icon_wallet, '#e9d5ff', (124, 58, 237, 56), (124, 58, 237, 135)),
             ('دفع آمن عبر المدار وليبيانا', icon_shield, '#a5f3fc', (6, 182, 212, 36), (6, 182, 212, 105))]
    cx = rx
    for text, ic, fg, bg, brd in chips:
        tw, _ = s.m(text, 'bold', 17)
        w = tw + 12 * 2 + 17 + 6
        if cx - w < 24:
            break
        box = (cx - w, y, cx, y + 42)
        s.rrect(box, 21, fill=bg, outline=brd, width=1.2)
        if ic is icon_wallet:
            ic(s, cx - 12 - 8.5, y + 21, 17, fill=fg, hole='#221a4f')
        else:
            ic(s, cx - 12 - 8.5, y + 21, 17, fill=fg)
        s.t((cx - 12 - 23, y + 21), text, 'bold', 17, fill=fg, anchor='rm', dir='rtl')
        cx -= w + 8
    # سطر PWA
    ic_download(s, rx - 9, 460, 20, fill='#67e8f9')
    s.t((rx - 28, 460), 'يُثبَّت كتطبيق على هاتفك مباشرةً — بدون متجر تطبيقات', 'bold', 18, fill='#a5f3fc', anchor='rm', dir='rtl')
    # سطر ثقة سفلي
    pw, _ = spill(s, 28, 582, 'متجر ليبي 100%', 'black', 15.5, fg='#ffffff', grad=STOPS_PINK, align='left', padx=16, pady=8, h=40)
    s.t((28 + pw + 14, 602), 'أسعار بالدينار الليبي • بدون رسوم مخفية', 'bold', 16.5, fill='#8f99bd', anchor='lm', dir='rtl')

    out = s.img.resize((1200, 630), Image.LANCZOS)
    out.convert('RGB').save(os.path.join(PUB, 'promo-cover.png'), 'PNG', optimize=True)
    out.convert('RGB').save(os.path.join(MEDIA, 'promo-cover.png'), 'PNG', optimize=True)
    out.convert('RGB').save(os.path.join(PREV, 'prev-cover.png'), 'PNG')


# ============================== 2) ستوري 1080×1920 ==============================

def build_story():
    s = SArt(540, 960, 2, '#07070f')
    neon_bg(s, step=40)
    # ترويسة العلامة في الوسط
    tw, _ = s.m('PROGAMING', 'black', 54, dir='ltr')
    total = 64 + 14 + tw
    x0 = (540 - total) / 2
    lg = brand_logo(int(64 * s.k))
    s.img.alpha_composite(lg, (int(x0 * s.k), int(48 * s.k)))
    s.gt((x0 + 64 + 14, 80), 'PROGAMING', 'black', 54, STOPS_TEXT, anchor='lm', dir='ltr', shadow=(0, 5, 10, 150))
    # شريحة علوية
    spill(s, 270, 126, 'متجر ليبي — شحن ألعاب فوري', 'bold', 16, fg='#e9d5ff', bg=(124, 58, 237, 50), border=(124, 58, 237, 130),
          icon=icon_bolt, icon_col='#f9a8d4', align='center', padx=18, pady=8, h=38)
    # العنوان (ضبط تلقائي للحجم ليتّسع داخل العرض)
    def fit(text, weight, start, max_w=500):
        size = start
        while size > 20:
            tw, _ = s.m(text, weight, size)
            if tw <= max_w:
                break
            size -= 1
        return size, tw

    h1 = 'اشحن ألعابك المفضلة'
    fs1, _ = fit(h1, 'black', 50, 506)
    s.t((270, 198), h1, 'black', fs1, fill='#ffffff', anchor='mm', dir='rtl')
    t2 = 'بضغطة واحدة'
    fs2, tw2 = fit(t2, 'black', 68, 410)
    rx2 = 508
    s.gt((rx2, 264), t2, 'black', fs2, STOPS_TEXT, anchor='rm', dir='rtl', shadow=(0, 8, 16, 170))
    bx = rx2 - tw2 - 34
    s.glow(bx, 264, 26, 26, '#f59e0b', 0.6, blur=13)
    icon_bolt(s, bx, 264, 48, fill='#fbbf24')
    s.t((270, 322), 'ستيم • ببجي موبايل • إكس بوكس • بلايستيشن', 'bold', 19.5, fill='#dbe3ff', anchor='mm', dir='rtl')
    s.t((270, 350), 'بأسعار بالدينار الليبي وتسليم فوري', 'reg', 18.5, fill='#9aa4c7', anchor='mm', dir='rtl')
    # الهاتف (في المنتصف)
    scr = render_home(390, 800, k=0.69, install=False)
    ph = phone_frame(scr, bezel=0.05, pad_side=0.06, radius=0.13)
    py = 368
    s.glow(270, py + 250, 190, 240, '#7c3aed', 0.5, blur=64)
    s.img.alpha_composite(ph.img, (int((270 - ph.w / 2 / s.k) * s.k), int(py * s.k)))
    # شريط مزايا صغير أسفل الهاتف
    glass_card(s, 108, 742, 432, 832, r=22)
    feats = [(360, icon_bolt, '#86efac', (34, 197, 94, 46), 'تسليم فوري'), (270, icon_wallet, '#c4b5fd', (124, 58, 237, 60), 'محفظة ذكية'), (180, ic_download, '#67e8f9', (6, 182, 212, 46), 'تطبيق PWA')]
    for cxf, ic, col, bgc, lab in feats:
        s.ellipse((cxf - 19, 752, cxf + 19, 790), fill=bgc)
        if ic is icon_wallet:
            icon_wallet(s, cxf, 771, 18, fill=col, hole='#1c1640')
        else:
            ic(s, cxf, 771, 19, fill=col)
        s.t((cxf, 810), lab, 'bold', 13.5, fill='#e9edff', anchor='mm', dir='rtl')
    s.line([(315, 752), (315, 822)], fill=(255, 255, 255, 22), width=1)
    s.line([(225, 752), (225, 822)], fill=(255, 255, 255, 22), width=1)
    # بطاقات عائمة
    float_tile(s, 44, 492, 72, 'pubg')
    float_tile(s, 496, 560, 82, 'steam')
    float_tile(s, 50, 640, 56, 'psn')
    # شرائح سفلية فوق طرفي الهاتف
    spill(s, 20, 896, 'تسليم أكواد فوري', 'black', 14, fg='#bbf7d0', bg=(9, 26, 18, 240), border=(34, 197, 94, 120), icon=icon_bolt, icon_col='#86efac', align='left', padx=13, pady=8, h=38)
    spill(s, 520, 862, 'ادفع بالمحفظة', 'black', 14, fg='#e9d5ff', bg=(20, 13, 44, 240), border=(124, 58, 237, 150), icon=icon_wallet, icon_col='#c4b5fd', align='right', padx=13, pady=8, h=38)
    out = s.img.resize((1080, 1920), Image.LANCZOS)
    out.convert('RGB').save(os.path.join(MEDIA, 'promo-story.png'), 'PNG', optimize=True)
    out.convert('RGB').resize((540, 960), Image.LANCZOS).save(os.path.join(PREV, 'prev-story.png'), 'PNG')


# ============================== 3) لوحة «من داخل التطبيق» 1760×1120 ==============================

def build_interior():
    s = SArt(880, 600, 2, '#07070f')
    neon_bg(s, step=40)
    # العنوان يمينًا
    rx = 860
    spill(s, rx, 22, 'من داخل التطبيق', 'black', 15, fg='#ffffff', grad=STOPS_PINK, align='right', padx=18, pady=7, h=36)
    s.t((rx, 88), 'شوف متجرك من الداخل', 'black', 42, fill='#ffffff', anchor='rm', dir='rtl')
    s.t((rx, 126), 'الرئيسية، المحفظة، ولوحة تحكم كاملة للمالك — نفس ما يظهر على هاتف العميل والمالك', 'reg', 17.5, fill='#c3cbea', anchor='rm', dir='rtl')
    # شريحتان يسارًا أعلى
    spill(s, 20, 26, 'عربي RTL 100%', 'bold', 15, fg='#a5f3fc', bg=(6, 182, 212, 30), border=(6, 182, 212, 105), align='left', padx=14, pady=7, h=34)
    spill(s, 20, 68, 'PWA — يُثبَّت كتطبيق', 'bold', 15, fg='#e9d5ff', bg=(124, 58, 237, 46), border=(124, 58, 237, 125), icon=ic_download, icon_col='#c4b5fd', align='left', padx=14, pady=7, h=34)
    # ثلاث هواتف بأحجام مناسبة (k يُحسب بدلالة العرض النهائي 2×)
    def place(screen, cx, top):
        ph = phone_frame(screen, bezel=0.05, pad_side=0.06, radius=0.13)
        x_raw = int(cx * s.k - ph.w / 2)
        s.img.alpha_composite(ph.img, (x_raw, int(top * s.k)))
        return ph.w / s.k, ph.h / s.k

    # توهّجات خلف الهواتف
    s.glow(440, 360, 170, 210, '#7c3aed', 0.5, blur=64)
    s.glow(196, 400, 120, 170, '#06b6d4', 0.32, blur=56)
    s.glow(684, 400, 120, 170, '#ec4899', 0.30, blur=56)
    scr_w = render_wallet_compact(390, 770, k=0.78)
    scr_a = render_admin_compact(390, 770, k=0.78)
    scr_h = render_home(390, 800, k=0.86, install=False)
    place(scr_w, 196, 190)
    place(scr_a, 684, 190)
    place(scr_h, 440, 146)
    # بطاقات عائمة بين الهواتف
    float_tile(s, 311, 212, 56, 'pubg')
    float_tile(s, 578, 250, 58, 'steam')
    float_tile(s, 566, 512, 46, 'psn')
    float_tile(s, 308, 506, 48, 'xbox')
    out = s.img.resize((1760, 1200), Image.LANCZOS)
    out.convert('RGB').save(os.path.join(MEDIA, 'app-interior.png'), 'PNG', optimize=True)
    out.convert('RGB').resize((880, 600), Image.LANCZOS).save(os.path.join(PREV, 'prev-interior.png'), 'PNG')


# ============================== 4) صورة البطل داخل الرئيسية (خلفية شفافة) ==============================

def build_hero():
    a = Art(640, 560, (0, 0, 0, 0))
    # توهّجات خلفية هادئة
    a.glow(470, 300, 130, 210, '#7c3aed', 0.60, blur=78)
    a.glow(420, 470, 130, 100, '#06b6d4', 0.34, blur=62)
    a.glow(140, 160, 100, 100, '#a855f7', 0.42, blur=56)
    a.glow(150, 420, 120, 110, '#06b6d4', 0.26, blur=56)
    scr = render_home(390, 780, k=0.63, install=False)
    ph = phone_frame(scr, bezel=0.05, pad_side=0.055, radius=0.13)
    px, py = 326, 9
    # ظل ناعم خلف الهاتف
    a.glow(px + ph.w / 2, py + ph.h / 2 + 12, 130, 250, '#000000', 0.45, blur=40)
    a.img.alpha_composite(ph.img, (px, py))
    s = SArt(640, 560, 1.0, (0, 0, 0, 0))
    s.img = a.img  # نفس اللوحة
    for key, cx, cy, size in (('pubg', 92, 100, 88), ('xbox', 54, 248, 68), ('steam', 176, 236, 94), ('psn', 58, 386, 58)):
        cols, txt, lab = brand_style(key)
        brand_tile_s(s, cx, cy, size, lab, cols[0], cols[1], fsize=size * (0.25 if len(lab) > 4 else 0.28), text_col=txt, glow=cols[0])
    # بطاقة «تم التسليم» عائمة يسار أسفل
    glass_card(s, 98, 466, 322, 534, r=18)
    s.grad_rrect((292, 478, 318, 504), 8, [(0, '#22c55e'), (1, '#0d9488')], angle=135)
    icon_check(s, 305, 491, 13, fill='#ffffff', width=2.4)
    s.t((280, 486), 'تم التسليم فورًا', 'black', 17, fill='#ffffff', anchor='rm', dir='rtl')
    s.t((280, 510), 'بطاقة ستيم 10$ — الكود جاهز', 'reg', 12.5, fill='#c3cbea', anchor='rm', dir='rtl')
    s.img.save(os.path.join(PUB, 'hero-art.png'), 'PNG', optimize=True)
    s.img.resize((640, 560), Image.LANCZOS).save(os.path.join(PREV, 'prev-hero.png'), 'PNG')


# ============================== 5) لقطات الداخل 720×1280 ==============================

def build_screens():
    k = 720 / 390
    hl = 1280 / k
    home = render_home(390, hl, k=k, install=False, shot=True)
    home.img.convert('RGB').save(os.path.join(PUB, 'screen-home.png'), 'PNG', optimize=True)
    home.img.convert('RGB').save(os.path.join(MEDIA, 'app-home.png'), 'PNG', optimize=True)
    wal = render_wallet_compact(390, hl, k=k)
    wal.img.convert('RGB').save(os.path.join(PUB, 'screen-wallet.png'), 'PNG', optimize=True)
    wal.img.convert('RGB').save(os.path.join(MEDIA, 'app-wallet.png'), 'PNG', optimize=True)
    adm = render_admin_compact(390, hl, k=k)
    adm.img.convert('RGB').save(os.path.join(MEDIA, 'app-admin.png'), 'PNG', optimize=True)
    for nm, sc in (('home', home), ('wallet', wal), ('admin', adm)):
        sc.img.convert('RGB').resize((540, 960), Image.LANCZOS).save(os.path.join(TMP, 'pgimg', f'prev-scr-{nm}.png'), 'PNG')


if __name__ == '__main__':
    which = sys.argv[1:] or ['screens', 'hero', 'cover', 'story', 'interior']
    fns = {'screens': build_screens, 'hero': build_hero, 'cover': build_cover, 'story': build_story, 'interior': build_interior}
    for w in which:
        print('building', w, flush=True)
        fns[w]()
    print('done')

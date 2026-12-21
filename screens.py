# -*- coding: utf-8 -*-
"""شاشات داخل التطبيق: الرئيسية، المحفظة، لوحة التحكم (محاكاة أمينة لواجهة PROGAMING)."""
import math
from PIL import Image
from lib import *
from phone import *

PRODUCTS = [
    dict(cat='ستيم', brand='steam', name='بطاقة ستيم 10$', price='38.000', badge='الأكثر مبيعًا', stock='متوفر', tone='green'),
    dict(cat='ببجي موبايل', brand='pubg', name='660 شدة ببجي موبايل', price='42.000', badge='', stock='متوفر', tone='green'),
    dict(cat='إكس بوكس', brand='xbox', name='Game Pass Ultimate — شهر', price='95.000', badge='', stock='متوفر', tone='green'),
    dict(cat='بلايستيشن', brand='psn', name='بطاقة PSN 50$', price='190.000', badge='جديد', stock='كمية محدودة', tone='amber'),
]


# ============================== بطاقة منتج ==============================

def product_card(s, x, y, w, h, p):
    tile_cols, tile_txt, tile_label = brand_style(p['brand'])
    # جسم البطاقة
    s.rrect((x, y, x + w, y + h), 17, fill='#15152d', outline=(255, 255, 255, 22), width=1, shadow=(0, 8, 14, 70))
    mh = h * 0.52
    # منطقة الصورة
    s.rrect((x + 1, y + 1, x + w - 1, y + mh), 16, fill=mix(tile_cols[1], '#15152d', 0.55))
    s.rrect((x + 1, y + mh - 16, x + w - 1, y + mh + 1), 0, fill=mix(tile_cols[1], '#15152d', 0.55))
    # تدرّج لوني علوي داخل منطقة الصورة (قصّ يدوي داخل مستطيل مستدير)
    gx, gy = x + w * 0.5, y + mh * 0.52
    s.glow(gx, gy, w * 0.42, mh * 0.42, tile_cols[0], 0.55, blur=w * 0.16)
    # مربّع العلامة
    ts = min(w * 0.40, mh * 0.62)
    brand_tile_s(s, gx, gy, ts, tile_label, tile_cols[0], tile_cols[1], fsize=ts * (0.25 if len(tile_label) > 4 else 0.29), text_col=tile_txt)
    # شارة (أعلى يمين)
    if p['badge']:
        bw, bh = spill(s, x + w - 8, y + 8, p['badge'], 'black', 8, fg='#fff', grad=[(0, '#ec4899'), (1, '#f59e0b')], align='right', padx=7, pady=3.4)
    # حالة المخزون (أعلى يسار؟ أسفل يمين الصورة)
    tone = p['tone']
    col = '#86efac' if tone == 'green' else '#fcd34d'
    bgc = (34, 197, 94, 40) if tone == 'green' else (245, 158, 11, 40)
    brd = (34, 197, 94, 95) if tone == 'green' else (245, 158, 11, 95)
    spill(s, x + w - 8, y + mh - 25, p['stock'], 'bold', 8.5, fg=col, bg=bgc, border=brd, padx=7, pady=3.4, h=20)
    # الجسم
    by = y + mh + 10
    s.t((x + w - 11, by + 6), f"{p['cat']}", 'reg', 9.5, fill='#9aa4c7', anchor='rm', dir='rtl')
    # نقطة لون القسم يسار النص
    cw, _ = s.m(p['cat'], 'reg', 9.5)
    s.ellipse((x + w - 11 - cw - 11, by + 2.5, x + w - 11 - cw - 4, by + 9.5), fill=tile_cols[0])
    s.t((x + w - 11, by + 22), p['name'], 'bold', 12, fill='#f1f5ff', anchor='rm', dir='rtl')
    # السعر + زر
    fy = y + h - 27
    pw, _ = s.m(p['price'], 'black', 15, dir='rtl')
    s.gt((x + w - 11, fy), p['price'], 'black', 15, [(0, '#c4b5fd'), (0.6, '#67e8f9'), (1, '#f9a8d4')], anchor='rm', dir='rtl')
    s.t((x + w - 11 - pw - 4, fy + 1.5), 'د.ل', 'bold', 9, fill='#9aa4c7', anchor='rm', dir='rtl')
    s.t((x + 11, fy + 1), 'اشترِ الآن', 'bold', 9.5, fill='#67e8f9', anchor='lm', dir='rtl')


# ============================== الرئيسية ==============================

def render_home(wl=390, hl=820, k=1.3, install=True, signed_in=True, nav=True, shot=False):
    s = SArt(wl, hl, k, '#07070f')
    screen_bg(s)
    status_bar(s)
    y = topbar(s, signed_in=signed_in, y=34)
    if install:
        y = install_bar(s, y)
    y = announce(s, y)
    # ----- البطل -----
    hx0, hx1, hy0 = 14, wl - 14, y + (7 if shot else 12)
    hh = 152 if shot else 176
    s.grad_rrect((hx0, hy0, hx1, hy0 + hh), 24, [(0, '#1c1546'), (0.55, '#0e0f26'), (1, '#0a1224')], angle=150,
                 outline=(124, 58, 237, 95), width=1, shadow=(0, 14, 24, 90))
    s.glow(hx1 - 30, hy0 + 16, 120, 70, '#ec4899', 0.30, blur=42)
    s.glow(hx0 + 40, hy0 + hh - 10, 120, 80, '#06b6d4', 0.26, blur=42)
    px = hx1 - 16
    spill(s, px, hy0 + 12, 'متجر ليبي — شحن ألعاب فوري', 'bold', 9.5, fg='#e9d5ff', bg=(124, 58, 237, 40), border=(124, 58, 237, 110),
          icon=icon_bolt, icon_col='#f9a8d4', align='right', padx=10, pady=4.6)
    if shot:
        s.t((px, hy0 + 48), 'اشحن ألعابك المفضلة', 'black', 21.5, fill='#ffffff', anchor='rm', dir='rtl')
        s.gt((px, hy0 + 75), 'بضغطة واحدة', 'black', 23.5, [(0, '#c4b5fd'), (0.6, '#67e8f9'), (1, '#f9a8d4')], anchor='rm', dir='rtl')
        s.t((px, hy0 + 98), 'ستيم • ببجي موبايل • إكس بوكس وبلايستيشن بأسعار الدينار الليبي', 'reg', 9.8, fill='#c3cbea', anchor='rm', dir='rtl')
        by = hy0 + hh - 40
        bs = 10.5
        bh = 31
        pad = 11
    else:
        s.t((px, hy0 + 50), 'اشحن ألعابك المفضلة', 'black', 23, fill='#ffffff', anchor='rm', dir='rtl')
        s.gt((px, hy0 + 80), 'بضغطة واحدة', 'black', 25, [(0, '#c4b5fd'), (0.6, '#67e8f9'), (1, '#f9a8d4')], anchor='rm', dir='rtl')
        s.t((px, hy0 + 109), 'ستيم • ببجي موبايل • إكس بوكس • بلايستيشن', 'reg', 10.5, fill='#c3cbea', anchor='rm', dir='rtl')
        s.t((px, hy0 + 124), 'بأسعار بالدينار الليبي وتسليم فوري.', 'reg', 10.5, fill='#c3cbea', anchor='rm', dir='rtl')
        by = hy0 + hh - 46
        bs = 11.5
        bh = 33
        pad = 13
    # الأزرار
    w1, _ = spill(s, px, by, 'تسوّق الآن', 'black', bs, fg='#fff', grad=[(0, '#7c3aed'), (1, '#06b6d4')], icon=icon_grid, align='right', padx=pad, pady=7.5, h=bh)
    t2, _ = s.m('شحن المحفظة', 'bold', bs - 0.5)
    w2 = t2 + 12 + 14 + 6 + 12
    x2 = px - w1 - 8 - w2
    s.rrect((x2, by, x2 + w2, by + bh), 12, fill=(124, 58, 237, 46), outline=(124, 58, 237, 115), width=1)
    icon_wallet(s, x2 + w2 - 12 - 7, by + bh / 2, 14, fill='#e4ddff', hole='#2a2160')
    s.t((x2 + w2 - 12 - 15 - 6, by + bh / 2), 'شحن المحفظة', 'bold', bs - 0.5, fill='#e4ddff', anchor='rm', dir='rtl')
    # ركيزة ثقة أعلى يسار البطل
    spill(s, hx0 + 14, hy0 + (9 if shot else 12), 'تسليم فوري', 'bold', 8.5, fg='#bbf7d0', bg=(34, 197, 94, 28), border=(34, 197, 94, 85), icon=icon_bolt, icon_col='#86efac', align='left', padx=8, pady=3.4, h=22)
    # بطاقات ألعاب صغيرة يسار أسفل البطل (لا تلامس النص)
    if x2 - hx0 > 92:
        row_y = by + bh / 2
        for key, off, tsz in (('psn', 20, 22), ('pubg', 52, 26), ('steam', 86, 28)):
            cols, txt, lab = brand_style(key)
            brand_tile_s(s, hx0 + off, row_y, tsz, lab, cols[0], cols[1], fsize=tsz * 0.26, text_col=txt, glow=None, border=None)
    # ----- شريط الأقسام -----
    y = hy0 + hh + (7 if shot else 10)
    chh = 28 if shot else 30
    cx = wl - 14
    chips = [('الكل', '13', True), ('ستيم', '4', False), ('ببجي موبايل', '2', False), ('إكس بوكس', '3', False), ('بلايستيشن', '2', False)]
    for name, cnt, active in chips:
        tw, _ = s.m(name, 'bold' if active else 'reg', 10.5)
        cw2, _ = s.m(cnt, 'bold', 8.5)
        cwid = tw + cw2 + 34
        if cx - cwid < 10:
            break
        box = (cx - cwid, y, cx, y + chh)
        if active:
            s.grad_rrect(box, chh / 2, [(0, (124, 58, 237, 120)), (1, (6, 182, 212, 80))], angle=135, outline=(168, 85, 247, 190), width=1)
            tc = '#ffffff'
        else:
            s.rrect(box, chh / 2, fill=(255, 255, 255, 9), outline=(255, 255, 255, 26), width=1)
            tc = '#c3cbea'
        s.t((cx - 11, y + chh / 2), name, 'bold' if active else 'reg', 10.5, fill=tc, anchor='rm', dir='rtl')
        py0 = y + chh / 2 - 8.5
        s.rrect((cx - 11 - tw - 6 - cw2 - 10, py0, cx - 11 - tw - 6 + 2, py0 + 17), 8.5, fill=(255, 255, 255, 22))
        s.t((cx - 11 - tw - 6 - cw2 / 2 - 4, y + chh / 2), cnt, 'bold', 8.5, fill='#c4b5fd' if active else '#9aa4c7', anchor='mm', dir='ltr')
        cx -= cwid + 7
    # ----- البحث -----
    y += chh + (7 if shot else 10)
    sh_ = 36 if shot else 39
    s.rrect((14, y, wl - 14, y + sh_), 14, fill=(23, 23, 47, 235), outline=(255, 255, 255, 30), width=1)
    icon_search(s, wl - 14 - 22, y + sh_ / 2, 17, fill='#9aa4c7')
    s.t((wl - 14 - 42, y + sh_ / 2), 'ابحث عن بطاقة، شدات، اشتراك…', 'reg', 11, fill='#8f99bd', anchor='rm', dir='rtl')
    # ----- عنوان المنتجات -----
    y += sh_ + (9 if shot else 11)
    icon_gift(s, wl - 14 - 10, y + 10, 18, fill='#c4b5fd', hole='#07070f')
    s.t((wl - 14 - 26, y + 10), 'المنتجات', 'black', 16, fill='#ffffff', anchor='rm', dir='rtl')
    s.t((14, y + 10), '13 منتجًا', 'reg', 10.5, fill='#9aa4c7', anchor='lm', dir='rtl')
    # ----- الشبكة -----
    y += 24 if shot else 26
    gx0, gx1, gap = 14, wl - 14, 10
    cw = (gx1 - gx0 - gap) / 2
    ch = 192 if shot else 186
    for i, p in enumerate(PRODUCTS):
        col = i % 2
        row = i // 2
        x = gx1 - cw - col * (cw + gap)
        product_card(s, x, y + row * (ch + gap), cw, ch, p)
    if nav:
        bottom_nav(s, active='home', staff=True)
    return s


# ============================== المحفظة ==============================

def render_wallet(wl=390, hl=820, k=1.3):
    s = SArt(wl, hl, k, '#07070f')
    screen_bg(s)
    status_bar(s)
    y = topbar(s, signed_in=True, y=34)
    y = announce(s, y, 'اسحب أرباحك أو اشحن رصيدك عبر المدار وليبيانا أو البطاقة')
    # عنوان الصفحة
    y += 16
    icon_wallet(s, wl - 14 - 11, y + 12, 21, fill='#c4b5fd', hole='#0e0e22')
    s.t((wl - 14 - 28, y + 12), 'المحفظة', 'black', 22, fill='#ffffff', anchor='rm', dir='rtl')
    spill(s, 14, y + 1, 'تحديث', 'bold', 10, fg='#f1f5ff', bg=(255, 255, 255, 12), border=(255, 255, 255, 38), align='left', padx=11, pady=5.5, h=28)
    # بطاقة الرصيد
    y += 44
    bh = 146
    s.grad_rrect((14, y, wl - 14, y + bh), 24, [(0, '#5b21b6'), (0.5, '#3b1d8f'), (1, '#0e7490')], angle=140, shadow=(0, 14, 26, 100))
    s.glow(wl - 70, y + 24, 110, 70, '#ec4899', 0.34, blur=40)
    s.glow(60, y + bh - 10, 110, 70, '#22d3ee', 0.35, blur=40)
    s.rrect((wl - 14 - 176, y + 16, wl - 14 - 110, y + 22), 3, fill=(255, 255, 255, 46))
    s.t((wl - 30, y + 36), 'الرصيد الحالي', 'bold', 11.5, fill='#e4ddff', anchor='rm', dir='rtl')
    nw, _ = s.m('38.500', 'black', 36, dir='ltr')
    s.t((wl - 30, y + 66), '38.500', 'black', 36, fill='#ffffff', anchor='rm', dir='ltr')
    s.t((wl - 38 - nw, y + 72), 'د.ل', 'black', 16, fill='#e9d5ff', anchor='rm', dir='rtl')
    s.t((wl - 30, y + 92), 'متاح للشراء والسحب الفوري', 'reg', 10, fill='#d8d0ff', anchor='rm', dir='rtl')
    # أيقونة محفظة كبيرة شفافة يسار البطاقة
    s.ellipse((38, y + 36, 122, y + 120), fill=(255, 255, 255, 24), outline=(255, 255, 255, 60), width=1.5)
    icon_wallet(s, 80, y + 78, 46, fill='#ffffff', hole='#2a2b8f')
    # أزرار البطاقة
    by = y + bh - 40
    spill(s, wl - 30, by, 'شحن الرصيد', 'black', 11.5, fg='#3b1d8f', bg='#ffffff', icon=ic_plus, icon_col='#3b1d8f', align='right', padx=13, pady=7.5, h=32)
    s.rrect((wl - 30 - 112 - 8 - 86, by, wl - 30 - 112 - 8, by + 32), 12, fill=(255, 255, 255, 36), outline=(255, 255, 255, 90), width=1)
    s.t((wl - 30 - 112 - 8 - 43, by + 16), 'سحب', 'black', 11.5, fill='#ffffff', anchor='mm', dir='rtl')
    # التبويبات
    y += bh + 14
    tabs = [('شحن الرصيد', True), ('سحب', False), ('السجل', False)]
    s.rrect((14, y, wl - 14, y + 38), 14, fill=(17, 17, 36, 235), outline=(255, 255, 255, 20), width=1)
    tw = (wl - 28 - 8) / 3
    for i, (t, active) in enumerate(tabs):
        tx1 = wl - 14 - 4 - i * tw
        tx0 = tx1 - tw
        if active:
            s.grad_rrect((tx0 + 2, y + 4, tx1 - 2, y + 34), 11, [(0, '#7c3aed'), (1, '#06b6d4')], angle=135, shadow=(0, 4, 8, 70))
        s.t(((tx0 + tx1) / 2, y + 19), t, 'black' if active else 'reg', 11.5, fill='#ffffff' if active else '#c3cbea', anchor='mm', dir='rtl')
    # طرق الشحن
    y += 50
    s.t((wl - 14, y + 8), 'اختر طريقة الشحن', 'black', 14.5, fill='#ffffff', anchor='rm', dir='rtl')
    y += 22
    methods = [
        ('المدار', 'حوالة مصرفية محلية — أرفق رقم العملية', 'فوري', [(0, '#0ea5e9'), (1, '#0f766e')], 'M'),
        ('ليبيانا', 'تحويل رصيد ليبيانا — أرفق رقم العملية', 'فوري', [(0, '#f59e0b'), (1, '#dc2626')], 'L'),
        ('بطاقة مصرفية', 'دفع مستضاف آمن عبر DPay', 'DPay', [(0, '#7c3aed'), (1, '#ec4899')], 'D'),
    ]
    for i, (name, desc, tag, cols, letter) in enumerate(methods):
        sel = i == 0
        mh = 58
        s.rrect((14, y, wl - 14, y + mh), 16, fill=(23, 23, 47, 235) if not sel else (124, 58, 237, 42),
                outline=(168, 85, 247, 170) if sel else (255, 255, 255, 24), width=1.4 if sel else 1)
        # مربع الأيقونة يمينًا
        ix1 = wl - 14 - 12
        s.grad_rrect((ix1 - 38, y + 11, ix1, y + 47), 12, cols, angle=135)
        s.t(((ix1 - 19), y + 28), letter, 'black', 17, fill='#ffffff', anchor='mm', dir='ltr')
        s.t((ix1 - 48, y + 21), name, 'black', 13, fill='#ffffff', anchor='rm', dir='rtl')
        s.t((ix1 - 48, y + 39), desc, 'reg', 9.8, fill='#9aa4c7', anchor='rm', dir='rtl')
        pw, _ = spill(s, 14 + 12, y + 17, tag, 'black', 9, fg='#ffffff' if sel else '#e4ddff', bg=(124, 58, 237, 110) if sel else (255, 255, 255, 16), align='left', padx=9, pady=4.5, h=22)
        if sel:
            # علامة اختيار صغيرة بعد شارة «فوري»
            ckx = 14 + 12 + pw + 16
            s.ellipse((ckx - 9, y + mh / 2 - 9, ckx + 9, y + mh / 2 + 9), fill=(124, 58, 237, 255))
            icon_check(s, ckx, y + mh / 2, 9, fill='#ffffff', width=2.2)
        y += mh + 8
    # المبلغ + متابعة
    y += 4
    s.rrect((14, y, wl - 14, y + 42), 13, fill=(23, 23, 47, 235), outline=(255, 255, 255, 30), width=1)
    s.t((wl - 28, y + 21), '20.00', 'black', 15, fill='#ffffff', anchor='rm', dir='ltr')
    s.t((28, y + 21), 'المبلغ بالدينار الليبي', 'reg', 10, fill='#9aa4c7', anchor='lm', dir='rtl')
    # شرائح المبالغ السريعة
    y += 50
    cx = 14
    for amt, active in (('10', False), ('20', True), ('50', False), ('100', False)):
        w, _ = spill(s, cx, y, amt, 'bold', 10.5, fg='#ffffff' if active else '#c3cbea',
                     grad=[(0, '#7c3aed'), (1, '#06b6d4')] if active else None, bg=(255, 255, 255, 9),
                     border=None if active else (255, 255, 255, 26), align='left', padx=13, pady=5.5, h=29)
        cx += w + 7
    # ملاحظة أمان
    y += 42
    s.rrect((14, y, wl - 14, y + 40), 12, fill=(6, 182, 212, 22), outline=(6, 182, 212, 75), width=1)
    icon_shield(s, wl - 14 - 22, y + 20, 16, fill='#67e8f9', inner='#0b2b33')
    s.t((wl - 14 - 38, y + 20), 'لا نجمع بيانات بطاقتك — الدفع عبر صفحة DPay المستضافة', 'bold', 10.2, fill='#cffafe', anchor='rm', dir='rtl')
    # آخر العمليات
    y += 54
    ic_orders(s, wl - 14 - 10, y + 8, 16, fill='#c4b5fd')
    s.t((wl - 14 - 26, y + 8), 'آخر العمليات', 'black', 14.5, fill='#ffffff', anchor='rm', dir='rtl')
    y += 24
    txs = [('+', '+20.000 د.ل', 'شحن رصيد — المدار', 'اليوم 10:24', '#86efac', (34, 197, 94, 34)),
           ('−', '−38.000 د.ل', 'شراء: بطاقة ستيم 10$', 'أمس 21:05', '#fda4af', (244, 63, 94, 34)),
           ('+', '+50.000 د.ل', 'شحن رصيد — بطاقة DPay', 'أمس 18:40', '#86efac', (34, 197, 94, 34))]
    for sign, amt, title, when, col, bgc in txs:
        s.rrect((14, y, wl - 14, y + 54), 14, fill=(17, 17, 36, 200), outline=(255, 255, 255, 18), width=1)
        s.ellipse((wl - 14 - 12 - 32, y + 11, wl - 14 - 12, y + 43), fill=bgc)
        s.t((wl - 14 - 12 - 16, y + 27), sign, 'black', 17, fill=col, anchor='mm', dir='ltr')
        s.t((wl - 14 - 54, y + 18), title, 'bold', 11.5, fill='#f1f5ff', anchor='rm', dir='rtl')
        s.t((wl - 14 - 54, y + 36), when, 'reg', 9.5, fill='#9aa4c7', anchor='rm', dir='rtl')
        s.t((14 + 14, y + 27), amt, 'black', 12.5, fill=col, anchor='lm', dir='rtl')
        y += 60
    bottom_nav(s, active='wallet', staff=True)
    return s


# ============================== لوحة التحكم ==============================

def render_admin(wl=390, hl=820, k=1.3):
    s = SArt(wl, hl, k, '#07070f')
    screen_bg(s)
    status_bar(s)
    y = topbar(s, signed_in=True, y=34)
    y += 16
    icon_shield(s, wl - 14 - 11, y + 12, 22, fill='#f9a8d4', inner='#3b1d4f')
    s.t((wl - 14 - 29, y + 12), 'لوحة التحكم', 'black', 22, fill='#ffffff', anchor='rm', dir='rtl')
    s.t((wl - 14, y + 32), 'مسجّل الدخول: محمد — المالك', 'reg', 10, fill='#9aa4c7', anchor='rm', dir='rtl')
    spill(s, 14, y + 1, 'تحديث', 'bold', 10, fg='#f1f5ff', bg=(255, 255, 255, 12), border=(255, 255, 255, 38), align='left', padx=11, pady=5.5, h=28)
    # التبويبات
    y += 48
    tabs = [('نظرة عامة', True), ('الأقسام', False), ('المنتجات', False), ('الأكواد', False), ('الطلبات', False), ('الشحن', False)]
    cx = wl - 14
    for name, active in tabs:
        tw, _ = s.m(name, 'black' if active else 'reg', 10.5)
        cw = tw + 24
        if cx - cw < 6:
            break
        box = (cx - cw, y, cx, y + 32)
        if active:
            s.grad_rrect(box, 12, [(0, '#ec4899'), (1, '#7c3aed')], angle=135, shadow=(0, 5, 10, 80))
            tc = '#ffffff'
        else:
            s.rrect(box, 12, fill=(255, 255, 255, 9), outline=(255, 255, 255, 24), width=1)
            tc = '#c3cbea'
        s.t((cx - cw / 2, y + 16), name, 'black' if active else 'reg', 10.5, fill=tc, anchor='mm', dir='rtl')
        cx -= cw + 7
    # بطاقات الإحصائيات
    y += 44
    stats = [('إجمالي المبيعات', '1,284.000 د.ل', '#86efac', (34, 197, 94, 40), icon_wallet),
             ('مبيعات اليوم', '152.000 د.ل', '#67e8f9', (6, 182, 212, 40), icon_bolt),
             ('الطلبات', '47', '#e9d5ff', (124, 58, 237, 48), ic_orders),
             ('قيد التنفيذ', '2', '#fcd34d', (245, 158, 11, 40), icon_clock),
             ('شحن معلقة', '3', '#fcd34d', (245, 158, 11, 40), icon_wallet),
             ('أكواد متوفرة', '128', '#86efac', (34, 197, 94, 40), icon_check)]
    gx0, gx1, gap = 14, wl - 14, 9
    cw = (gx1 - gx0 - gap) / 2
    sh = 72
    for i, (label, val, col, bgc, ic) in enumerate(stats):
        col_i = i % 2
        row = i // 2
        x1 = gx1 - col_i * (cw + gap)
        x0 = x1 - cw
        yy = y + row * (sh + gap)
        s.rrect((x0, yy, x1, yy + sh), 16, fill=(21, 21, 45, 235), outline=(255, 255, 255, 22), width=1, shadow=(0, 6, 12, 60))
        s.ellipse((x1 - 11 - 30, yy + 9, x1 - 11, yy + 39), fill=bgc)
        if ic in (icon_check,):
            s.ellipse((x1 - 11 - 15 - 7, yy + 17, x1 - 11 - 15 + 7, yy + 31), fill=col)
            icon_check(s, x1 - 11 - 15, yy + 24, 9, fill='#0b2b16', width=2)
        else:
            ic(s, x1 - 11 - 15, yy + 24, 16, fill=col, hole='#1a2a2a') if ic is icon_wallet else ic(s, x1 - 11 - 15, yy + 24, 16, fill=col)
        s.t((x1 - 11 - 38, yy + 24), val, 'black', 14, fill='#ffffff', anchor='rm', dir='rtl')
        s.t((x1 - 11, yy + 53), label, 'reg', 9.8, fill='#9aa4c7', anchor='rm', dir='rtl')
    y += 3 * sh + 2 * gap + 16
    # مخزون منخفض
    icon_clock(s, wl - 14 - 9, y + 8, 16, fill='#fcd34d')
    s.t((wl - 14 - 24, y + 8), 'مخزون منخفض', 'black', 14, fill='#ffffff', anchor='rm', dir='rtl')
    spill(s, 14, y - 5, 'إدارة الأكواد', 'bold', 9.5, fg='#f1f5ff', bg=(255, 255, 255, 10), border=(255, 255, 255, 34), align='left', padx=9, pady=5, h=26)
    y += 24
    s.rrect((14, y, wl - 14, y + 56), 15, fill=(21, 21, 45, 235), outline=(255, 255, 255, 22), width=1)
    cols, txt, lab = brand_style('steam')
    brand_tile_s(s, wl - 14 - 12 - 18, y + 28, 36, lab, cols[0], cols[1], fsize=8.5, text_col=txt)
    s.t((wl - 14 - 62, y + 21), 'بطاقة ستيم 10$', 'bold', 12, fill='#ffffff', anchor='rm', dir='rtl')
    s.t((wl - 14 - 62, y + 38), '38.000 د.ل', 'reg', 10, fill='#9aa4c7', anchor='rm', dir='rtl')
    spill(s, 14 + 10, y + 15, 'باقي 3', 'bold', 9.5, fg='#fcd34d', bg=(245, 158, 11, 36), border=(245, 158, 11, 95), align='left', padx=9, pady=4.5, h=25)
    y += 74
    # أحدث الطلبات
    icon_gift(s, wl - 14 - 9, y + 8, 16, fill='#c4b5fd', hole='#07070f')
    s.t((wl - 14 - 24, y + 8), 'أحدث الطلبات', 'black', 14, fill='#ffffff', anchor='rm', dir='rtl')
    spill(s, 14, y - 5, 'عرض الكل', 'bold', 9.5, fg='#f1f5ff', bg=(255, 255, 255, 10), border=(255, 255, 255, 34), align='left', padx=9, pady=5, h=26)
    y += 24
    orders = [('بطاقة ستيم 10$ × 1', 'طلب #1042 • أحمد • اليوم 10:31', '38.000 د.ل', 'مكتمل', '#86efac', (34, 197, 94, 38), (34, 197, 94, 95)),
              ('660 شدة ببجي موبايل × 2', 'طلب #1041 • سالم • اليوم 10:18', '84.000 د.ل', 'قيد التنفيذ', '#fcd34d', (245, 158, 11, 38), (245, 158, 11, 95)),
              ('Game Pass Ultimate × 1', 'طلب #1040 • عمر • اليوم 09:52', '95.000 د.ل', 'مكتمل', '#86efac', (34, 197, 94, 38), (34, 197, 94, 95))]
    for title, sub, amt, st, col, bgc, brd in orders:
        s.rrect((14, y, wl - 14, y + 56), 15, fill=(21, 21, 45, 235), outline=(255, 255, 255, 22), width=1)
        s.t((wl - 14 - 12, y + 20), title, 'bold', 12, fill='#ffffff', anchor='rm', dir='rtl')
        s.t((wl - 14 - 12, y + 38), sub, 'reg', 9.5, fill='#9aa4c7', anchor='rm', dir='rtl')
        spill(s, 14 + 10, y + 15, st, 'bold', 9, fg=col, bg=bgc, border=brd, align='left', padx=8, pady=4, h=23)
        s.t((14 + 10, y + 42), amt, 'black', 11, fill='#e9d5ff', anchor='lm', dir='rtl')
        y += 62
    bottom_nav(s, active='admin', staff=True)
    return s

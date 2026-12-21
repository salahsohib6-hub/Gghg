# -*- coding: utf-8 -*-
"""نسخ مدمجة (720×1280) من شاشتي المحفظة ولوحة التحكم لتظهر أهم العناصر كاملة."""
from lib import *
from phone import *
from screens import brand_style, product_card


def _fmt():
    pass


def render_wallet_compact(wl=390, hl=693.33, k=720 / 390):
    s = SArt(wl, hl, k, '#07070f')
    screen_bg(s)
    status_bar(s)
    y = topbar(s, signed_in=True, y=34)
    # عنوان الصفحة
    y += 10
    icon_wallet(s, wl - 14 - 10, y + 11, 20, fill='#c4b5fd', hole='#0e0e22')
    s.t((wl - 14 - 26, y + 11), 'المحفظة', 'black', 21, fill='#ffffff', anchor='rm', dir='rtl')
    spill(s, 14, y, 'تحديث', 'bold', 10, fg='#f1f5ff', bg=(255, 255, 255, 12), border=(255, 255, 255, 38), align='left', padx=11, pady=5, h=27)
    # بطاقة الرصيد
    y += 32
    bh = 124
    s.grad_rrect((14, y, wl - 14, y + bh), 22, [(0, '#5b21b6'), (0.5, '#3b1d8f'), (1, '#0e7490')], angle=140, shadow=(0, 12, 22, 100))
    s.glow(wl - 70, y + 20, 110, 66, '#ec4899', 0.34, blur=38)
    s.glow(60, y + bh - 8, 110, 66, '#22d3ee', 0.35, blur=38)
    s.rrect((wl - 14 - 170, y + 13, wl - 14 - 106, y + 18), 3, fill=(255, 255, 255, 46))
    s.t((wl - 30, y + 31), 'الرصيد الحالي', 'bold', 11, fill='#e4ddff', anchor='rm', dir='rtl')
    nw, _ = s.m('38.500', 'black', 33, dir='ltr')
    s.t((wl - 30, y + 57), '38.500', 'black', 33, fill='#ffffff', anchor='rm', dir='ltr')
    s.t((wl - 37 - nw, y + 62), 'د.ل', 'black', 15, fill='#e9d5ff', anchor='rm', dir='rtl')
    s.t((wl - 30, y + 80), 'متاح للشراء والسحب الفوري', 'reg', 9.5, fill='#d8d0ff', anchor='rm', dir='rtl')
    s.ellipse((34, y + 30, 102, y + 98), fill=(255, 255, 255, 24), outline=(255, 255, 255, 60), width=1.5)
    icon_wallet(s, 68, y + 64, 38, fill='#ffffff', hole='#2a2b8f')
    by = y + bh - 34
    spill(s, wl - 30, by, 'شحن الرصيد', 'black', 10.5, fg='#3b1d8f', bg='#ffffff', icon=ic_plus, icon_col='#3b1d8f', align='right', padx=12, pady=6, h=28)
    s.rrect((wl - 30 - 100 - 7 - 74, by, wl - 30 - 100 - 7, by + 28), 11, fill=(255, 255, 255, 36), outline=(255, 255, 255, 90), width=1)
    s.t((wl - 30 - 100 - 7 - 37, by + 14), 'سحب', 'black', 10.5, fill='#ffffff', anchor='mm', dir='rtl')
    # التبويبات
    y += bh + 10
    th = 34
    s.rrect((14, y, wl - 14, y + th), 13, fill=(17, 17, 36, 235), outline=(255, 255, 255, 20), width=1)
    tw = (wl - 28 - 8) / 3
    for i, (t, active) in enumerate([('شحن الرصيد', True), ('سحب', False), ('السجل', False)]):
        tx1 = wl - 14 - 4 - i * tw
        tx0 = tx1 - tw
        if active:
            s.grad_rrect((tx0 + 2, y + 4, tx1 - 2, y + th - 4), 10, [(0, '#7c3aed'), (1, '#06b6d4')], angle=135, shadow=(0, 4, 8, 70))
        s.t(((tx0 + tx1) / 2, y + th / 2), t, 'black' if active else 'reg', 11, fill='#ffffff' if active else '#c3cbea', anchor='mm', dir='rtl')
    # طرق الشحن
    y += th + 12
    s.t((wl - 14, y + 8), 'اختر طريقة الشحن', 'black', 14, fill='#ffffff', anchor='rm', dir='rtl')
    s.t((14, y + 8), '3 طرق متاحة', 'reg', 10, fill='#9aa4c7', anchor='lm', dir='rtl')
    y += 21
    methods = [
        ('المدار', 'حوالة مصرفية محلية — أرفق رقم العملية', 'فوري', [(0, '#0ea5e9'), (1, '#0f766e')], 'M'),
        ('ليبيانا', 'تحويل رصيد ليبيانا — أرفق رقم العملية', 'فوري', [(0, '#f59e0b'), (1, '#dc2626')], 'L'),
        ('بطاقة مصرفية', 'دفع مستضاف آمن عبر DPay', 'DPay', [(0, '#7c3aed'), (1, '#ec4899')], 'D'),
    ]
    mh = 50
    for i, (name, desc, tag, cols, letter) in enumerate(methods):
        sel = i == 0
        s.rrect((14, y, wl - 14, y + mh), 15, fill=(23, 23, 47, 235) if not sel else (124, 58, 237, 42),
                outline=(168, 85, 247, 170) if sel else (255, 255, 255, 24), width=1.4 if sel else 1)
        ix1 = wl - 14 - 10
        s.grad_rrect((ix1 - 34, y + 8, ix1, y + 42), 11, cols, angle=135)
        s.t((ix1 - 17, y + 25), letter, 'black', 15.5, fill='#ffffff', anchor='mm', dir='ltr')
        s.t((ix1 - 43, y + 18), name, 'black', 12.5, fill='#ffffff', anchor='rm', dir='rtl')
        s.t((ix1 - 43, y + 35), desc, 'reg', 9.4, fill='#9aa4c7', anchor='rm', dir='rtl')
        pw, _ = spill(s, 24, y + 14, tag, 'black', 8.5, fg='#ffffff' if sel else '#e4ddff', bg=(124, 58, 237, 110) if sel else (255, 255, 255, 16), align='left', padx=8, pady=4, h=21)
        if sel:
            ckx = 24 + pw + 15
            s.ellipse((ckx - 8.5, y + mh / 2 - 8.5, ckx + 8.5, y + mh / 2 + 8.5), fill=(124, 58, 237, 255))
            icon_check(s, ckx, y + mh / 2, 8.5, fill='#ffffff', width=2.1)
        y += mh + 6
    # المبلغ + شرائح سريعة
    y += 4
    s.rrect((14, y, wl - 14, y + 40), 13, fill=(23, 23, 47, 235), outline=(255, 255, 255, 30), width=1)
    s.t((wl - 28, y + 20), '20.00', 'black', 15, fill='#ffffff', anchor='rm', dir='ltr')
    s.t((28, y + 20), 'المبلغ بالدينار الليبي', 'reg', 10, fill='#9aa4c7', anchor='lm', dir='rtl')
    y += 46
    cx = 14
    for amt, active in (('10', False), ('20', True), ('50', False), ('100', False), ('200', False)):
        w, _ = spill(s, cx, y, amt, 'bold', 10.5, fg='#ffffff' if active else '#c3cbea',
                     grad=[(0, '#7c3aed'), (1, '#06b6d4')] if active else None, bg=(255, 255, 255, 9),
                     border=None if active else (255, 255, 255, 26), align='left', padx=14, pady=5, h=28)
        cx += w + 7
    y += 24
    s.rrect((14, y, wl - 14, y + 36), 12, fill=(6, 182, 212, 22), outline=(6, 182, 212, 75), width=1)
    icon_shield(s, wl - 14 - 20, y + 18, 15, fill='#67e8f9', inner='#0b2b33')
    s.t((wl - 14 - 34, y + 18), 'لا نجمع بيانات بطاقتك — الدفع عبر صفحة DPay المستضافة', 'bold', 9.8, fill='#cffafe', anchor='rm', dir='rtl')
    bottom_nav(s, active='wallet', staff=True)
    return s


def render_admin_compact(wl=390, hl=693.33, k=720 / 390):
    s = SArt(wl, hl, k, '#07070f')
    screen_bg(s)
    status_bar(s)
    y = topbar(s, signed_in=True, y=34)
    y += 10
    icon_shield(s, wl - 14 - 10, y + 11, 20, fill='#f9a8d4', inner='#3b1d4f')
    s.t((wl - 14 - 26, y + 9), 'لوحة التحكم', 'black', 21, fill='#ffffff', anchor='rm', dir='rtl')
    s.t((wl - 14, y + 26), 'مسجّل الدخول: محمد — المالك', 'reg', 9.5, fill='#9aa4c7', anchor='rm', dir='rtl')
    spill(s, 14, y, 'تحديث', 'bold', 10, fg='#f1f5ff', bg=(255, 255, 255, 12), border=(255, 255, 255, 38), align='left', padx=11, pady=5, h=27)
    # التبويبات
    y += 40
    tabs = [('نظرة عامة', True), ('الأقسام', False), ('المنتجات', False), ('الأكواد', False), ('الطلبات', False)]
    cx = wl - 14
    for name, active in tabs:
        tw, _ = s.m(name, 'black' if active else 'reg', 10)
        cw = tw + 22
        if cx - cw < 6:
            break
        box = (cx - cw, y, cx, y + 29)
        if active:
            s.grad_rrect(box, 11, [(0, '#ec4899'), (1, '#7c3aed')], angle=135, shadow=(0, 5, 9, 80))
            tc = '#ffffff'
        else:
            s.rrect(box, 11, fill=(255, 255, 255, 9), outline=(255, 255, 255, 24), width=1)
            tc = '#c3cbea'
        s.t((cx - cw / 2, y + 15), name, 'black' if active else 'reg', 10, fill=tc, anchor='mm', dir='rtl')
        cx -= cw + 6
    # الإحصائيات
    y += 39
    stats = [('إجمالي المبيعات', '1,284.000 د.ل', '#86efac', (34, 197, 94, 40), 'wallet'),
             ('مبيعات اليوم', '152.000 د.ل', '#67e8f9', (6, 182, 212, 40), 'bolt'),
             ('الطلبات', '47', '#e9d5ff', (124, 58, 237, 48), 'orders'),
             ('قيد التنفيذ', '2', '#fcd34d', (245, 158, 11, 40), 'clock'),
             ('شحن معلقة', '3', '#fcd34d', (245, 158, 11, 40), 'wallet'),
             ('أكواد متوفرة', '128', '#86efac', (34, 197, 94, 40), 'check')]
    gx0, gx1, gap = 14, wl - 14, 8
    cw = (gx1 - gx0 - gap) / 2
    sh = 62
    for i, (label, val, col, bgc, kind) in enumerate(stats):
        col_i = i % 2
        row = i // 2
        x1 = gx1 - col_i * (cw + gap)
        x0 = x1 - cw
        yy = y + row * (sh + gap)
        s.rrect((x0, yy, x1, yy + sh), 15, fill=(21, 21, 45, 235), outline=(255, 255, 255, 22), width=1, shadow=(0, 5, 11, 60))
        cxi, cyi = x1 - 10 - 14, yy + 21
        s.ellipse((cxi - 14, cyi - 14, cxi + 14, cyi + 14), fill=bgc)
        if kind == 'wallet':
            icon_wallet(s, cxi, cyi, 15, fill=col, hole='#1a2a2a')
        elif kind == 'bolt':
            icon_bolt(s, cxi, cyi, 15, fill=col)
        elif kind == 'orders':
            ic_orders(s, cxi, cyi, 15, fill=col)
        elif kind == 'clock':
            icon_clock(s, cxi, cyi, 15, fill=col)
        else:
            s.ellipse((cxi - 7, cyi - 7, cxi + 7, cyi + 7), fill=col)
            icon_check(s, cxi, cyi, 9, fill='#0b2b16', width=2)
        s.t((x1 - 10 - 35, cyi), val, 'black', 13.5, fill='#ffffff', anchor='rm', dir='rtl')
        s.t((x1 - 10, yy + 46), label, 'reg', 9.5, fill='#9aa4c7', anchor='rm', dir='rtl')
    y += 3 * sh + 2 * gap + 12
    # مخزون منخفض
    icon_clock(s, wl - 14 - 9, y + 8, 15, fill='#fcd34d')
    s.t((wl - 14 - 23, y + 8), 'مخزون منخفض', 'black', 13.5, fill='#ffffff', anchor='rm', dir='rtl')
    spill(s, 14, y - 4, 'إدارة الأكواد', 'bold', 9.5, fg='#f1f5ff', bg=(255, 255, 255, 10), border=(255, 255, 255, 34), align='left', padx=9, pady=4.5, h=25)
    y += 22
    s.rrect((14, y, wl - 14, y + 50), 14, fill=(21, 21, 45, 235), outline=(255, 255, 255, 22), width=1)
    cols, txt, lab = brand_style('steam')
    brand_tile_s(s, wl - 14 - 10 - 16, y + 25, 32, lab, cols[0], cols[1], fsize=7.6, text_col=txt)
    s.t((wl - 14 - 56, y + 19), 'بطاقة ستيم 10$', 'bold', 11.5, fill='#ffffff', anchor='rm', dir='rtl')
    s.t((wl - 14 - 56, y + 34), '38.000 د.ل', 'reg', 9.5, fill='#9aa4c7', anchor='rm', dir='rtl')
    spill(s, 24, y + 13, 'باقي 3', 'bold', 9, fg='#fcd34d', bg=(245, 158, 11, 36), border=(245, 158, 11, 95), align='left', padx=8, pady=4, h=23)
    y += 64
    # أحدث الطلبات
    icon_gift(s, wl - 14 - 9, y + 8, 15, fill='#c4b5fd', hole='#07070f')
    s.t((wl - 14 - 23, y + 8), 'أحدث الطلبات', 'black', 13.5, fill='#ffffff', anchor='rm', dir='rtl')
    spill(s, 14, y - 4, 'عرض الكل', 'bold', 9.5, fg='#f1f5ff', bg=(255, 255, 255, 10), border=(255, 255, 255, 34), align='left', padx=9, pady=4.5, h=25)
    y += 22
    s.rrect((14, y, wl - 14, y + 48), 14, fill=(21, 21, 45, 235), outline=(255, 255, 255, 22), width=1)
    s.t((wl - 14 - 11, y + 17), 'بطاقة ستيم 10$ × 1', 'bold', 11.5, fill='#ffffff', anchor='rm', dir='rtl')
    s.t((wl - 14 - 11, y + 33), 'طلب #1042 • أحمد • اليوم 10:31', 'reg', 9.2, fill='#9aa4c7', anchor='rm', dir='rtl')
    spill(s, 24, y + 12, 'مكتمل', 'bold', 8.8, fg='#86efac', bg=(34, 197, 94, 38), border=(34, 197, 94, 95), align='left', padx=8, pady=4, h=22)
    s.t((24, y + 39), '38.000 د.ل', 'black', 10.5, fill='#e9d5ff', anchor='lm', dir='rtl')
    bottom_nav(s, active='admin', staff=True)
    return s

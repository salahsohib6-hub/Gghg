# -*- coding: utf-8 -*-
"""عناصر واجهة التطبيق الداخلية (تُرسم بإحداثيات منطقية ثم تُكبَّر بمعامل k)."""
import math
from PIL import Image, ImageDraw, ImageFilter
from lib import *


class SArt(Art):
    """لوحة بإحداثيات منطقية: كل الدوال تستقبل قيمًا منطقية وتُضرب في k."""

    def __init__(self, wl, hl, k=1.0, bg=None):
        self.k = k
        self.wl, self.hl = wl, hl
        super().__init__(int(round(wl * k)), int(round(hl * k)), bg)

    def _b(self, box):
        return [v * self.k for v in box]

    def _sh(self, shadow):
        if not shadow:
            return None
        return [shadow[0] * self.k, shadow[1] * self.k, shadow[2] * self.k, shadow[3]]

    def rrect(self, box, r, fill=None, outline=None, width=1, shadow=None):
        return super().rrect(self._b(box), r * self.k, fill=fill, outline=outline,
                             width=max(1, int(round(width * self.k))), shadow=self._sh(shadow))

    def grad_rrect(self, box, r, stops, angle=0.0, outline=None, width=1, shadow=None):
        return super().grad_rrect(self._b(box), r * self.k, stops, angle=angle, outline=outline,
                                  width=max(1, int(round(width * self.k))), shadow=self._sh(shadow))

    def ellipse(self, box, fill=None, outline=None, width=1):
        return super().ellipse(self._b(box), fill=fill, outline=outline, width=max(1, int(round(width * self.k))))

    def poly(self, pts, fill=None, outline=None):
        return super().poly([(x * self.k, y * self.k) for x, y in pts], fill=fill, outline=outline)

    def line(self, pts, fill, width=2):
        return super().line([(x * self.k, y * self.k) for x, y in pts], fill=fill, width=max(1, int(round(width * self.k))))

    def glow(self, cx, cy, rx, ry, color, strength=1.0, blur=None):
        return super().glow(cx * self.k, cy * self.k, rx * self.k, ry * self.k, color, strength,
                            None if blur is None else blur * self.k)

    def t(self, xy, s, weight, size, fill='#ffffff', anchor=None, dir=None, spacing=0, stroke=0, stroke_fill=None):
        return super().text((xy[0] * self.k, xy[1] * self.k), s, F(weight, size * self.k), fill=fill,
                            anchor=anchor, direction=dir, spacing=spacing * self.k, stroke=stroke * self.k, stroke_fill=stroke_fill)

    def gt(self, xy, s, weight, size, stops, angle=0.0, anchor=None, dir=None, shadow=None, stroke=0, stroke_fill=None):
        sh = None if not shadow else (shadow[0] * self.k, shadow[1] * self.k, shadow[2] * self.k, shadow[3])
        return super().grad_text((xy[0] * self.k, xy[1] * self.k), s, F(weight, size * self.k), stops, angle=angle,
                                 anchor=anchor, direction=dir, shadow=sh, stroke=stroke, stroke_fill=stroke_fill)

    def m(self, s, weight, size, dir=None):
        tw, th, bb = self.measure(s, F(weight, size * self.k), direction=dir or dir_for(s))
        return tw / self.k, th / self.k


# ---------------- أيقونات إضافية ----------------

def ic_home(a, cx, cy, s, fill='#ffffff'):
    w, h = s * 0.46, s * 0.42
    a.poly([(cx, cy - h), (cx + w, cy - h * 0.12), (cx + w * 0.82, cy - h * 0.12), (cx + w * 0.82, cy + h * 0.9),
            (cx - w * 0.82, cy + h * 0.9), (cx - w * 0.82, cy - h * 0.12), (cx - w, cy - h * 0.12)], fill=fill)


def ic_orders(a, cx, cy, s, fill='#ffffff'):
    w = s * 0.4
    for i, dy in enumerate((-0.28, 0.0, 0.28)):
        yy = cy + s * dy
        a.rrect((cx - w, yy - s * 0.06, cx + w, yy + s * 0.06), s * 0.06, fill=fill)


def ic_download(a, cx, cy, s, fill='#ffffff'):
    w = max(2, s * 0.12)
    a.line([(cx, cy - s * 0.42), (cx, cy + s * 0.12)], fill=fill, width=w)
    a.line([(cx - s * 0.22, cy - s * 0.08), (cx, cy + s * 0.14), (cx + s * 0.22, cy - s * 0.08)], fill=fill, width=w)
    a.line([(cx - s * 0.34, cy + s * 0.38), (cx + s * 0.34, cy + s * 0.38)], fill=fill, width=w)


def ic_close(a, cx, cy, s, fill='#ffffff'):
    w = max(2, s * 0.13)
    r = s * 0.3
    a.line([(cx - r, cy - r), (cx + r, cy + r)], fill=fill, width=w)
    a.line([(cx + r, cy - r), (cx - r, cy + r)], fill=fill, width=w)


def ic_plus(a, cx, cy, s, fill='#ffffff'):
    w = max(2, s * 0.16)
    a.line([(cx - s * 0.38, cy), (cx + s * 0.38, cy)], fill=fill, width=w)
    a.line([(cx, cy - s * 0.38), (cx, cy + s * 0.38)], fill=fill, width=w)


def ic_arrow_left(a, cx, cy, s, fill='#ffffff'):
    w = max(2, s * 0.13)
    a.line([(cx + s * 0.3, cy), (cx - s * 0.28, cy)], fill=fill, width=w)
    a.line([(cx - s * 0.06, cy - s * 0.22), (cx - s * 0.3, cy), (cx - s * 0.06, cy + s * 0.22)], fill=fill, width=w)


NAV_ICONS = {'home': ic_home, 'orders': ic_orders, 'wallet': icon_wallet, 'user': icon_user, 'shield': icon_shield,
             'admin': icon_shield}


# ---------------- عناصر منطقية ----------------

def spill(s, x, y, text, weight='bold', size=12, fg='#ffffff', bg='#17172f', border=None, icon=None, align='right',
          grad=None, padx=12, pady=6, h=None, icon_col=None, dir=None):
    """شريحة مستديرة بإحداثيات منطقية."""
    tw, _ = s.m(text, weight, size, dir=dir)
    ish = size * 0.95
    gap = size * 0.36 if icon else 0
    w = tw + padx * 2 + (ish + gap if icon else 0)
    hh = h if h else size * 1.35 + pady * 2
    x0 = x - w if align == 'right' else (x - w / 2 if align == 'center' else x)
    box = (x0, y, x0 + w, y + hh)
    if grad:
        s.grad_rrect(box, hh / 2, grad, angle=135)
        if border:
            s.rrect(box, hh / 2, outline=border, width=1)
    else:
        s.rrect(box, hh / 2, fill=bg, outline=border, width=1)
    if icon:
        ix = x0 + padx + ish / 2
        icon(s, ix, y + hh / 2, ish, fill=icon_col or fg)
        s.t((x0 + w - padx, y + hh / 2), text, weight, size, fill=fg, anchor='rm', dir=dir or 'rtl')
    else:
        if is_rtl(text) or dir == 'rtl':
            s.t((x0 + w - padx, y + hh / 2), text, weight, size, fill=fg, anchor='rm', dir='rtl')
        else:
            s.t((x0 + w / 2, y + hh / 2), text, weight, size, fill=fg, anchor='mm', dir='ltr')
    return w, hh


def brand_tile_s(s, cx, cy, size, label, c1, c2, radius=None, fsize=None, text_col='#ffffff', glow=None, border=None):
    r = radius if radius is not None else size * 0.24
    box = (cx - size / 2, cy - size / 2, cx + size / 2, cy + size / 2)
    if glow:
        s.glow(cx, cy + size * 0.15, size * 0.55, size * 0.5, glow, 0.45)
    s.grad_rrect(box, r, [(0, c1), (1, c2)], angle=135, outline=border or (255, 255, 255, 26), width=1)
    # لمعة زجاجية أعلى المربّع
    s.rrect((cx - size * 0.38, cy - size * 0.42 + size * 0.06, cx + size * 0.38, cy - size * 0.42 + size * 0.20), size * 0.07, fill=(255, 255, 255, 22))
    if label:
        fs = fsize or size * 0.30
        s.t((cx, cy), label, 'black', fs, fill=text_col, anchor='mm', dir='ltr')
    if border:
        pass


def brand_style(key):
    """ألوان وأنصاف أقطار علامات الألعاب."""
    styles = {
        'steam': (('#1b3a5c', '#0f2238'), '#66c0f4', 'STEAM'),
        'pubg': (('#f5a524', '#c2410c'), '#1b1206', 'PUBG'),
        'xbox': (('#22c55e', '#0b6b2f'), '#ffffff', 'XBOX'),
        'psn': (('#2563eb', '#0b2a78'), '#ffffff', 'PSN'),
        'gift': (('#ec4899', '#7c3aed'), '#ffffff', 'GIFT'),
        'card': (('#06b6d4', '#7c3aed'), '#ffffff', 'CARD'),
        'free': (('#f43f5e', '#7c3aed'), '#ffffff', 'FIRE'),
    }
    return styles.get(key, styles['gift'])


# ---------------- هيكل الشاشة ----------------

def screen_bg(s):
    """خلفية التطبيق: تعبئة داكنة + توهّجات علوية وسفلية."""
    s.img.paste(Image.new('RGBA', s.img.size, C('#07070f')))
    s.glow(s.wl * 0.86, -20, 260, 200, '#7c3aed', 0.42)
    s.glow(-30, s.hl * 0.16, 220, 190, '#06b6d4', 0.16)
    s.glow(s.wl * 0.5, s.hl + 30, 320, 160, '#ec4899', 0.16)


def status_bar(s):
    s.t((22, 16), '9:41', 'bold', 13, fill='#ffffff', anchor='lm', dir='ltr')
    # بطارية + إشارة (يسار؟ في RTL الوقت يسارًا) — نضع المؤشرات يمينًا
    bx = s.wl - 22
    s.rrect((bx - 24, 11, bx, 21), 3, outline=(255, 255, 255, 200), width=1.2)
    s.rrect((bx - 22, 13, bx - 6, 19), 1.6, fill=(255, 255, 255, 220))
    s.rrect((bx + 1, 14, bx + 3, 18), 1, fill=(255, 255, 255, 170))
    for i in range(4):
        hh = 3 + i * 2.2
        s.rrect((bx - 44 - i * 5, 21 - hh, bx - 41 - i * 5, 21), 1, fill=(255, 255, 255, 210 - i * 15))


def topbar(s, balance='38.500', signed_in=True, y=38, show_install=False):
    """الشريط العلوي — يرجع y النهائي."""
    # خلفية شريط شبه شفافة
    s.rrect((0, y, s.wl, y + 54), 0, fill=(7, 7, 15, 205))
    s.line([(0, y + 54), (s.wl, y + 54)], fill=(255, 255, 255, 16), width=1)
    # الشعار يمينًا
    lx = s.wl - 16 - 18
    lx0 = s.wl - 16 - 36
    rot = Image.new('RGBA', s.img.size, (0, 0, 0, 0))
    lg = brand_logo(int(36 * s.k))
    s.img.alpha_composite(lg, (int(lx0 * s.k), int((y + 9) * s.k)))
    s.gt((lx0 - 9, y + 17), 'PROGAMING', 'black', 17, [(0, '#c4b5fd'), (0.55, '#67e8f9'), (1, '#f9a8d4')], anchor='rm', dir='ltr')
    s.t((lx0 - 10, y + 36), 'متجر شحن الألعاب', 'reg', 9.5, fill='#9aa4c7', anchor='rm', dir='rtl')
    # يسارًا: رصيد + صورة حساب
    if signed_in:
        ax = 16
        s.ellipse((ax, y + 9, ax + 36, y + 45), fill='#17172f', outline='#7c3aed', width=2)
        s.t((ax + 18, y + 26), 'م', 'black', 15, fill='#ddd6fe', anchor='mm', dir='rtl')
        cw, _ = s.m('38.500 د.ل', 'bold', 12)
        cw2, _ = s.m('د.ل 38.500', 'bold', 12)
        pw = 12 + 14 + 5 + cw2 + 12
        px0 = ax + 36 + 8
        s.rrect((px0, y + 12, px0 + pw, y + 42), 15, fill=(124, 58, 237, 44), outline=(124, 58, 237, 105), width=1)
        icon_wallet(s, px0 + 12 + 6, y + 27, 13, fill='#c4b5fd', hole='#231a4d')
        s.t((px0 + pw - 11, y + 27), '38.500 د.ل', 'bold', 12, fill='#e9e4ff', anchor='rm', dir='rtl')
    else:
        spill(s, 16, y + 11, 'دخول', 'bold', 12, fg='#fff', grad=[(0, '#7c3aed'), (1, '#06b6d4')], icon=icon_user, align='left', padx=12, pady=7)
    return y + 54


def announce(s, y, text='تسليم فوري • ادفع بالمحفظة أو المدار وليبيانا وبطاقة DPay'):
    h = 28
    s.grad_rrect((0, y, s.wl, y + h), 0, [(0, (124, 58, 237, 62)), (1, (6, 182, 212, 46))], angle=0)
    s.line([(0, y), (s.wl, y)], fill=(255, 255, 255, 16), width=1)
    tw, _ = s.m(text, 'bold', 10.5)
    dot_x = s.wl / 2 + tw / 2 + 8
    s.glow(dot_x, y + h / 2, 7, 7, '#22d3ee', 0.9, blur=3)
    s.ellipse((dot_x - 3.5, y + h / 2 - 3.5, dot_x + 3.5, y + h / 2 + 3.5), fill='#22d3ee')
    s.t((s.wl / 2, y + h / 2), text, 'bold', 10.5, fill='#dbe3ff', anchor='mm', dir='rtl')
    return y + h


def install_bar(s, y, store='PROGAMING'):
    """شريط تثبيت التطبيق كما يظهر داخل التطبيق."""
    h = 42
    s.grad_rrect((0, y, s.wl, y + h), 0, [(0, (124, 58, 237, 60)), (1, (6, 182, 212, 52))], angle=0)
    s.line([(0, y + h), (s.wl, y + h)], fill=(255, 255, 255, 16), width=1)
    # زر إغلاق يسارًا
    s.ellipse((12, y + 8, 38, y + 34), fill=(255, 255, 255, 14), outline=(255, 255, 255, 26), width=1)
    ic_close(s, 25, y + 21, 12, fill='#9aa4c7')
    # زر تثبيت
    w, _ = spill(s, 48, y + 8, 'تثبيت', 'black', 11, fg='#fff', grad=[(0, '#7c3aed'), (1, '#06b6d4')], align='left', padx=13, pady=5.5)
    # نص
    ic_download(s, 48 + w + 18, y + 21, 16, fill='#67e8f9')
    tx = 48 + w + 30
    s.t((tx + 6, y + 21), 'ثبّت PROGAMING كتطبيق على جهازك', 'bold', 11.5, fill='#ffffff', anchor='lm', dir='rtl')
    return y + h + 1


def bottom_nav(s, active='home', staff=True, y=None):
    items = [('home', 'الرئيسية'), ('orders', 'طلباتي'), ('wallet', 'المحفظة'), ('user', 'حسابي')]
    if staff:
        items.append(('admin', 'الإدارة'))
    n = len(items)
    h = 62
    if y is None:
        y = s.hl - 24 - h
    x0, x1 = 16, s.wl - 16
    # توهّج خفيف أسفل الشريط
    s.glow((x0 + x1) / 2, y + h, (x1 - x0) * 0.42, 26, '#000000', 0.65, blur=18)
    s.rrect((x0, y, x1, y + h), 24, fill=(17, 17, 36, 240), outline=(255, 255, 255, 38), width=1)
    iw = (x1 - x0 - 12) / n
    for i, (key, label) in enumerate(items):
        # RTL: أول عنصر على اليمين
        cx = x1 - 6 - iw * (i + 0.5)
        is_admin = key == 'admin'
        if key == active:
            if is_admin:
                s.grad_rrect((cx - iw / 2 + 3, y + 6, cx + iw / 2 - 3, y + h - 6), 16, [(0, (236, 72, 153, 72)), (1, (245, 158, 11, 56))], angle=135)
                icol = '#f9a8d4'
            else:
                s.grad_rrect((cx - iw / 2 + 3, y + 6, cx + iw / 2 - 3, y + h - 6), 16, [(0, (124, 58, 237, 84)), (1, (6, 182, 212, 58))], angle=135)
                icol = '#c4b5fd'
            tcol = '#ffffff'
            s.glow(cx, y + 24, 16, 12, '#ec4899' if is_admin else '#7c3aed', 0.55, blur=9)
        else:
            icol = '#9aa4c7'
            tcol = '#9aa4c7'
        NAV_ICONS[key](s, cx, y + 22, 21, fill=icol)
        s.t((cx, y + 44), label, 'bold' if key == active else 'reg', 10, fill=tcol, anchor='mm', dir='rtl')
    return y


def phone_frame(screen, bezel=0.055, bg='#05050c', pad_side=None, radius=None, notch=True):
    """يضع لقطة الشاشة داخل إطار هاتف ويُرجع Art. screen: Art/Image."""
    scr = screen.img if isinstance(screen, Art) else screen.convert('RGBA')
    w, h = scr.size
    bw = int(w * bezel)
    side = int(w * 0.075) if pad_side is None else int(w * pad_side)
    rad = int(w * 0.135) if radius is None else int(w * radius)
    W, H = w + side * 2 + bw * 2, h + side * 2 + bw * 2
    a = Art(W, H, (0, 0, 0, 0))
    a.grad_rrect((side, side, side + w + bw * 2, side + h + bw * 2), rad, [(0, '#3a3a55'), (0.25, '#15152a'), (0.5, '#2c2c48'), (0.75, '#12121f'), (1, '#3a3a55')], angle=35)
    a.rrect((side + bw * 0.35, side + bw * 0.35, side + w + bw * 1.65, side + h + bw * 1.65), rad * 0.9, fill=bg)
    r_in = int(w * 0.085)
    inner = rounded(scr, r_in)
    a.img.alpha_composite(inner, (side + bw, side + bw))
    # لمعة زجاجية خفيفة أعلى الشاشة
    gl = Image.new('RGBA', (w, int(h * 0.22)), (0, 0, 0, 0))
    ImageDraw.Draw(gl).ellipse((-w * 0.2, -h * 0.16, w * 1.1, h * 0.20), fill=(255, 255, 255, 14))
    gl = gl.filter(ImageFilter.GaussianBlur(8))
    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, w - 1, h - 1), r_in, fill=255)
    top = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    top.paste(gl, (0, 0))
    top.putalpha(ImageChops.multiply(top.split()[3], mask))
    a.img.alpha_composite(top, (side + bw, side + bw))
    if notch:
        nw, nh = int(w * 0.26), int(w * 0.03)
        nx, ny = side + bw + (w - nw) // 2, side + bw + int(h * 0.012)
        a.rrect((nx, ny, nx + nw, ny + nh), nh / 2, fill='#05050c')
    return a


from PIL import ImageChops  # noqa: E402

# -*- coding: utf-8 -*-
"""أدوات الرسم المشتركة لتوليد صور PROGAMING (Pillow + raqm فقط)."""
import os, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
TMP = os.environ.get('TMPDIR', '')
PROJ = os.path.abspath(os.path.join(HERE, '..', '..'))
PUB = os.path.join(PROJ, 'public', 'img')
MEDIA = os.path.join(PROJ, 'media')
FONT_DIRS = [os.path.join(HERE, 'fonts'), os.path.join(TMP, 'pgfonts'),
             '/data/data/ai.antigem/files/usr/share/fonts/TTF', '/usr/share/fonts/truetype/dejavu']
FONT_FILES = {'black': 'Tajawal-Black.ttf', 'xbold': 'Tajawal-ExtraBold.ttf',
              'bold': 'Tajawal-Bold.ttf', 'reg': 'Tajawal-Regular.ttf'}

C_ = {
    'bg': '#07070f', 'bg2': '#0c0c1a', 'panel': '#111124', 'panel2': '#17172f', 'panel3': '#1e1e3c',
    'text': '#f1f5ff', 'muted': '#9aa4c7', 'dim': '#6d7696', 'violet': '#7c3aed', 'violet2': '#a855f7',
    'cyan': '#06b6d4', 'pink': '#ec4899', 'amber': '#f59e0b', 'green': '#22c55e', 'red': '#f43f5e',
    'blue': '#3b82f6', 'lav': '#c4b5fd', 'ice': '#67e8f9', 'rose': '#f9a8d4', 'white': '#ffffff',
}


def hexrgb(h):
    if isinstance(h, (tuple, list)):
        return tuple(int(v) for v in h[:3])
    h = h.lstrip('#')
    if len(h) == 3:
        h = ''.join(ch * 2 for ch in h)
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def C(h, a=255):
    if isinstance(h, (tuple, list)):
        return (int(h[0]), int(h[1]), int(h[2]), int(h[3] if len(h) > 3 else a))
    r, g, b = hexrgb(h)
    return (r, g, b, int(a))


def mix(c1, c2, t):
    a, b = hexrgb(c1), hexrgb(c2)
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


_FONTS = {}


def F(weight, size):
    key = (weight, int(round(size)))
    if key not in _FONTS:
        fn = FONT_FILES[weight]
        path = None
        for d in FONT_DIRS:
            p = os.path.join(d, fn)
            if os.path.exists(p):
                path = p
                break
        if not path:
            raise FileNotFoundError(fn)
        _FONTS[key] = ImageFont.truetype(path, key[1], layout_engine=ImageFont.Layout.RAQM)
    return _FONTS[key]


def is_rtl(s):
    return any('\u0600' <= ch <= '\u06FF' for ch in s)


def dir_for(s):
    return 'rtl' if is_rtl(s) else 'ltr'


def gradient(w, h, stops, angle=0.0):
    """تدرّج خطي بزاوية (0 = يسار→يمين، 90 = فوق→تحت) بدقة كافية."""
    sw, sh = 96, 96
    small = Image.new('RGBA', (sw, sh))
    px = small.load()
    ax, ay = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    cs = [ax * x + ay * y for x in (0, sw - 1) for y in (0, sh - 1)]
    lo, hi = min(cs), max(cs)

    def _rgba(c):
        if isinstance(c, (tuple, list)):
            return (int(c[0]), int(c[1]), int(c[2]), int(c[3]) if len(c) > 3 else 255)
        r, g, b = hexrgb(c)
        return (r, g, b, 255)

    st = [(p, _rgba(c)) for p, c in stops]
    for y in range(sh):
        for x in range(sw):
            t = ((ax * x + ay * y) - lo) / (hi - lo)
            col = st[-1][1]
            for i in range(len(st) - 1):
                p0, c0 = st[i]
                p1, c1 = st[i + 1]
                if t <= p1 or i == len(st) - 2:
                    u = 0.0 if p1 == p0 else max(0.0, min(1.0, (t - p0) / (p1 - p0)))
                    col = tuple(int(round(c0[j] + (c1[j] - c0[j]) * u)) for j in range(4))
                    break
            px[x, y] = col
    return small.resize((int(w), int(h)), Image.BICUBIC)


class Art:
    """لوحة RGBA مع دوال رسم مريحة."""

    def __init__(self, w, h, bg=None):
        self.w, self.h = int(w), int(h)
        self.img = bg.convert('RGBA') if isinstance(bg, Image.Image) else Image.new('RGBA', (self.w, self.h), C(bg or '#07070f'))

    # ---------- توهّجات ----------
    def glow(self, cx, cy, rx, ry, color, strength=1.0, blur=None):
        x0, y0 = int(max(0, cx - rx * 2)), int(max(0, cy - ry * 2))
        x1, y1 = int(min(self.w, cx + rx * 2)), int(min(self.h, cy + ry * 2))
        if x1 <= x0 or y1 <= y0:
            return self
        m = Image.new('L', (x1 - x0, y1 - y0), 0)
        ImageDraw.Draw(m).ellipse((cx - rx - x0, cy - ry - y0, cx + rx - x0, cy + ry - y0), fill=int(max(0, min(255, 255 * strength))))
        m = m.filter(ImageFilter.GaussianBlur(blur if blur is not None else max(2, min(rx, ry) * 0.55)))
        col = Image.new('RGBA', m.size, C(color))
        col.putalpha(m)
        self.img.alpha_composite(col, (x0, y0))
        return self

    def glow_line(self, cx, cy, rx, ry, color, blur=18, strength=1.0):
        """خط/كائن متوهّج: قصاصة بيضاوية ملوّنة مع تمويه."""
        pad = int(blur * 3)
        x0, y0 = int(cx - rx - pad), int(cy - ry - pad)
        w, h = int((rx + pad) * 2), int((ry + pad) * 2)
        m = Image.new('L', (w, h), 0)
        ImageDraw.Draw(m).ellipse((pad, pad, pad + rx * 2, pad + ry * 2), fill=int(255 * strength))
        m = m.filter(ImageFilter.GaussianBlur(blur))
        col = Image.new('RGBA', (w, h), C(color))
        col.putalpha(m)
        self.img.alpha_composite(col, (x0, y0))
        return self

    # ---------- أشكال ----------
    def _layer(self, box, pad=4):
        x0 = max(0, int(math.floor(box[0])) - pad)
        y0 = max(0, int(math.floor(box[1])) - pad)
        x1 = min(self.w, int(math.ceil(box[2])) + pad)
        y1 = min(self.h, int(math.ceil(box[3])) + pad)
        layer = Image.new('RGBA', (max(1, x1 - x0), max(1, y1 - y0)), (0, 0, 0, 0))
        return layer, ImageDraw.Draw(layer), (x0, y0)

    def _merge(self, layer, off):
        self.img.alpha_composite(layer, off)
        return self

    def rrect(self, box, r, fill=None, outline=None, width=1, shadow=None):
        b = list(box)
        if shadow:
            dx, dy, blur, sa = shadow
            sh = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0))
            ImageDraw.Draw(sh).rounded_rectangle((b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy), r, fill=(0, 0, 0, sa))
            sh = sh.filter(ImageFilter.GaussianBlur(blur))
            self.img.alpha_composite(sh)
        layer, d, off = self._layer(b, pad=max(2, width + 2))
        x0, y0 = off
        bb = (b[0] - x0, b[1] - y0, b[2] - x0, b[3] - y0)
        if fill is not None:
            fillc = fill if isinstance(fill, Image.Image) else C(fill)
            if isinstance(fillc, Image.Image):
                # تعبئة بصورة/تدرّج
                mask = Image.new('L', layer.size, 0)
                ImageDraw.Draw(mask).rounded_rectangle(bb, r, fill=255)
                if fillc.size != layer.size:
                    fillc = fillc.resize(layer.size, Image.BICUBIC)
                layer.paste(fillc, (0, 0), mask)
                d = ImageDraw.Draw(layer)
            else:
                d.rounded_rectangle(bb, r, fill=fillc)
        if outline is not None:
            d.rounded_rectangle(bb, r, outline=C(outline), width=max(1, int(width)))
        return self._merge(layer, off)

    def grad_rrect(self, box, r, stops, angle=0.0, outline=None, width=1, shadow=None):
        b = list(box)
        w, h = max(1, int(b[2] - b[0])), max(1, int(b[3] - b[1]))
        g = gradient(w, h, stops, angle)
        if shadow:
            dx, dy, blur, sa = shadow
            sh = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0))
            ImageDraw.Draw(sh).rounded_rectangle((b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy), r, fill=(0, 0, 0, sa))
            self.img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(blur)))
        layer = Image.new('RGBA', (w + 4, h + 4), (0, 0, 0, 0))
        mask = Image.new('L', (w + 4, h + 4), 0)
        md = ImageDraw.Draw(mask)
        md.rounded_rectangle((2, 2, w + 2, h + 2), r, fill=255)
        g2 = Image.new('RGBA', (w + 4, h + 4), (0, 0, 0, 0))
        g2.paste(g, (2, 2))
        if outline is not None:
            d = ImageDraw.Draw(g2)
            d.rounded_rectangle((2, 2, w + 2, h + 2), r, outline=C(outline), width=max(1, int(width)))
        # نحافظ على الحدّ الخارجي داخل القناع
        layer.paste(g2, (0, 0), mask)
        self.img.alpha_composite(layer, (int(b[0]) - 2, int(b[1]) - 2))
        return self

    def ellipse(self, box, fill=None, outline=None, width=1):
        layer, d, off = self._layer(box, pad=max(2, width + 2))
        bb = (box[0] - off[0], box[1] - off[1], box[2] - off[0], box[3] - off[1])
        if fill is not None:
            d.ellipse(bb, fill=C(fill))
        if outline is not None:
            d.ellipse(bb, outline=C(outline), width=max(1, int(width)))
        return self._merge(layer, off)

    def poly(self, pts, fill=None, outline=None):
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        layer, d, off = self._layer((min(xs), min(ys), max(xs), max(ys)), pad=3)
        pp = [(x - off[0], y - off[1]) for x, y in pts]
        if isinstance(fill, Image.Image):
            mask = Image.new('L', layer.size, 0)
            ImageDraw.Draw(mask).polygon(pp, fill=255)
            ff = fill.resize(layer.size, Image.BICUBIC)
            layer.paste(ff, (0, 0), mask)
            d = ImageDraw.Draw(layer)
        elif fill is not None:
            d.polygon(pp, fill=C(fill))
        if outline is not None:
            d.line(pp + [pp[0]], fill=C(outline), width=2, joint='curve')
        return self._merge(layer, off)

    def line(self, pts, fill, width=2):
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        layer, d, off = self._layer((min(xs), min(ys), max(xs), max(ys)), pad=width + 3)
        d.line([(x - off[0], y - off[1]) for x, y in pts], fill=C(fill), width=int(width), joint='curve')
        return self._merge(layer, off)

    def arc(self, box, start, end, fill, width=2):
        layer, d, off = self._layer(box, pad=width + 3)
        bb = (box[0] - off[0], box[1] - off[1], box[2] - off[0], box[3] - off[1])
        d.arc(bb, start, end, fill=C(fill), width=int(width))
        return self._merge(layer, off)

    # ---------- نصوص ----------
    def text(self, xy, s, font, fill='#ffffff', anchor=None, rtl=None, direction=None, spacing=0, stroke=0, stroke_fill=None):
        if direction is None:
            direction = dir_for(s) if rtl is None else ('rtl' if rtl else 'ltr')
        if anchor is None:
            anchor = 'ra' if direction == 'rtl' else 'la'
        layer, d, off = self._layer((xy[0] - 2, xy[1] - 2, xy[0] + 2, xy[1] + 2), pad=0)
        # نرسم مباشرة على طبقة كاملة لتجنّب حساب الحدود
        lay = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0))
        dd = ImageDraw.Draw(lay)
        fc = C(fill) if not isinstance(fill, tuple) or len(fill) == 3 else fill
        dd.text(xy, s, font=font, fill=fc, anchor=anchor, direction=direction, spacing=spacing,
                stroke_width=int(stroke), stroke_fill=C(stroke_fill) if stroke_fill else None)
        self.img.alpha_composite(lay)
        return self

    def measure(self, s, font, direction=None, anchor=None):
        d = ImageDraw.Draw(Image.new('RGBA', (8, 8)))
        direction = direction or dir_for(s)
        anchor = anchor or ('ra' if direction == 'rtl' else 'la')
        b = d.textbbox((0, 0), s, font=font, direction=direction, anchor=anchor)
        return b[2] - b[0], b[3] - b[1], b

    def grad_text(self, xy, s, font, stops, angle=0.0, anchor=None, direction=None, shadow=None, stroke=0, stroke_fill=None):
        direction = direction or dir_for(s)
        if anchor is None:
            anchor = 'ra' if direction == 'rtl' else 'la'
        tmp = ImageDraw.Draw(Image.new('RGBA', (8, 8)))
        b = tmp.textbbox(xy, s, font=font, direction=direction, anchor=anchor, stroke_width=int(stroke))
        pad = 6
        x0, y0 = int(math.floor(b[0])) - pad, int(math.floor(b[1])) - pad
        x1, y1 = int(math.ceil(b[2])) + pad, int(math.ceil(b[3])) + pad
        w, h = max(1, x1 - x0), max(1, y1 - y0)
        mask = Image.new('L', (w, h), 0)
        md = ImageDraw.Draw(mask)
        md.text((xy[0] - x0, xy[1] - y0), s, font=font, fill=255, anchor=anchor, direction=direction, stroke_width=int(stroke), stroke_fill=255)
        if shadow:
            dx, dy, blur, sa = shadow
            sh = Image.new('L', (self.w, self.h), 0)
            sh.paste(mask, (x0 + dx, y0 + dy))
            sh = sh.filter(ImageFilter.GaussianBlur(blur))
            sh = sh.point(lambda v: int(v * sa / 255))
            col = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 255))
            col.putalpha(sh)
            self.img.alpha_composite(col)
        g = gradient(w, h, stops, angle)
        layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        layer.paste(g, (0, 0), mask)
        if stroke and stroke_fill:
            sm = Image.new('L', (w, h), 0)
            ImageDraw.Draw(sm).text((xy[0] - x0, xy[1] - y0), s, font=font, fill=255, anchor=anchor, direction=direction, stroke_width=int(stroke), stroke_fill=255)
            inner = mask
            ring = Image.eval(sm, lambda v: v)  # الحد كامل
            ring = ring.point(lambda v: 255 if v > 0 else 0)
            # نرسم الحد فقط حيث لا يوجد النص الداخلي
            ring = Image.composite(Image.new('L', (w, h), 0), ring, inner) if False else ring
            col = Image.new('RGBA', (w, h), C(stroke_fill))
            layer.paste(col, (0, 0), ring)
            layer.paste(g, (0, 0), mask)
        self.img.alpha_composite(layer, (x0, y0))
        return self

    # ---------- حفظ ----------
    def save(self, path, scale=1, quality=None, optimize=True):
        out = self.img
        if scale != 1:
            out = out.resize((int(self.w * scale), int(self.h * scale)), Image.LANCZOS)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        if path.endswith('.webp'):
            out.save(path, 'WEBP', quality=quality or 90, method=6)
        else:
            out.save(path, 'PNG', optimize=optimize)
        return out.size


# ============================== أيقونات متجهية مرسومة ==============================

def icon_bolt(a, cx, cy, s, fill='#ffffff'):
    h = s * 0.5
    pts = [(cx + s * 0.10, cy - h), (cx - s * 0.36, cy + s * 0.10), (cx - s * 0.02, cy + s * 0.10),
           (cx - s * 0.12, cy + h), (cx + s * 0.36, cy - s * 0.12), (cx + s * 0.02, cy - s * 0.12)]
    a.poly(pts, fill=fill)


def icon_check(a, cx, cy, s, fill='#ffffff', width=None):
    w = width or max(2, s * 0.2)
    pts = [(cx - s * 0.36, cy + s * 0.02), (cx - s * 0.10, cy + s * 0.28), (cx + s * 0.38, cy - s * 0.26)]
    a.line(pts, fill=fill, width=w)
    # نهايات مستديرة
    r = w / 2
    for (x, y) in (pts[0], pts[1], pts[2]):
        a.ellipse((x - r, y - r, x + r, y + r), fill=fill)


def icon_shield(a, cx, cy, s, fill='#ffffff', inner=None):
    w, h = s * 0.5, s * 0.52
    pts = [(cx, cy - h), (cx + w, cy - h * 0.62), (cx + w, cy + h * 0.1), (cx, cy + h), (cx - w, cy + h * 0.1), (cx - w, cy - h * 0.62)]
    a.poly(pts, fill=fill)
    if inner:
        icon_check(a, cx, cy - s * 0.02, s * 0.5, fill=inner, width=max(2, s * 0.11))


def icon_wallet(a, cx, cy, s, fill='#ffffff', hole='#111124'):
    w, h = s * 0.52, s * 0.40
    a.rrect((cx - w, cy - h * 0.8, cx + w, cy + h), s * 0.14, fill=fill)
    a.rrect((cx + w * 0.15, cy - h * 0.05, cx + w * 0.95, cy + h * 0.48), s * 0.12, fill=hole)
    a.ellipse((cx + w * 0.42, cy + h * 0.06, cx + w * 0.66, cy + h * 0.30), fill=fill)


def icon_star(a, cx, cy, s, fill='#ffffff', points=5):
    pts = []
    for i in range(points * 2):
        ang = -math.pi / 2 + i * math.pi / points
        rr = s * 0.52 if i % 2 == 0 else s * 0.24
        pts.append((cx + math.cos(ang) * rr, cy + math.sin(ang) * rr))
    a.poly(pts, fill=fill)


def icon_gift(a, cx, cy, s, fill='#ffffff', hole='#111124'):
    w = s * 0.46
    a.rrect((cx - w, cy - s * 0.06, cx + w, cy + s * 0.46), s * 0.08, fill=fill)
    a.rrect((cx - w * 1.12, cy - s * 0.30, cx + w * 1.12, cy - s * 0.04), s * 0.07, fill=fill)
    a.rrect((cx - s * 0.07, cy - s * 0.03, cx + s * 0.07, cy + s * 0.46), 2, fill=hole)
    a.ellipse((cx - s * 0.30, cy - s * 0.52, cx - s * 0.02, cy - s * 0.24), outline=fill, width=max(2, s * 0.09))
    a.ellipse((cx + s * 0.02, cy - s * 0.52, cx + s * 0.30, cy - s * 0.24), outline=fill, width=max(2, s * 0.09))


def icon_search(a, cx, cy, s, fill='#ffffff', width=None):
    w = width or max(2, s * 0.13)
    r = s * 0.30
    a.ellipse((cx - r, cy - r, cx + r, cy + r), outline=fill, width=w)
    a.line([(cx + r * 0.72, cy + r * 0.72), (cx + s * 0.5, cy + s * 0.5)], fill=fill, width=w)
    for (x, y) in ((cx + r * 0.72, cy + r * 0.72), (cx + s * 0.5, cy + s * 0.5)):
        a.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=fill)


def icon_clock(a, cx, cy, s, fill='#ffffff', width=None):
    w = width or max(2, s * 0.12)
    r = s * 0.46
    a.ellipse((cx - r, cy - r, cx + r, cy + r), outline=fill, width=w)
    a.line([(cx, cy - r * 0.5), (cx, cy), (cx + r * 0.38, cy + r * 0.22)], fill=fill, width=w)


def icon_user(a, cx, cy, s, fill='#ffffff'):
    r = s * 0.22
    a.ellipse((cx - r, cy - s * 0.44, cx + r, cy - s * 0.44 + 2 * r), fill=fill)
    a.rrect((cx - s * 0.40, cy + s * 0.06, cx + s * 0.40, cy + s * 0.56), s * 0.2, fill=fill)


def icon_grid(a, cx, cy, s, fill='#ffffff', hole='#111124'):
    g = s * 0.09
    b = s * 0.38
    for dx in (-1, 1):
        for dy in (-1, 1):
            a.rrect((cx + dx * b - b * 0.86 - g * 0.3, cy + dy * b - b * 0.86 - g * 0.3,
                     cx + dx * b + b * 0.86 - b + g * 0.3, cy + dy * b + b * 0.86 - b + g * 0.3), b * 0.34, fill=fill)


def icon_fire(a, cx, cy, s, fill='#ffffff'):
    # لهب مبسّط
    pts = [(cx, cy - s * 0.5), (cx + s * 0.22, cy - s * 0.12), (cx + s * 0.36, cy + s * 0.12), (cx + s * 0.26, cy + s * 0.40),
           (cx, cy + s * 0.5), (cx - s * 0.28, cy + s * 0.38), (cx - s * 0.38, cy + s * 0.10), (cx - s * 0.16, cy - s * 0.10), (cx - s * 0.08, cy - s * 0.32)]
    a.poly(pts, fill=fill)


# ============================== عناصر واجهة مشتركة ==============================

def brand_tile(a, cx, cy, size, label, c1, c2, radius=None, font_w='black', fsize=None, text_col='#ffffff', rot=0):
    """مربّع علامة تجارية متدرّج مع نص (ستيم، ببجي…)."""
    r = radius if radius is not None else size * 0.24
    box = (cx - size / 2, cy - size / 2, cx + size / 2, cy + size / 2)
    if rot:
        # نرسم على طبقة منفصلة ثم نديرها
        tile = Art(int(size + 12), int(size + 12), (0, 0, 0, 0))
        tile.grad_rrect((6, 6, 6 + size, 6 + size), r, [(0, c1), (1, c2)], angle=135)
        tile.img = tile.img.rotate(rot, resample=Image.BICUBIC, expand=False)
        a.img.alpha_composite(tile.img, (int(cx - tile.w / 2), int(cy - tile.h / 2)))
        return
    a.grad_rrect(box, r, [(0, c1), (1, c2)], angle=135)
    if label:
        fs = fsize or size * 0.32
        f = F(font_w, fs)
        d = ImageDraw.Draw(a.img)
        bb = d.textbbox((0, 0), label, font=f, direction='ltr', anchor='mm')
        # ضبط عمودي دقيق حسب الصندوق
        a.text((cx, cy - (bb[1] + bb[3]) / 2 + cy), label, f, fill=text_col, anchor='mm', direction='ltr')


def pill(a, x, y, text, font, fg='#ffffff', bg='#17172f', border=None, padx=16, pady=8, icon=None, align='right', grad=None, min_w=0):
    """شريحة مستديرة. align: right (تبدأ من x لليسار) / left (تبدأ من x لليمين) / center (x مركز)."""
    tw, th, bb = a.measure(text, font)
    ish = font.size * 0.95
    gap = font.size * 0.38 if icon else 0
    w = max(min_w, tw + padx * 2 + (ish + gap if icon else 0))
    h = font.size * 1.32 + pady * 2
    if align == 'right':
        x0 = x - w
    elif align == 'center':
        x0 = x - w / 2
    else:
        x0 = x
    box = (x0, y, x0 + w, y + h)
    if grad:
        a.grad_rrect(box, h / 2, grad, angle=135)
        if border:
            a.rrect(box, h / 2, outline=border, width=1)
    else:
        a.rrect(box, h / 2, fill=bg, outline=border, width=1)
    tx_right = x0 + w - padx
    cx_text = x0 + w / 2
    if icon:
        ix = x0 + padx + ish / 2
        icon(a, ix, y + h / 2, ish, fill=fg)
        tx_right = x0 + w - padx
        # النص بمحاذاة اليمين مع ترك مساحة الأيقونة يسارًا
        a.text((tx_right, y + h / 2), text, font, fill=fg, anchor='rm', direction='rtl')
    else:
        if align == 'center':
            a.text((cx_text, y + h / 2), text, font, fill=fg, anchor='mm', direction=dir_for(text))
        else:
            # محاذاة النص حسب اتجاهه
            if is_rtl(text):
                a.text((x0 + w - padx, y + h / 2), text, font, fill=fg, anchor='rm', direction='rtl')
            else:
                a.text((x0 + w / 2, y + h / 2), text, font, fill=fg, anchor='mm', direction='ltr')
    return w, h


def rtl_wrap(a, text, font, max_w):
    words = text.split()
    lines, cur = [], ''
    for w in words:
        trial = (cur + ' ' + w).strip()
        tw, _, _ = a.measure(trial, font)
        if tw <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def rtl_paragraph(a, x_right, y, text, font, fill, max_w, line_h=None, align='right'):
    lh = line_h or font.size * 1.55
    for i, ln in enumerate(rtl_wrap(a, text, font, max_w)):
        if align == 'center':
            a.text((x_right, y + i * lh), ln, font, fill=fill, anchor='ma', direction='rtl')
        else:
            a.text((x_right, y + i * lh), ln, font, fill=fill, anchor='ra', direction='rtl')
    return len(rtl_wrap(a, text, font, max_w)) * lh


def grid_lines(a, step=44, color=(255, 255, 255, 14), width=1, mask_top=True):
    for x in range(0, a.w, step):
        a.line([(x, 0), (x, a.h)], fill=color, width=width)
    for y in range(0, a.h, step):
        a.line([(0, y), (a.w, y)], fill=color, width=width)


def rounded(img, radius, box=None):
    """يقصّ صورة RGBA بزوايا مستديرة."""
    w, h = img.size
    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, w - 1, h - 1), radius, fill=255)
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out


def circular(img):
    w, h = img.size
    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, w - 1, h - 1), fill=255)
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out


def brand_logo(size, radius=None):
    """شعار PROGAMING (مثل public/img/logo.svg)."""
    r = radius if radius is not None else size * 0.234
    a = Art(size, size, (0, 0, 0, 0))
    a.rrect((0, 0, size, size), r, fill='#0b0b1a')
    bw = max(2, size * 0.035)
    a.grad_rrect((bw, bw, size - bw, size - bw), r * 0.9, [(0, '#7c3aed'), (1, '#06b6d4')], angle=45, outline=None)
    # إعادة رسم داخلية داكنة ليبقى الإطار متدرّجًا
    a.rrect((bw * 2.1, bw * 2.1, size - bw * 2.1, size - bw * 2.1), r * 0.78, fill='#0b0b1a')
    # البرق
    sx = size / 128.0
    pts = [(70 * sx, 16 * sx), (34 * sx, 70 * sx), (60 * sx, 70 * sx), (54 * sx, 112 * sx), (96 * sx, 54 * sx), (68 * sx, 54 * sx)]
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    g = gradient(int(max(xs) - min(xs)) + 2, int(max(ys) - min(ys)) + 2, [(0, '#ec4899'), (1, '#f59e0b')], angle=120)
    mask = Image.new('L', a.img.size, 0)
    ImageDraw.Draw(mask).polygon(pts, fill=255)
    lay = Image.new('RGBA', a.img.size, (0, 0, 0, 0))
    gfull = Image.new('RGBA', a.img.size, (0, 0, 0, 0))
    gfull.paste(g, (int(min(xs)) - 1, int(min(ys)) - 1))
    lay.paste(gfull, (0, 0), mask)
    a.img.alpha_composite(lay)
    a.text((size / 2, 115 * sx), 'PG', F('black', 15 * sx), fill='#e2e8f0', anchor='mm', direction='ltr')
    return a.img

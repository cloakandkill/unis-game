"""Makes the home screen icon, the favicon and the notification badge from GAME.iconText in js/data.js.

    python3 tools/make_icons.py            (from the repo root; needs: pip install fonttools, and rsvg-convert)

Writes, in icons/:
    icon.svg, icon-192.png, icon-512.png           the normal icon (rounded corners)
    icon-maskable.svg, icon-maskable-192.png,      full-bleed versions for Android, which cuts its own shape
    icon-maskable-512.png, icon-180.png            (circle, squircle...); icon-180 is the iPhone one (iOS rounds it)
    favicon-32.png                                 the browser tab
    badge.svg, badge-96.png                        the small white mark in Android's notification bar
    preview.png                                    every size side by side, in a square and a round mask, to look at

The word is drawn as shapes from tools/fonts/Fredoka.ttf (the game's own font, SIL Open Font License,
see tools/fonts/OFL.txt), so the SVGs look the same on every computer. Colours are in COLOURS below.
Guide: docs/GAME-NAME.md, "The icon".
"""
import os, re, subprocess, sys, io

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONS = os.path.join(ROOT, 'icons')
FONT = os.path.join(ROOT, 'tools', 'fonts', 'Fredoka.ttf')

COLOURS = {
    'bgInner': '#3b2a6b', 'bgOuter': '#151020',      # the purple night behind the word
    'goldTop': '#fff1b8', 'goldMid': '#ffd84a', 'goldLow': '#e09a2a',   # the word, top to bottom
    'outline': '#2a1606',                             # the word's dark edge
    'ring': '#ffd84a',                                # the faint coin ring behind the word
    'stars': '#ffffff',
}
WEIGHT = 650          # Fredoka weight, 300 (thin) to 700 (bold)
SAFE = 0.36           # the word fits inside a circle this big (part of the icon width) so round masks never cut it

def icon_text():
    m = re.search(r'const GAME = \{[^}]*iconText:\s*"([^"]+)"', open(os.path.join(ROOT, 'js', 'data.js'), encoding='utf8').read())
    if not m: sys.exit('js/data.js has no GAME.iconText. See docs/GAME-NAME.md.')
    return m.group(1)

def word_path(text):
    """the word as one SVG path, centred on (0, 0), plus its width and height"""
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    from fontTools.pens.boundsPen import BoundsPen
    f = TTFont(FONT)
    if 'fvar' in f: f = instancer.instantiateVariableFont(f, {'wght': WEIGHT, 'wdth': 100})
    gs, cmap, hmtx = f.getGlyphSet(), f.getBestCmap(), f['hmtx']
    def draw(pen):
        x = 0
        for ch in text:
            g = cmap.get(ord(ch))
            if not g: continue
            gs[g].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))   # flip: fonts point up, SVG points down
            x += hmtx[g][0]
    b = BoundsPen(gs); draw(b); x0, y0, x1, y1 = b.bounds
    p = SVGPathPen(gs); draw(TransformPen(p, (1, 0, 0, 1, -(x0 + x1) / 2, -(y0 + y1) / 2)))
    return p.getCommands(), x1 - x0, y1 - y0

def svg(text, rounded=True, badge=False):
    d, w, h = word_path(text)
    import math
    # scale the word so its box fits in the safe circle, and is never taller than a third of the icon
    r = 512 * SAFE
    s = min((2 * r) / math.hypot(w, h), 512 * 0.34 / h)
    if badge:
        s = min(440 / w, 300 / h)
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="96" height="96">'
                f'<path transform="translate(256 256) scale({s:.4f})" d="{d}" fill="#fff"/></svg>\n')
    C = COLOURS
    stars = ''.join(f'<circle cx="{x}" cy="{y}" r="{rr}"/>' for x, y, rr in [(96, 112, 6), (420, 96, 5), (440, 410, 6), (78, 420, 4), (300, 64, 3), (190, 450, 3)])
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <!-- made by tools/make_icons.py from GAME.iconText ("{text}") in js/data.js: change it there, then run the script -->
  <defs>
    <radialGradient id="bg" cx="50%" cy="42%" r="72%"><stop offset="0" stop-color="{C['bgInner']}"/><stop offset="1" stop-color="{C['bgOuter']}"/></radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{C['goldTop']}"/><stop offset=".5" stop-color="{C['goldMid']}"/><stop offset="1" stop-color="{C['goldLow']}"/></linearGradient>
  </defs>
  <rect width="512" height="512" {'rx="110"' if rounded else ''} fill="url(#bg)"/>
  <g fill="{C['stars']}" opacity=".75">{stars}</g>
  <circle cx="256" cy="256" r="{r + 14:.0f}" fill="none" stroke="{C['ring']}" stroke-width="8" opacity=".28"/>
  <circle cx="256" cy="256" r="{r - 6:.0f}" fill="none" stroke="{C['ring']}" stroke-width="5" stroke-dasharray="14 12" opacity=".22"/>
  <g transform="translate(256 {256 + 10}) scale({s:.4f})"><path d="{d}" fill="{C['outline']}" opacity=".55"/></g>
  <g transform="translate(256 256) scale({s:.4f})"><path d="{d}" fill="url(#gold)" stroke="{C['outline']}" stroke-width="{26 / s:.1f}" stroke-linejoin="round" paint-order="stroke"/></g>
</svg>
'''

def render(src, out, size):
    subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size), '-o', os.path.join(ICONS, out), os.path.join(ICONS, src)], check=True)

def preview():
    from PIL import Image, ImageDraw
    tiles = [('icon-512.png', 128, None), ('icon-maskable-512.png', 128, 'circle'), ('icon-180.png', 90, 'squircle'),
             ('icon-192.png', 48, None), ('icon-maskable-192.png', 48, 'circle'), ('favicon-32.png', 32, None), ('favicon-32.png', 16, None), ('badge-96.png', 24, 'dark')]
    W = sum(t[1] for t in tiles) + 20 * (len(tiles) + 1)
    img = Image.new('RGBA', (W, 170), (236, 232, 240, 255)); x = 20
    for f, sz, mask in tiles:
        im = Image.open(os.path.join(ICONS, f)).convert('RGBA').resize((sz, sz), Image.LANCZOS)
        if mask == 'dark':
            bg = Image.new('RGBA', (sz, sz), (40, 40, 48, 255)); bg.alpha_composite(im); im = bg
        if mask in ('circle', 'squircle'):
            m = Image.new('L', (sz, sz), 0); dr = ImageDraw.Draw(m)
            (dr.ellipse if mask == 'circle' else lambda b, fill: dr.rounded_rectangle(b, radius=sz * .22, fill=fill))((0, 0, sz - 1, sz - 1), fill=255)
            im.putalpha(m)
        img.alpha_composite(im, (x, (170 - sz) // 2)); x += sz + 20
    img.save(os.path.join(ICONS, 'preview.png'))

if __name__ == '__main__':
    t = icon_text()
    open(os.path.join(ICONS, 'icon.svg'), 'w').write(svg(t, rounded=True))
    open(os.path.join(ICONS, 'icon-maskable.svg'), 'w').write(svg(t, rounded=False))
    open(os.path.join(ICONS, 'badge.svg'), 'w').write(svg(t, badge=True))
    for src, out, size in [('icon.svg', 'icon-192.png', 192), ('icon.svg', 'icon-512.png', 512), ('icon-maskable.svg', 'icon-maskable-192.png', 192),
                           ('icon-maskable.svg', 'icon-maskable-512.png', 512), ('icon-maskable.svg', 'icon-180.png', 180),
                           ('icon.svg', 'favicon-32.png', 32), ('badge.svg', 'badge-96.png', 96)]:
        render(src, out, size)
    preview()
    print(f'Made the icons for "{t}" in icons/. Look at icons/preview.png.')

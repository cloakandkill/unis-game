"""Makes the home screen icon, the favicon and the notification badge from GAME.iconText and GAME.iconStyle in js/data.js.

    python3 tools/make_icons.py                      (from the repo root; needs: pip install fonttools pillow, and rsvg-convert)
    python3 tools/make_icons.py --style coin --out /tmp/try    try a style without touching icons/
    python3 tools/make_icons.py --compare            draw every style side by side (icons/styles.png) and change nothing else

STYLES (GAME.iconStyle):
    medallion the first EPIC icon polished: the gold Ancient Coin with its spiral sigil on the starry night,
              the word big and gold under it; its notification mark is the spiral (BADGES)   <- in use
    blend     the coin with the portal U (five lands' colours) set into it, "ni" in its light
    plain     the word in gold on the purple night, with a thin coin ring (the first Uni-mons icon)
    coin      the word stamped into a big Ancient Coin: gold rim with notches, a deep amber face, a shine
    creature  the word on the belly of a round mint Uni with a gold horn, big eyes and rosy cheeks
    portal    a big U shaped as a portal in the five lands' colours, glowing inside, with "ni" in the light
              (portal uses the first letter as the portal and the rest of iconText inside it)

Writes, in icons/:
    icon.svg, icon-192.png, icon-512.png           the normal icon (rounded corners)
    icon-maskable.svg, icon-maskable-192.png,      full-bleed versions for Android, which cuts its own shape
    icon-maskable-512.png, icon-180.png            (circle, squircle...); icon-180 is the iPhone one (iOS rounds it)
    favicon-32.png                                 the browser tab
    badge.svg, badge-96.png                        the small white mark in Android's notification bar
    preview.png                                    every size side by side, in a square and a round mask, to look at

The letters are drawn as shapes from tools/fonts/Fredoka.ttf (the game's own font, SIL Open Font License,
see tools/fonts/OFL.txt), so the SVGs look the same on every computer. Colours are in each style's COLOURS.
Guide: docs/GAME-NAME.md, "The icon".
"""
import os, re, subprocess, sys, math, argparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONS = os.path.join(ROOT, 'icons')
FONT = os.path.join(ROOT, 'tools', 'fonts', 'Fredoka.ttf')
WEIGHT = 700          # Fredoka weight, 300 (thin) to 700 (bold)
MASK_SAFE = 0.86      # maskable icons shrink the picture to this so a round mask never cuts what matters

# ---------- colours of each style (change freely) ----------
COLOURS = {
    'plain':    {'bgInner': '#3b2a6b', 'bgOuter': '#151020', 'goldTop': '#fff1b8', 'goldMid': '#ffd84a', 'goldLow': '#e09a2a', 'outline': '#2a1606', 'ring': '#ffd84a'},
    'coin':     {'bgInner': '#3a2766', 'bgOuter': '#120b22', 'rimHi': '#fff4c2', 'rim': '#f2c14a', 'rimLow': '#a86a14', 'edge': '#3d2306',
                 'faceTop': '#d7922a', 'faceLow': '#8a4f10', 'wordTop': '#fffbe6', 'wordLow': '#ffd45a', 'ink': '#3d2306'},
    'creature': {'bgTop': '#4a2f8f', 'bgLow': '#1c1238', 'body': '#4fd6b0', 'bodyLow': '#1f9c83', 'ink': '#1a1030', 'belly': '#e9fff6',
                 'horn': '#ffd84a', 'hornLow': '#e0952a', 'cheek': '#ff7fa8', 'wordTop': '#fff3b8', 'wordLow': '#ffc53a'},
    # the five lands' own colours, as separate bands round the U (left top to right top):
    # Dark Universe violet, Wizarding World plum, Isle of Berk sea teal, Super Nintendo World red, Celestial Park gold
    'portal':   {'bgInner': '#2a1d55', 'bgOuter': '#0c0818', 'ink': '#0b0716', 'glow': '#fff7d6', 'glow2': '#ffd84a', 'letters': '#2a1048',
                 'lands': ['#7a52c0', '#c050c8', '#2fa39a', '#e8402a', '#f2c64a'], 'gap': 7},
    # the first EPIC icon: a gold medallion with the spiral sigil on the starry night
    'medallion': {'bgInner': '#3b2a6b', 'bgOuter': '#151020', 'coinHi': '#fff0b0', 'coin': '#e8b84a', 'coinLow': '#94621a', 'edge': '#4a2c08',
                  'ring': '#a8701e', 'spiral': '#5a3a10', 'wordTop': '#fff3b8', 'wordMid': '#ffd84a', 'wordLow': '#e09a2a', 'outline': '#2a1606', 'stars': '#ffffff'},
}

def game_setting(key, default=None):
    m = re.search(r'const GAME = \{[^}]*' + key + r':\s*"([^"]+)"', open(os.path.join(ROOT, 'js', 'data.js'), encoding='utf8').read())
    return m.group(1) if m else default

# ---------- letters as shapes ----------
_font = None
def font():
    global _font
    if _font is None:
        from fontTools.ttLib import TTFont
        from fontTools.varLib import instancer
        f = TTFont(FONT)
        if 'fvar' in f: f = instancer.instantiateVariableFont(f, {'wght': WEIGHT, 'wdth': 100})
        _font = f
    return _font

def word(text):
    """the word as one SVG path centred on (0, 0) (in font units, y down), plus its width and height"""
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    from fontTools.pens.boundsPen import BoundsPen
    f = font(); gs, cmap, hmtx = f.getGlyphSet(), f.getBestCmap(), f['hmtx']
    def draw(pen):
        x = 0
        for ch in text:
            g = cmap.get(ord(ch))
            if not g: continue
            gs[g].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
            x += hmtx[g][0] - 20   # a little tighter than normal: reads better as a logo
    b = BoundsPen(gs); draw(b); x0, y0, x1, y1 = b.bounds
    p = SVGPathPen(gs); draw(TransformPen(p, (1, 0, 0, 1, -(x0 + x1) / 2, -(y0 + y1) / 2)))
    return p.getCommands(), x1 - x0, y1 - y0

def placed(text, cx, cy, width=None, height=None):
    """transform + path that draws the word centred at (cx, cy), fitted to width and/or height (pixels)"""
    d, w, h = word(text)
    s = min([v for v in [(width / w) if width else None, (height / h) if height else None] if v])
    return f'translate({cx:.1f} {cy:.1f}) scale({s:.4f})', d, s

def shell(inner, defs, rounded, bg):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">\n'
            f'  <!-- made by tools/make_icons.py: change GAME.iconText / GAME.iconStyle in js/data.js, then run it -->\n'
            f'  <defs>{defs}</defs>\n  <rect width="512" height="512" {"rx=\"112\"" if rounded else ""} fill="{bg}"/>\n{inner}\n</svg>\n')

def shrink(inner, k):
    return f'  <g transform="translate(256 256) scale({k}) translate(-256 -256)">\n{inner}\n  </g>' if k != 1 else inner

# ---------- the styles ----------
def plain(text, maskable):
    C = COLOURS['plain']; t, d, s = placed(text, 256, 256, width=330, height=150)
    defs = (f'<radialGradient id="bg" cx="50%" cy="42%" r="72%"><stop offset="0" stop-color="{C["bgInner"]}"/><stop offset="1" stop-color="{C["bgOuter"]}"/></radialGradient>'
            f'<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{C["goldTop"]}"/><stop offset=".5" stop-color="{C["goldMid"]}"/><stop offset="1" stop-color="{C["goldLow"]}"/></linearGradient>')
    inner = (f'  <circle cx="256" cy="256" r="198" fill="none" stroke="{C["ring"]}" stroke-width="8" opacity=".28"/>\n'
             f'  <g transform="translate(0 10)"><path transform="{t}" d="{d}" fill="{C["outline"]}" opacity=".55"/></g>\n'
             f'  <path transform="{t}" d="{d}" fill="url(#gold)" stroke="{C["outline"]}" stroke-width="{26 / s:.1f}" stroke-linejoin="round" paint-order="stroke"/>')
    return shell(shrink(inner, MASK_SAFE if maskable else 1), defs, not maskable, 'url(#bg)')

def coin(text, maskable):
    C = COLOURS['coin']; R = 222 if not maskable else 214
    t, d, s = placed(text, 256, 262, width=R * 1.36, height=R * 0.64)
    notches = ''.join(
        f'<path d="M{256 + (R - 30) * math.cos(a - .07):.1f} {256 + (R - 30) * math.sin(a - .07):.1f} L{256 + (R - 6) * math.cos(a - .05):.1f} {256 + (R - 6) * math.sin(a - .05):.1f} '
        f'L{256 + (R - 6) * math.cos(a + .05):.1f} {256 + (R - 6) * math.sin(a + .05):.1f} L{256 + (R - 30) * math.cos(a + .07):.1f} {256 + (R - 30) * math.sin(a + .07):.1f}Z"/>'
        for a in [i * math.pi * 2 / 20 for i in range(20)])
    defs = (f'<radialGradient id="bg" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="{C["bgInner"]}"/><stop offset="1" stop-color="{C["bgOuter"]}"/></radialGradient>'
            f'<radialGradient id="rim" cx="35%" cy="28%" r="85%"><stop offset="0" stop-color="{C["rimHi"]}"/><stop offset=".45" stop-color="{C["rim"]}"/><stop offset="1" stop-color="{C["rimLow"]}"/></radialGradient>'
            f'<linearGradient id="face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{C["faceTop"]}"/><stop offset="1" stop-color="{C["faceLow"]}"/></linearGradient>'
            f'<linearGradient id="word" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{C["wordTop"]}"/><stop offset="1" stop-color="{C["wordLow"]}"/></linearGradient>'
            f'<linearGradient id="shine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>')
    face = R - 38
    inner = (f'  <ellipse cx="256" cy="{256 + R * .9:.0f}" rx="{R * .8:.0f}" ry="{R * .12:.0f}" fill="#000" opacity=".35"/>\n'
             f'  <circle cx="256" cy="268" r="{R}" fill="{C["rimLow"]}"/>\n'          # the coin's thickness below it
             f'  <circle cx="256" cy="256" r="{R}" fill="url(#rim)" stroke="{C["edge"]}" stroke-width="10"/>\n'
             f'  <g fill="{C["rimLow"]}" opacity=".55">{notches}</g>\n'
             f'  <circle cx="256" cy="256" r="{face}" fill="url(#face)" stroke="{C["edge"]}" stroke-width="9"/>\n'
             f'  <circle cx="256" cy="262" r="{face - 8}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="12"/>\n'   # the face sits lower than the rim
             f'  <g transform="translate(0 12)"><path transform="{t}" d="{d}" fill="{C["edge"]}" opacity=".8"/></g>\n'
             f'  <path transform="{t}" d="{d}" fill="url(#word)" stroke="{C["ink"]}" stroke-width="{18 / s:.1f}" stroke-linejoin="round" paint-order="stroke"/>\n'
             f'  <path d="M{256 - R * .78:.0f} {256 - R * .2:.0f} A{R * .86:.0f} {R * .86:.0f} 0 0 1 {256 - R * .2:.0f} {256 - R * .8:.0f}" fill="none" stroke="#fffbe6" stroke-opacity=".8" stroke-width="10" stroke-linecap="round"/>')
    return shell(shrink(inner, 1), defs, not maskable, 'url(#bg)')

def creature(text, maskable):
    C = COLOURS['creature']
    t, d, s = placed(text, 256, 352, width=228, height=96)
    defs = (f'<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{C["bgTop"]}"/><stop offset="1" stop-color="{C["bgLow"]}"/></linearGradient>'
            f'<radialGradient id="body" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#b8ffe8"/><stop offset=".35" stop-color="{C["body"]}"/><stop offset="1" stop-color="{C["bodyLow"]}"/></radialGradient>'
            f'<linearGradient id="horn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c8"/><stop offset=".5" stop-color="{C["horn"]}"/><stop offset="1" stop-color="{C["hornLow"]}"/></linearGradient>'
            f'<linearGradient id="word" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{C["wordTop"]}"/><stop offset="1" stop-color="{C["wordLow"]}"/></linearGradient>')
    ink = C['ink']
    # one round body with two soft ears, drawn as a single outline so its shape reads at any size
    body = ('M256 108 C318 108 352 120 372 136 L404 82 C414 66 436 72 436 92 L430 178 C452 210 462 246 462 284 '
            'C462 392 372 452 256 452 C140 452 50 392 50 284 C50 246 60 210 82 178 L76 92 C76 72 98 66 108 82 L140 136 C160 120 194 108 256 108Z')
    inner = (f'  <ellipse cx="256" cy="462" rx="170" ry="22" fill="#000" opacity=".35"/>\n'
             f'  <path d="M226 130 L258 24 C263 10 281 12 284 26 L306 132Z" fill="url(#horn)" stroke="{ink}" stroke-width="12" stroke-linejoin="round"/>\n'
             f'  <path d="M246 76 L290 66 M238 104 L298 94" stroke="{C["hornLow"]}" stroke-width="8" stroke-linecap="round"/>\n'
             f'  <path d="{body}" fill="url(#body)" stroke="{ink}" stroke-width="14" stroke-linejoin="round"/>\n'
             f'  <path d="M104 104 L116 164 L146 148Z M408 104 L396 164 L366 148Z" fill="#ff9fc2" opacity=".8"/>\n'   # inside the ears
             f'  <ellipse cx="256" cy="352" rx="150" ry="74" fill="{C["belly"]}" opacity=".95"/>\n'
             f'  <g fill="{ink}"><ellipse cx="186" cy="232" rx="34" ry="42"/><ellipse cx="326" cy="232" rx="34" ry="42"/></g>\n'
             f'  <g fill="#fff"><circle cx="198" cy="216" r="13"/><circle cx="338" cy="216" r="13"/><circle cx="178" cy="252" r="6"/><circle cx="318" cy="252" r="6"/></g>\n'
             f'  <g fill="{C["cheek"]}" opacity=".85"><ellipse cx="124" cy="286" rx="26" ry="16"/><ellipse cx="388" cy="286" rx="26" ry="16"/></g>\n'
             f'  <path d="M240 268 Q256 282 272 268" fill="none" stroke="{ink}" stroke-width="9" stroke-linecap="round"/>\n'
             f'  <path transform="{t}" d="{d}" fill="url(#word)" stroke="{ink}" stroke-width="{20 / s:.1f}" stroke-linejoin="round" paint-order="stroke"/>')
    return shell(shrink(inner, 0.80 if maskable else 0.94), defs, not maskable, 'url(#bg)')

def u_portal(C, L, Rx, top, bot, W):
    """the U's bands, its dark edge and the glowing doorway inside, as SVG (shared by portal and blend)"""
    r = (Rx - L) / 2
    pts = [(L, top), (L, bot)] + [(256 - r * math.cos(a), bot + r * math.sin(a)) for a in [i * math.pi / 48 for i in range(1, 48)]] + [(Rx, bot), (Rx, top)]
    seg = [0]
    for i in range(1, len(pts)): seg.append(seg[-1] + math.dist(pts[i - 1], pts[i]))
    total = seg[-1]
    def part(a, b):
        out = []
        for i in range(len(pts) - 1):
            if seg[i + 1] < a or seg[i] > b: continue
            for j in (i, i + 1):
                u = min(max(seg[j], a), b); k = (u - seg[i]) / (seg[i + 1] - seg[i] or 1)
                q = (pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k)
                if not out or math.dist(out[-1], q) > .1: out.append(q)
        return 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in out)
    centre = part(0, total)
    n, g = len(C['lands']), C.get('gap', 6)
    bands = ''.join(f'<path d="{part(total * i / n + (g / 2 if i else 0), total * (i + 1) / n - (g / 2 if i < n - 1 else 0))}" stroke="{col}"'
                    f'/>' for i, col in enumerate(C['lands']))
    bands += f'<circle cx="{L}" cy="{top}" r="{W / 2}" fill="{C["lands"][0]}"/><circle cx="{Rx}" cy="{top}" r="{W / 2}" fill="{C["lands"][-1]}"/>'   # round tops
    li, ri = L + W / 2 - 2, Rx - W / 2 + 2; rr = (ri - li) / 2
    door = f'M{li} {top} L{li} {bot} A{rr} {rr} 0 0 0 {ri} {bot} L{ri} {top}Z'
    edge = f'<path d="{centre}" fill="none" stroke="{C["ink"]}" stroke-width="{W + 22}" stroke-linecap="round" stroke-linejoin="round"/>'
    body = (f'<g fill="none" stroke-width="{W}" stroke-linejoin="round">{bands}</g>'
            f'<path d="{part(0, total)}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="{W * .18:.0f}" transform="translate({-W * .22:.0f} 0)" stroke-linecap="round" '
            f'stroke-dasharray="{(bot - top):.0f} {total * 2:.0f}"/>')   # a sheen down the left arm only
    return door, edge, body

def sparkle(x, y, k):
    return f'<path d="M{x} {y - k} Q{x + k * .16} {y - k * .16} {x + k} {y} Q{x + k * .16} {y + k * .16} {x} {y + k} Q{x - k * .16} {y + k * .16} {x - k} {y} Q{x - k * .16} {y - k * .16} {x} {y - k}Z"/>'

def portal(text, maskable):
    C = COLOURS['portal']; first, rest = text[:1], text[1:]
    door, edge, body = u_portal(C, 132, 380, 118, 292, 80)
    t, d, s = placed(rest or first, 256, 268, width=136, height=104)
    defs = (f'<radialGradient id="bg" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="{C["bgInner"]}"/><stop offset="1" stop-color="{C["bgOuter"]}"/></radialGradient>'
            f'<radialGradient id="glow" cx="50%" cy="78%" r="80%"><stop offset="0" stop-color="{C["glow"]}"/><stop offset=".5" stop-color="{C["glow2"]}"/><stop offset="1" stop-color="{C["glow2"]}" stop-opacity="0"/></radialGradient>'
            f'<radialGradient id="halo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="{C["glow2"]}" stop-opacity=".4"/><stop offset="1" stop-color="{C["glow2"]}" stop-opacity="0"/></radialGradient>')
    inner = (f'  <circle cx="256" cy="250" r="230" fill="url(#halo)"/>\n  <path d="{door}" fill="url(#glow)"/>\n'
             f'  <g fill="#fff">{sparkle(302, 168, 24)}{sparkle(214, 196, 13)}</g>\n  {edge}\n  {body}\n'
             f'  <path transform="{t}" d="{d}" fill="{C["letters"]}" stroke="#fff" stroke-width="{14 / s:.1f}" stroke-linejoin="round" paint-order="stroke"/>')
    return shell(shrink(inner, 0.84 if maskable else 0.98), defs, not maskable, 'url(#bg)')

SPIRAL = 'M256 170 a70 70 0 1 1 -70 70 a48 48 0 1 0 48 -48 a26 26 0 1 1 -26 26'   # the Ancient Coin's sigil, centred on (256, 240), about 70 across

def medallion_defs(C):
    return (f'<radialGradient id="bg" cx="50%" cy="40%" r="72%"><stop offset="0" stop-color="{C["bgInner"]}"/><stop offset="1" stop-color="{C["bgOuter"]}"/></radialGradient>'
            f'<radialGradient id="coin" cx="38%" cy="30%" r="78%"><stop offset="0" stop-color="{C["coinHi"]}"/><stop offset=".55" stop-color="{C["coin"]}"/><stop offset="1" stop-color="{C["coinLow"]}"/></radialGradient>'
            f'<linearGradient id="word" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{C["wordTop"]}"/><stop offset=".5" stop-color="{C["wordMid"]}"/><stop offset="1" stop-color="{C["wordLow"]}"/></linearGradient>')

def coin_disc(C, cx, cy, R):
    """the gold medallion: thickness, rim, dashed ring, shine"""
    return (f'  <circle cx="{cx}" cy="{cy + R * .07:.0f}" r="{R}" fill="{C["coinLow"]}" stroke="{C["edge"]}" stroke-width="10"/>\n'
            f'  <circle cx="{cx}" cy="{cy}" r="{R}" fill="url(#coin)" stroke="{C["edge"]}" stroke-width="10"/>\n'
            f'  <circle cx="{cx}" cy="{cy}" r="{R * .8:.0f}" fill="none" stroke="{C["ring"]}" stroke-width="{max(7, R * .05):.0f}" stroke-dasharray="{R * .11:.0f} {R * .07:.0f}"/>\n'
            f'  <path d="M{cx - R * .72:.0f} {cy - R * .3:.0f} A{R * .8:.0f} {R * .8:.0f} 0 0 1 {cx - R * .3:.0f} {cy - R * .72:.0f}" fill="none" stroke="#fffbe6" stroke-opacity=".85" stroke-width="{R * .07:.0f}" stroke-linecap="round"/>')

def medallion(text, maskable):
    C = COLOURS['medallion']; R = 140
    t, d, s = placed(text, 256, 404, width=300, height=118)
    stars = ''.join(sparkle(x, y, k) for x, y, k in [(92, 96, 18), (424, 110, 14), (436, 236, 9), (70, 250, 10)])
    k = R * .62 / 70     # the spiral fills most of the coin's face
    inner = (f'  <g fill="{C["stars"]}" opacity=".9">{stars}</g>\n' + coin_disc(C, 256, 196, R) + '\n'
             f'  <g transform="translate(256 196) scale({k:.3f}) translate(-256 -240)"><path d="{SPIRAL}" fill="none" stroke="{C["spiral"]}" stroke-width="{18 / k:.1f}" stroke-linecap="round"/></g>\n'
             f'  <g transform="translate(0 9)"><path transform="{t}" d="{d}" fill="{C["outline"]}" opacity=".6"/></g>\n'
             f'  <path transform="{t}" d="{d}" fill="url(#word)" stroke="{C["outline"]}" stroke-width="{24 / s:.1f}" stroke-linejoin="round" paint-order="stroke"/>')
    return shell(shrink(inner, 0.82 if maskable else 1), medallion_defs(C), not maskable, 'url(#bg)')

def blend(text, maskable):
    """the medallion with the portal U set into its face: the coin's spiral engraved behind, the U in the five lands' colours, "ni" in its light"""
    C, P = COLOURS['medallion'], COLOURS['portal']; first, rest = text[:1], text[1:]
    R = 226
    door, edge, body = u_portal(P, 160, 352, 154, 292, 64)
    t, d, s = placed(rest or first, 256, 280, width=108, height=84)
    k = R * .86 / 70
    defs = medallion_defs(C) + (
        f'<linearGradient id="glow" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="{P["glow"]}"/><stop offset=".55" stop-color="{P["glow2"]}"/><stop offset="1" stop-color="{P["glow2"]}" stop-opacity="0"/></linearGradient>')
    inner = (f'  <circle cx="256" cy="{252 + R * .07:.0f}" r="{R}" fill="{C["coinLow"]}" stroke="{C["edge"]}" stroke-width="10"/>\n'
             f'  <circle cx="256" cy="252" r="{R}" fill="url(#coin)" stroke="{C["edge"]}" stroke-width="10"/>\n'
             f'  <circle cx="256" cy="252" r="{R - 26}" fill="none" stroke="{C["ring"]}" stroke-width="8" opacity=".8"/>\n'
             f'  <g opacity=".3"><g transform="translate(256 262) scale({k:.3f}) translate(-256 -240)"><path d="{SPIRAL}" fill="none" stroke="{C["spiral"]}" stroke-width="{16 / k:.1f}" stroke-linecap="round"/></g></g>\n'
             f'  <path d="M{256 - R * .74:.0f} {252 - R * .34:.0f} A{R * .82:.0f} {R * .82:.0f} 0 0 1 {256 - R * .34:.0f} {252 - R * .74:.0f}" fill="none" stroke="#fffbe6" stroke-opacity=".85" stroke-width="12" stroke-linecap="round"/>\n'
             f'  <path d="{door}" fill="url(#glow)"/>\n'
             f'  <g fill="#fff">{sparkle(298, 196, 15)}</g>\n  {edge}\n  {body}\n'
             f'  <path transform="{t}" d="{d}" fill="{P["letters"]}" stroke="#fff" stroke-width="{12 / s:.1f}" stroke-linejoin="round" paint-order="stroke"/>')
    return shell(shrink(inner, 0.86 if maskable else 1), defs, not maskable, 'url(#bg)')

STYLES = {'plain': plain, 'medallion': medallion, 'blend': blend, 'portal': portal, 'coin': coin, 'creature': creature}

BADGE_SWIRL = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="86 80 340 340" width="96" height="96"><circle cx="256" cy="250" r="150" fill="none" stroke="#fff" stroke-width="26"/>'
               '<path d="M256 170 a70 70 0 1 1 -70 70 a48 48 0 1 0 48 -48 a26 26 0 1 1 -26 26" fill="none" stroke="#fff" stroke-width="24" stroke-linecap="round"/></svg>\n')
BADGES = {'medallion': 'swirl'}   # which notification mark each style uses: "swirl" (the coin's sigil) or the word (anything else)

def badge(text):
    t, d, s = placed(text, 256, 256, width=440, height=300)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="96" height="96"><path transform="{t}" d="{d}" fill="#fff"/></svg>\n'

# ---------- files ----------
def render(folder, src, out, size):
    subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size), '-o', os.path.join(folder, out), os.path.join(folder, src)], check=True)

def make(text, style, folder):
    os.makedirs(folder, exist_ok=True)
    fn = STYLES[style]
    open(os.path.join(folder, 'icon.svg'), 'w').write(fn(text, False))
    open(os.path.join(folder, 'icon-maskable.svg'), 'w').write(fn(text, True))
    open(os.path.join(folder, 'badge.svg'), 'w').write(BADGE_SWIRL if BADGES.get(style) == 'swirl' else badge(text))
    for src, out, size in [('icon.svg', 'icon-192.png', 192), ('icon.svg', 'icon-512.png', 512), ('icon-maskable.svg', 'icon-maskable-192.png', 192),
                           ('icon-maskable.svg', 'icon-maskable-512.png', 512), ('icon-maskable.svg', 'icon-180.png', 180),
                           ('icon.svg', 'favicon-32.png', 32), ('badge.svg', 'badge-96.png', 96)]:
        render(folder, src, out, size)

def row_tiles(folder):
    """(picture, size, shape, background, heading) for one row of the look-at sheet"""
    j = lambda f: os.path.join(folder, f)
    return [(j('icon-512.png'), 200, None, 'light', 'Big'), (j('icon-maskable-512.png'), 120, 'circle', 'dark', 'Round (Android)'),
            (j('icon-180.png'), 90, 'squircle', 'light', 'iPhone'), (j('icon-maskable-192.png'), 60, 'circle', 'light', 'Home screen'),
            (j('icon-192.png'), 48, None, 'dark', 'Small, dark'), (j('favicon-32.png'), 32, None, 'light', 'Browser tab'),
            (j('favicon-32.png'), 16, None, 'dark', 'Tiny'), (j('badge-96.png'), 24, None, 'dark', 'Notification')]

def sheet(rows, out):
    """rows: [(label, folder)] -> one picture with every size, shape and background for each"""
    from PIL import Image, ImageDraw, ImageFont, ImageChops
    tiles = row_tiles(rows[0][1]); lw, head = 110, 44
    widths = [max(150, t[1] + 30) for t in tiles]; cell = max(widths[0], 170)
    W, H = lw + sum(widths), head + len(rows) * cell
    img = Image.new('RGBA', (W, H), (255, 255, 255, 255)); dr = ImageDraw.Draw(img)
    try:
        big = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 40)
        small = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 17)
    except Exception: big = small = None
    x = lw
    for (f, sz, shape, bgk, name), w in zip(tiles, widths):
        dr.text((x + w // 2, head // 2), name, fill=(60, 56, 70), font=small, anchor='mm'); x += w
    for r, (label, folder) in enumerate(rows):
        y0 = head + r * cell
        dr.text((lw // 2, y0 + cell // 2), label, fill=(30, 26, 36), font=big, anchor='mm')
        x0 = lw
        for (f, sz, shape, bgk, name), w in zip(row_tiles(folder), widths):
            dr.rectangle((x0, y0, x0 + w - 1, y0 + cell - 1), fill=(244, 240, 247) if bgk == 'light' else (32, 30, 38))
            im = Image.open(f).convert('RGBA').resize((sz, sz), Image.LANCZOS)
            if shape:
                m = Image.new('L', (sz, sz), 0); md = ImageDraw.Draw(m)
                if shape == 'circle': md.ellipse((0, 0, sz - 1, sz - 1), fill=255)
                else: md.rounded_rectangle((0, 0, sz - 1, sz - 1), radius=int(sz * .22), fill=255)
                im.putalpha(ImageChops.multiply(im.split()[3], m))
            img.alpha_composite(im, (x0 + (w - sz) // 2, y0 + (cell - sz) // 2)); x0 += w
        dr.line((0, y0 + cell - 1, W, y0 + cell - 1), fill=(200, 196, 206))
    img.convert('RGB').save(out)

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--style'); ap.add_argument('--out'); ap.add_argument('--compare', action='store_true')
    a = ap.parse_args()
    text = game_setting('iconText', 'Uni')
    if a.compare:
        import tempfile
        tmp = tempfile.mkdtemp(); rows = []
        for st in STYLES:
            make(text, st, os.path.join(tmp, st)); rows.append((st, os.path.join(tmp, st)))
        sheet(rows, a.out or os.path.join(ICONS, 'styles.png')); print('Drew every style in', a.out or 'icons/styles.png'); sys.exit()
    style = a.style or game_setting('iconStyle', 'plain')
    if style not in STYLES: sys.exit(f'Unknown icon style "{style}". Pick one of: {", ".join(STYLES)}')
    folder = a.out or ICONS
    make(text, style, folder)
    sheet([('', folder)], os.path.join(folder, 'preview.png'))
    print(f'Made the "{style}" icons for "{text}" in {os.path.relpath(folder, ROOT)}/. Look at preview.png there.')

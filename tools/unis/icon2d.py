"""Turns flat colour + shape pictures from look.mjs into the game's 2D icons: flat colours, one hard shadow,
ink lines and a sticker edge. Called by `look.mjs --icons`; change the look in LOOK and run that again."""
import sys, os, glob
import numpy as np
from multiprocessing import Pool
from PIL import Image
from scipy import ndimage as ND

LOOK = dict(
    shadow=.30,                    # how far round the light the shadow starts (-1 to 1; higher = more shadow)
    shadowTint=(.74, .70, .84),    # colour multiplied into the shadow
    light=(-.45, .72, .53),        # where the light comes from: left, up, towards you
    lift=.10,                      # how much brighter the lit rim is (0 = off)
    line=1.0,                      # inner ink lines, in icon pixels (an icon is 192 of these wide, whatever its size)
    speck=9,                       # lines shorter than this (icon pixels) are left out
    lineDepth=.055,                # a step this deep (share of the Uni's size) gets a line
    edge=2.6, ink=(38, 30, 46),    # outer ink line: width in icon pixels, colour
    sticker=2.2, paper=(255, 255, 255),   # white sticker edge around it (0 = none)
    gap=60,                        # see-through gaps (between a wing and a tail) smaller than this many icon pixels are filled white
)

def disc(r):
    n = int(np.ceil(r)); y, x = np.mgrid[-n:n + 1, -n:n + 1]; return x * x + y * y <= r * r + .3

def close_gaps(m, most):
    lab, n = ND.label(ND.binary_fill_holes(m) & ~m); size = np.bincount(lab.ravel()); size[0] = most + 1; return m | (size[lab] <= most)

def make(job):
    stem, out, S = job; L = LOOK
    a = np.fromfile(stem + '.col', np.uint8); N = int(round((a.size / 4) ** .5)); K = N / 192; a = a.reshape(N, N, 4)[::-1].astype(np.float32); b = np.fromfile(stem + '.nd', np.uint8).reshape(N, N, 4)[::-1].astype(np.float32)
    mask = a[..., 3] > 127; rgb = a[..., :3]
    nx, ny = b[..., 0] / 127.5 - 1, b[..., 1] / 127.5 - 1; nx = ND.gaussian_filter(nx, K * .8); ny = ND.gaussian_filter(ny, K * .8); nz = np.sqrt(np.clip(1 - nx * nx - ny * ny, 0, 1)); lx, ly, lz = np.array(L['light']) / np.linalg.norm(L['light'])
    lit = nx * lx + ny * ly + nz * lz; flat = b[..., 0] + b[..., 1] < 1          # glowing parts carry no normal: no shadow on them
    sh = np.clip((L['shadow'] - lit) * 14 + .5, 0, 1) * ~flat; hi = np.clip((lit - .93) * 30, 0, 1) * L['lift'] * ~flat
    rgb = rgb * (1 - sh[..., None] * (1 - np.array(L['shadowTint'], np.float32))); rgb = rgb + (255 - rgb) * hi[..., None]
    z = b[..., 2] + b[..., 3] / 255; z = np.where(mask, z / 255, 1); near = ND.minimum_filter(z, size=3); step = (z - near > L['lineDepth']) & mask
    lab, n = ND.label(step, np.ones((3, 3)));
    if n: size = np.bincount(lab.ravel()); step &= size[lab] >= L['speck'] * K        # tiny marks are noise from fur and feathers, not drawing
    ln = ND.binary_dilation(step, disc(L['line'] * K / 2)) & mask; inkc = rgb * .32 + np.array(L['ink'], np.float32) * .25
    ln = ND.gaussian_filter(ln.astype(np.float32), .7)[..., None]; rgb = rgb * (1 - ln) + inkc * ln
    ink = ND.binary_dilation(mask, disc(L['edge'] * K)); st = ND.binary_dilation(ink, disc(L['sticker'] * K)) if L['sticker'] else ink; st = close_gaps(st, L['gap'] * K * K) if L['sticker'] else st
    o = np.zeros((N, N, 4), np.float32); o[st] = (*L['paper'], 255); o[ink] = (*L['ink'], 255); o[mask, :3] = rgb[mask]; o[..., :3][~st] = L['paper']
    im = Image.fromarray(np.clip(o, 0, 255).astype(np.uint8)).resize((S, S), Image.LANCZOS); im.save(os.path.join(out, os.path.basename(stem) + '.webp'), quality=84, alpha_quality=80, method=6)

if __name__ == '__main__':
    src, out, S = sys.argv[1], sys.argv[2], int(sys.argv[3]); jobs = [(f[:-4], out, S) for f in glob.glob(src + '/*.col')]
    with Pool() as p: p.map(make, jobs, chunksize=4)

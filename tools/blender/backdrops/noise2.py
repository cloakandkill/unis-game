"""small, fast value noise for whole arrays"""
import numpy as np
_g = np.random.default_rng(7).random((256, 256)).astype(np.float64)
def vnoise(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - i, y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); a = lambda p, q: _g[p & 255, q & 255]
    return (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - v) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * v
def fbm(x, y, o=4):
    """about -0.5 .. 0.5"""
    s, a, t = 0, .5, 0
    for k in range(o): s = s + a * vnoise(x * 2 ** k + 17.3 * k, y * 2 ** k + 9.1 * k); t += a; a *= .5
    return s / t - .5

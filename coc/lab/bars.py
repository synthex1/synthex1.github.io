"""Find health bars in battle frames: the most precise way to follow a unit once it is damaged.

A troop's bar (green fill) is drawn at a fixed screen offset from the troop, so its left end
tracks the troop to a pixel. A wall's or building's bar (purple fill) appears with the first hit
and its fill drops by one step per hit, which times every hit.

Colours are for frames brightened the way `vision.frame` / `vision.stream(enhance=True)` do it.
"""
import numpy as np
from scipy import ndimage as nd
import vision as V


def green(f):
    f = f.astype(np.int16)
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    return (g > 110) & (g - b >= 22) & (g - r >= 6)


def purple(f):
    f = f.astype(np.int16)
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    return (b - g >= 30) & (r - g >= 12) & (b > 100)


def find(f, kind='g'):
    """Bars in one frame: list of (x_left, y_top, width, height) in the frame's pixels."""
    m = (green if kind == 'g' else purple)(f)
    lab, n = nd.label(m)
    out = []
    for sl, k in zip(nd.find_objects(lab), range(1, n + 1)):
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if not (4 <= h <= 10 and w >= 12 and w >= 2.5 * h and (lab[sl] == k).sum() >= 0.6 * h * w):
            continue
        y0, x0, x1 = sl[0].start, sl[1].start, sl[1].stop
        if y0 < 3 or sl[0].stop + 3 >= f.shape[0]:
            continue
        fill = f[y0 + 1:sl[0].stop - 1, x0:x1].max(2).mean()
        top = f[y0 - 2, x0:x1].max(1).mean()
        bot = f[sl[0].stop + 1, x0:x1].max(1).mean()
        if top < fill - 40 and bot < fill - 40:  # bars have a dark outline above and below
            out.append((x0, y0, w, h))
    return out


def track(mov, kind='g', crop=None, step=2):
    """[(t, bars)] for a whole clip. crop = (w, h, x, y); bar coordinates are full-frame."""
    X, Y = (crop[2] // 2 * 2, crop[3] // 2 * 2) if crop else (0, 0)
    res = []
    for t, f in V.stream(mov, crop, step=step, enhance=True):
        res.append((t, [(x + X, y + Y, w, h) for x, y, w, h in find(f, kind)]))
    return res

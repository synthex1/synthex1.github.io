"""Read Clash battle recordings and screenshots onto the game's tile grid.

The battle camera is an orthographic isometric view: tile steps on screen are (+a, 0.75a)
and (-a, 0.75a) for some scale a. Wall tops (light grey, unsaturated) give the lattice.

Tile coordinates: i grows down-right on screen, j grows down-left. Tile (i, j) spans
[i, i+1) x [j, j+1) on the ground. Indices from one image are only defined up to an integer
shift; `align` finds the shift between two wall sets.
"""
import subprocess
import numpy as np
from PIL import Image

SLOPE = 0.75
NU = np.array([-0.6, 0.8])  # normal of the down-right lines (constant j): p = NU . (x, y)
NV = np.array([0.6, 0.8])   # normal of the down-left lines (constant i):  q = NV . (x, y)


def frame(mov, t, enhance=True):
    """One frame of a recording as an RGB array (rotation applied)."""
    vf = 'eq=brightness=0.06:contrast=1.3:gamma=1.4' if enhance else 'null'
    cmd = ['ffmpeg', '-v', 'error', '-ss', str(t), '-i', mov, '-frames:v', '1', '-vf', vf,
           '-f', 'image2pipe', '-vcodec', 'png', '-']
    out = subprocess.run(cmd, capture_output=True, check=True).stdout
    from io import BytesIO
    return np.asarray(Image.open(BytesIO(out)).convert('RGB'))


def frames(mov, t0, t1, crop=None):
    """All frames in [t0, t1) with their timestamps. crop = (w, h, x, y)."""
    ts = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries',
                         'frame=best_effort_timestamp_time', '-of', 'csv=p=0', mov],
                        capture_output=True, text=True, check=True).stdout.split()
    ts = np.array([float(s.strip(',')) for s in ts])
    W = H = None
    vf = []
    if crop:
        W, H, X, Y = (int(v) // 2 * 2 for v in crop)
        vf = ['-vf', f'crop={W}:{H}:{X}:{Y}']
    else:
        im = frame(mov, 0, False)
        H, W = im.shape[:2]
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', mov, '-fps_mode', 'passthrough', *vf,
                          '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    n = len(raw) // (W * H * 3)
    fr = np.frombuffer(raw, np.uint8)[:n * W * H * 3].reshape(n, H, W, 3)
    ts = ts[:n]
    sel = (ts >= t0) & (ts < t1)
    return ts[sel], fr[sel]


def wall_mask(img, lo=150, spread=18, exclude=()):
    """Wall-top pixels. exclude: boxes (x0, y0, x1, y1) in pixels to blank (UI)."""
    im = img.astype(np.int16)
    mx, mn = im.max(2), im.min(2)
    m = (mn > lo) & ((mx - mn) < spread)
    for x0, y0, x1, y1 in exclude:
        m[int(y0):int(y1), int(x0):int(x1)] = False
    return m


def _comb(p, pitch):
    z = np.exp(2j * np.pi * p / pitch).mean()
    return abs(z), (np.angle(z) / (2 * np.pi) * pitch) % pitch


def fit_lattice(mask, pitch_range=(20, 70)):
    """Pitch (px between parallel wall lines) and wall-top phases (wp, wq)."""
    ys, xs = np.nonzero(mask)
    p = xs * NU[0] + ys * NU[1]
    q = xs * NV[0] + ys * NV[1]
    best = None
    for pt in np.arange(pitch_range[0], pitch_range[1], 0.02):
        s = _comb(p, pt)[0] + _comb(q, pt)[0]
        if best is None or s > best[0]:
            best = (s, pt)
    P = best[1]
    return {'P': P, 'wp': _comb(p, P)[1], 'wq': _comb(q, P)[1], 'a': P / 1.2}


def pq(x, y):
    return NU[0] * x + NU[1] * y, NV[0] * x + NV[1] * y


def xy(p, q):
    return (q - p) / 1.2, (p + q) / 1.6


def wall_top_px(L, i, j):
    return xy(L['wp'] + j * L['P'], L['wq'] + i * L['P'])


def wall_tiles(mask, L, thr=0.5, bounds=(-60, 60)):
    H, W = mask.shape
    rx, ry = max(2, int(L['a'] * 0.26)), max(2, int(L['a'] * 0.17))
    out = {}
    for i in range(*bounds):
        for j in range(*bounds):
            x, y = wall_top_px(L, i, j)
            x, y = int(round(x)), int(round(y))
            if rx < x < W - rx and ry < y < H - ry:
                v = mask[y - ry:y + ry + 1, x - rx:x + rx + 1].mean()
                if v > 0:
                    out[(i, j)] = v
    return {k for k, v in out.items() if v > thr}, out


def ground(L, x, y, goff):
    """Continuous ground tile coords of a pixel. goff = screen-y drop from wall top to ground (px)."""
    p, q = pq(x, y)
    g = 0.8 * goff
    return (q - L['wq'] - g) / L['P'] + 0.5, (p - L['wp'] - g) / L['P'] + 0.5


def ground_px(L, i, j, goff):
    g = 0.8 * goff
    return xy(L['wp'] + g + (j - 0.5) * L['P'], L['wq'] + g + (i - 0.5) * L['P'])


def align(A, B, search=40):
    """Integer shift (di, dj) that maps wall set B onto wall set A best. Returns (shift, matches)."""
    A = set(A)
    best = ((0, 0), -1)
    for di in range(-search, search + 1):
        for dj in range(-search, search + 1):
            n = sum((i + di, j + dj) in A for i, j in B)
            if n > best[1]:
                best = ((di, dj), n)
    return best


def stream(mov, crop=None, step=1, enhance=False):
    """Yield (t, frame) one at a time (ffmpeg applies the rotation). crop = (w, h, x, y)."""
    ts = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries',
                         'frame=best_effort_timestamp_time', '-of', 'csv=p=0', mov],
                        capture_output=True, text=True, check=True).stdout.split()
    ts = [float(s.strip(',')) for s in ts]
    if crop:
        # even sizes and offsets: on 4:2:0 video ffmpeg rounds odd crops, which would shear the raw stream
        W, H, X, Y = (int(v) // 2 * 2 for v in crop)
        filt = [f'crop={W}:{H}:{X}:{Y}']
    else:
        H, W = frame(mov, 0, False).shape[:2]
        filt = []
    if enhance:
        filt.append('eq=brightness=0.06:contrast=1.3:gamma=1.4')
    vf = ['-vf', ','.join(filt)] if filt else []
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', mov, '-fps_mode', 'passthrough', *vf,
                          '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    n = W * H * 3
    k = 0
    while True:
        buf = p.stdout.read(n)
        if len(buf) < n:
            break
        if k % step == 0:
            yield ts[k], np.frombuffer(buf, np.uint8).reshape(H, W, 3)
        k += 1
    p.wait()
    if abs(k - len(ts)) > 1:  # ffprobe sometimes lists one trailing frame ffmpeg does not emit
        raise RuntimeError(f'decoded {k} frames, ffprobe listed {len(ts)}')

"""Shared tools for baking jointed characters into ordinary run sheets. See docs/JOINTED-ANIMATION.md.

Used by bake-jointed.py (Redhorn), bake-graveyard.py and bake-roster.py (the other four). Everything is composed at twice the final size with
premultiplied colour, then averaged down once.
"""
import json, math
from multiprocessing import Pool, cpu_count
from pathlib import Path
import numpy as np
from PIL import Image

ILLUSTRATED = Path(__file__).resolve().parent.parent / 'public/assets/illustrated'
K = 2
rad = math.radians
smooth = lambda t: (lambda u: u * u * (3 - 2 * u))(np.clip(t, 0, 1))

def load(folder):
    """Every part as premultiplied colour, so nothing pale can bleed in from the edges, with its joints."""
    meta = json.loads((folder / 'parts.json').read_text())
    sheet = Image.open(folder / meta['image']).convert('RGBA'); out = {}
    for name, p in meta['parts'].items():
        if name == 'guide': continue
        x, y, w, h = p['rect']; a = np.asarray(sheet.crop((x, y, x + w, y + h))).astype(np.float32) / 255
        a[..., :3] *= a[..., 3:]
        out[name] = a, {k: np.array(v, float) for k, v in p['joints'].items()}
    return out

def fade(a, top=None, bottom=None):
    """Dissolve a rounded joint end so its outline does not draw a ball on the limb below it."""
    y = np.arange(a.shape[0])[:, None, None]
    if top: a = a * smooth((y - top[0]) / (top[1] - top[0]))
    if bottom: a = a * (1 - smooth((y - bottom[0]) / (bottom[1] - bottom[0])))
    return a.astype(np.float32)

def sample(a, x, y):
    """Bilinear lookup, clear outside the picture."""
    h, w = a.shape[:2]; x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = (x - x0)[..., None], (y - y0)[..., None]
    def at(i, j):
        ok = (i >= 0) & (i < w) & (j >= 0) & (j < h)
        return a[np.clip(j, 0, h - 1), np.clip(i, 0, w - 1)] * ok[..., None]
    return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy

def place(cv, a, pivot, at, turn=0.0, size=(1, 1), shade=1.0, warp=None, cap=0):
    """Draw a part with its pivot at a canvas point, turned (radians, + swings the lower end forward).
    `cap` clips the part's rounded top end, down to that many pixels below the pivot, to what is already drawn."""
    GY, GX = np.mgrid[:cv.shape[0], :cv.shape[1]].astype(np.float32)
    c, s = math.cos(turn), math.sin(turn); dx, dy = GX - at[0], GY - at[1]
    u, v = (c * dx - s * dy) / size[0], (s * dx + c * dy) / size[1]
    if warp: u, v = warp(u, v)
    q = sample(a, u + pivot[0], v + pivot[1])
    if cap: q = q * np.maximum(smooth((v - cap + 12) / 12), cv[..., 3])[..., None]
    if shade != 1: q = q * np.array([shade, shade, shade, 1], np.float32)
    cv[:] = q + cv * (1 - q[..., 3:])

def finish(cv, tone, contrast=1):
    """Correct the brightness and contrast (around mid grey for these sheets) and average down. Returns the final-size frame and the double-size one."""
    if contrast != 1: cv[..., :3] = np.maximum((cv[..., :3] - .365 * cv[..., 3:]) * contrast + .365 * cv[..., 3:], 0)
    cv[..., :3] = np.minimum(cv[..., :3] * np.array(tone, np.float32), cv[..., 3:]); H, W = cv.shape[:2]
    im = cv.copy(); im[..., :3] /= np.maximum(im[..., 3:], 1e-4)
    small = cv.reshape(H // K, K, W // K, K, 4).mean((1, 3)); small[..., :3] /= np.maximum(small[..., 3:], 1e-4)
    to = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA')
    return to(small), to(im)

def bake(frame, out_dir, team, cell, anchor, ppu, ms, status, script, sides=None):
    """Bake eight frames a side and write the sheets and their atlas.json in the format the game already loads.
    `sides` maps a direction to its own frame function, for costumes that cannot be mirrored."""
    out_dir.mkdir(parents=True, exist_ok=True); clips = {}
    for side, pose in (sides or {'E': frame}).items():
        out = Image.new('RGBA', (cell[0] * 4, cell[1] * 2)); frames = []; file = f'run-{side.lower()}-jointed.webp'
        with Pool(min(4, cpu_count())) as pool: baked = pool.map(pose, range(8))
        for f, (small, _) in enumerate(baked):
            at = ((f % 4) * cell[0], (f // 4) * cell[1]); out.paste(small, at)
            ys, xs = np.where(np.asarray(small)[..., 3] > 24)
            frames.append({'cell': [*at, *cell], 'anchor': list(anchor), 'opaqueBounds': [int(xs.min()), int(ys.min()), int(np.ptp(xs)) + 1, int(np.ptp(ys)) + 1], 'sourceIndex': f, 'durationMs': ms, **({'events': ['step']} if f % 4 == 0 else {})})
        out.save(out_dir / file, quality=92, alpha_quality=100, method=6)
        clips[side] = {'file': file, 'imageSize': list(out.size), 'grid': [4, 2], 'loop': True, 'frames': frames}
    (out_dir / 'atlas.json').write_text(json.dumps({'version': 1, 'status': status, 'kind': 'baked-jointed-run', 'team': team, 'pixelsPerUnit': ppu, 'defaultFrameDurationMs': ms, 'source': f'animation-parts/{team}, baked by scripts/{script}',
        'clips': clips}, indent=2) + '\n')

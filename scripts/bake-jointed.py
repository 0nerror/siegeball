#!/usr/bin/env python3
"""Bake Redhorn's jointed parts into an ordinary run sheet. See docs/JOINTED-ANIMATION.md.

    python3 scripts/bake-jointed.py [output folder]

Poses the painted parts in animation-parts/<team>/ with a small skeleton, composes each frame at twice the
final size, and writes eight flat frames plus an atlas.json in the format the game already loads.
Lengths in the pose tables are final sheet pixels (103 a metre); angles are degrees, 0 = down, + = forward.
"""
import math, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from jointed import ILLUSTRATED, K, bake, fade, finish, load, place, rad, smooth

OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ILLUSTRATED / 'animation-jointed/redhorn'
CELL, ANCHOR, PPU, MS = (480, 384), (240, 371), 103.03, 95
W, H = CELL[0] * K, CELL[1] * K

# ---- Parts, with the joint ends that sit on top of another part faded out -------------------------------------
P = load(ILLUSTRATED / 'animation-parts/redhorn')
thigh, TJ = P['thigh']; shin, SJ = P['shin']; hoof, HJ = P['hoof']
shin = fade(shin, top=(38, 66), bottom=(176, 200))
fore = {k: fade(P[f'{k}_forearm'][0], top=(24, 44)) for k in ('near', 'far')}
upper = {k: P[f'{k}_upper_arm'][0] for k in ('near', 'far')}

# The slim limbs are thickened to match the drawn Redhorn; lengths barely change.
SIZE = dict(torso=(1.12, 1.09), thigh=(1.42, 1.1), shin=(1.4, 1.08), hoof=(1.22, 1.12), upper=(1.3, 1.06), fore=(1.46, 1.2), skirt=(1.08, 0.98))
HEAD = (1.14, 12)         # larger by, tipped back by degrees, so the gaze stays level while the body leans
TONE = (1.09, 1.10, 1.08)  # the parts are painted a little darker than the live sheets
length = lambda j, a, b, k: math.dist(j[a] * SIZE[k], j[b] * SIZE[k])
rest = lambda j, a, b, k: math.atan2(*((j[b] - j[a]) * SIZE[k]))
L1, L2 = length(TJ, 'hip', 'knee', 'thigh'), length(SJ, 'knee', 'ankle', 'shin')

# ---- The run: one leg's eight phases, the other is four behind --------------------------------------------------
# Ankle ahead of the hip, ankle height, hoof pitch. 67 px between 0, 1 and 2 is exactly 5.2 m a cycle: no skating.
STEP = [(74, 45, 14), (7, 40, 0), (-60, 56, -34), (-136, 86, -72), (-120, 112, -90), (-54, 84, -60), (40, 70, -20), (124, 68, 24)]
HIP = [145, 138, 147, 157]
# Near arm: shoulder and elbow angle through the same eight phases. It opposes the near leg.
ARM = [(-72, 62), (-58, 64), (-20, 70), (12, 78), (26, 82), (14, 80), (-18, 72), (-58, 64)]
TORSO = ['a', 'a', 'a', 'b', 'b', 'b', 'b', 'a']
TWIST = [0, 0, 26, -16, 0, 0, -26, 16]   # shoulder nudged toward the other drawing around each change
LEAN = 18

def leg(cv, hip, ph, shade):
    x, h, pitch = STEP[ph % 8]; tx, ty = hip[0] + x * K, (ANCHOR[1] - h) * K
    dx, dy = tx - hip[0], ty - hip[1]; d = min(math.hypot(dx, dy), (L1 + L2) * 0.995)
    t = math.atan2(dx, dy) + math.acos(max(-1, min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))))
    knee = (hip[0] + L1 * math.sin(t), hip[1] + L1 * math.cos(t)); s = math.atan2(tx - knee[0], ty - knee[1])
    ankle = (knee[0] + L2 * math.sin(s), knee[1] + L2 * math.cos(s))
    out, cv = cv, np.zeros_like(cv)  # the limb gets its own layer, so its joints clip to itself
    place(cv, hoof, HJ['ankle'], ankle, rad(pitch), SIZE['hoof'], shade)
    place(cv, thigh, TJ['hip'], hip, t - rest(TJ, 'hip', 'knee', 'thigh'), SIZE['thigh'], shade)
    place(cv, shin, SJ['knee'], knee, s - rest(SJ, 'knee', 'ankle', 'shin'), SIZE['shin'], shade, cap=27)
    out[:] = cv + out * (1 - cv[..., 3:])

def arm(cv, which, at, ph, shade=1.0):
    j, f = P[f'{which}_upper_arm'][1], P[f'{which}_forearm'][1]; a, b = ARM[ph % 8]; a = rad(a)
    n = length(j, 'shoulder', 'elbow', 'upper'); e = (at[0] + n * math.sin(a), at[1] + n * math.cos(a))
    out, cv = cv, np.zeros_like(cv)
    place(cv, upper[which], j['shoulder'], at, a - rest(j, 'shoulder', 'elbow', 'upper'), SIZE['upper'], shade)
    place(cv, fore[which], f['elbow'], e, a + rad(b) - rest(f, 'elbow', 'grip', 'fore'), SIZE['fore'], shade, cap=4)
    out[:] = cv + out * (1 - cv[..., 3:])

def shaped(shoulder, head, push):
    """Slide the shoulder and its pad forward or back, and enlarge and tip the head, each easing to nothing around it."""
    c, s = math.cos(rad(HEAD[1])), math.sin(rad(HEAD[1]))
    def w(u, v):
        g = np.exp(-(((u - shoulder[0] - push) / 95) ** 2 + ((v - shoulder[1]) / 85) ** 2)) if push else 0
        du, dv = u - head[0], v - head[1]; k = 1 - smooth((np.hypot(du, dv) - 95) / 120)
        hu, hv = (c * du - s * dv) / HEAD[0], (s * du + c * dv) / HEAD[0]
        return u - push * g + (hu - du) * k, v + (hv - dv) * k
    return w

# Pad rims that must read as armour over the arm, not a ball stuck to the chest.
PAD = {'a': [(-9, 240), (25, 219), (21, 200), (25, 187), (33, 175), (50, 167), (70, 164), (90, 171), (107, 182), (118, 197), (127, 212), (133, 229), (165, 236), (236, 210), (232, 150), (200, 90), (60, 90), (-9, 140)],
       'b': [(80, 240), (98, 218), (93, 202), (99, 187), (112, 175), (128, 168), (148, 165), (168, 167), (188, 176), (205, 191), (213, 206), (220, 226), (240, 236), (282, 208), (262, 130), (200, 95), (110, 110), (80, 150)]}
def pad(k):
    a = P[f'torso_{k}'][0]; m = Image.new('L', (a.shape[1], a.shape[0]), 0); ImageDraw.Draw(m).polygon(PAD[k], fill=255)
    return a * (np.asarray(m.filter(ImageFilter.GaussianBlur(1)), np.float32) / 255)[..., None]
PADS = {k: pad(k) for k in 'ab'}

def frame(f):
    cv = np.zeros((H, W, 4), np.float32); hip = np.array([(ANCHOR[0] + 6) * K, (ANCHOR[1] - HIP[f % 4]) * K], float)
    k = TORSO[f]; T, J = P[f'torso_{k}']; lean = -rad(LEAN); sz = SIZE['torso']
    waist = hip + (2, -30)
    def on(j):  # a torso joint on the canvas
        v = (J[j] - J['waist']) * sz; c, s = math.cos(-lean), math.sin(-lean); return waist + (c * v[0] - s * v[1], s * v[0] + c * v[1])
    push = TWIST[f]; tw = shaped(J['nearShoulder'] - J['waist'], np.array([145, -235]), push)
    near = on('nearShoulder') + (push * sz[0], 0)
    arm(cv, 'far', on('farShoulder') + (-14, 14), f + 4, .8)
    leg(cv, hip + (16, 0), f + 4, .66)
    leg(cv, hip, f, 1)
    # The skirt drapes over whichever thigh is lifted and trails behind.
    lift = max(0, STEP[f][0], STEP[(f + 4) % 8][0]) / 100
    def drape(u, v):
        return u + np.maximum(v, 0) * .12, v * (1 + smooth(u / 110) * .5 * lift + .06)
    sk, SK = P['skirt']; place(cv, sk, SK['waist'], waist + (-4, 6), lean, SIZE['skirt'], 1, drape)
    place(cv, T, J['waist'], waist, lean, sz, 1, tw)
    arm(cv, 'near', near, f)
    place(cv, PADS[k], J['waist'], waist, lean, sz, 1, tw)
    return finish(cv, TONE)

if __name__ == '__main__': bake(frame, OUT, 'redhorn', CELL, ANCHOR, PPU, MS, 'approved', 'bake-jointed.py')

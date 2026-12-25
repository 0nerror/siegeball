#!/usr/bin/env python3
"""Bake Graveyard's jointed parts into an ordinary run sheet. See docs/JOINTED-ANIMATION.md.

    python3 scripts/bake-graveyard.py [output folder]

Poses the painted parts in animation-parts/graveyard/. The parts are painted at their final thickness, so nothing
is stretched; only the bone ends are pinched a little. Lengths in the tables are final sheet pixels (103 a metre);
angles are degrees, 0 = down, + = forward.
"""
import math, sys
from pathlib import Path
import numpy as np
from jointed import ILLUSTRATED, K, bake, fade, finish, load, place, rad, smooth

OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ILLUSTRATED / 'animation-jointed/graveyard'
CELL, ANCHOR, PPU, MS = (384, 320), (192, 307), 102.55, 85
W, H = CELL[0] * K, CELL[1] * K
STRIDE = 5.0  # metres of ground in one full cycle, the same as the drawn run

P = load(ILLUSTRATED / 'animation-parts/graveyard')
thigh, TJ = P['thigh']; shin, SJ = P['shin']; boot, BJ = P['boot']; guard, GJ = P['knee_guard']
shin = fade(shin, top=(14, 44), bottom=(196, 214))
fore = {k: fade(P[f'{k}_forearm'][0], top=(12, 34)) for k in ('near', 'far')}
TONE, CONTRAST = (0.98, 1.03, 1.04), 1.17   # painted a little softer than the live sheets
length = lambda j, a, b: math.dist(j[a], j[b])
rest = lambda j, a, b: math.atan2(*(j[b] - j[a]))
L1, L2 = length(TJ, 'hip', 'knee'), length(SJ, 'knee', 'ankle')

def pinch(top, bottom, long):
    """Narrow the knobbly ends of a bone; the shaft keeps its painted thickness."""
    def w(u, v):
        t = 1 - smooth((v + 22) / 50); b = smooth((v - long + 28) / 50)
        return u / (1 - (1 - top) * t - (1 - bottom) * b), v
    return w

# ---- The run: one leg's eight phases, the other is four behind --------------------------------------------------
# While a foot is down (phases 0, 1, 2) its heel or ball stays on one spot of ground, so only the pitch is chosen.
G = STRIDE * PPU / 8                       # ground covered a frame
HEEL, BALL = np.array([-34, 60]), np.array([99, 60])  # from the ankle, in part pixels
def planted(ph, pitch, at=6.0):
    """Ankle position that keeps the boot on its spot of ground: on the heel, flat, or on the ball."""
    t = rad(pitch); p = HEEL if pitch > 0 else BALL
    turn = lambda q: np.array([math.cos(t) * q[0] + math.sin(t) * q[1], -math.sin(t) * q[0] + math.cos(t) * q[1]]) / K
    spot = at + p[0] / K - (ph - 1) * G; q = turn(p); return (spot - q[0], q[1], pitch)
STEP = [planted(0, 18), planted(1, 0), planted(2, -40), (-134, 68, -66), (-120, 100, -92), (-46, 88, -64), (56, 70, -14), (112, 44, 34)]
HIP = [146, 142, 151, 153]
ARM = [(-84, 66), (-56, 76), (-10, 84), (26, 90), (26, 90), (12, 88), (-26, 80), (-74, 68)]
TORSO = ['a', 'a', 'c', 'b', 'b', 'b', 'c', 'a']
SHOULDER = [-7, -4, 2, 7, 8, 4, -2, -7]     # near shoulder slides back and forward with the arm, in part pixels
LEAN = [27, 29, 27, 25]
HEAD = -14                                  # tipped forward a touch; it never moves with the body

def leg(cv, hip, ph, shade):
    x, h, pitch = STEP[ph % 8]; tx, ty = (ANCHOR[0] + x) * K, (ANCHOR[1] - h) * K
    dx, dy = tx - hip[0], ty - hip[1]; d = math.hypot(dx, dy); reach = (L1 + L2) * 0.992
    if d > reach: dx, dy, d = dx * reach / d, dy * reach / d, reach
    tx, ty = hip[0] + dx, hip[1] + dy
    t = math.atan2(dx, dy) + math.acos(max(-1, min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))))
    knee = (hip[0] + L1 * math.sin(t), hip[1] + L1 * math.cos(t)); s = math.atan2(tx - knee[0], ty - knee[1])
    out, cv = cv, np.zeros_like(cv)  # the limb gets its own layer
    place(cv, thigh, TJ['hip'], hip, t - rest(TJ, 'hip', 'knee'), (1, 1), shade, pinch(.8, .74, L1))
    place(cv, shin, SJ['knee'], knee, s - rest(SJ, 'knee', 'ankle'), (1, 1), shade)
    place(cv, boot, BJ['ankle'], (tx, ty), rad(pitch), (1, 1), shade)
    # The guard sits on the front of the knee, halfway between the two bones.
    m = (t + s) / 2; place(cv, guard, GJ['knee'] - (17, 0), (knee[0] + 4 * math.cos(m), knee[1] - 4 * math.sin(m)), m, (1, 1), shade)
    out[:] = cv + out * (1 - cv[..., 3:])
    return d / (L1 + L2)

def arm(cv, which, at, ph, shade=1.0):
    u, j = P[f'{which}_upper_arm']; f = P[f'{which}_forearm'][1]; a, b = ARM[ph % 8]; a = rad(a)
    n = length(j, 'shoulder', 'elbow'); e = (at[0] + n * math.sin(a), at[1] + n * math.cos(a))
    place(cv, u, j['shoulder'], at, a - rest(j, 'shoulder', 'elbow'), (1, 1), shade, pinch(.75, .72, n))
    place(cv, fore[which], f['elbow'], e, a + rad(b) - rest(f, 'elbow', 'wrist'), (1, 1), shade)

def frame(f):
    cv = np.zeros((H, W, 4), np.float32); hip = np.array([ANCHOR[0] * K, (ANCHOR[1] - HIP[f % 4]) * K], float)
    T, J = P[f'torso_{TORSO[f]}']; lean = -rad(LEAN[f % 4]); waist = hip + (6, -42)
    def on(j, dx=0, dy=0):  # a torso joint on the canvas
        v = J[j] - J['waist'] + (dx, dy); c, s = math.cos(-lean), math.sin(-lean); return waist + (c * v[0] - s * v[1], s * v[0] + c * v[1])
    near = on('nearShoulder', P['torso_c'][1]['nearShoulder'][0] - J['nearShoulder'][0] + SHOULDER[f])
    # The cape streams from the collar and ripples more toward its torn end, once a stride with a flutter each step.
    ph = f * math.pi / 4
    def ripple(u, v):
        r = np.hypot(u, v); g = smooth(r / 240)
        return u - 7 * g * math.sin(ph * 2 + 1), v + g * (9 * np.sin(ph - r / 48) + 7 * math.sin(ph * 2))
    cape, CJ = P['cape']; place(cv, cape, CJ['collar'], on('cape', 6, 4), rad(-4), (1.15, 1.08), 1, ripple)
    arm(cv, 'far', on('farShoulder', -12 - SHOULDER[f], 34), f + 4, .84)
    leg(cv, hip + (10, 0), f + 4, .72)
    leg(cv, hip, f, 1)
    # The skirt drapes over whichever thigh is lifted and trails behind.
    lift = max(0, STEP[f][0], STEP[(f + 4) % 8][0]) / 100
    def drape(u, v):
        return u + np.maximum(v, 0) * .16, v * (1 + smooth(u / 90) * .35 * lift)
    sk, SK = P['skirt']; place(cv, sk, SK['waist'], waist + (-3, 6), lean, (1, 1), 1, drape)
    hd, HJ = P['head']; place(cv, hd, HJ['neck'] - (0, 10), on('neck', 5, 0), rad(HEAD))
    place(cv, T, J['waist'], waist, lean)
    arm(cv, 'near', near, f)
    pd, PJ = P['shoulder_pad']; place(cv, pd, PJ['shoulder'], near + (-3, 2), lean * .7 + rad(ARM[f][0] + 30) * .12)
    return finish(cv, TONE, CONTRAST)

if __name__ == '__main__': bake(frame, OUT, 'graveyard', CELL, ANCHOR, PPU, MS, 'approved', 'bake-graveyard.py')

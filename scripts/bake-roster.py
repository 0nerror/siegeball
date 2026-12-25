#!/usr/bin/env python3
"""Bake the jointed parts of Stonewall, Scrapheap, Ironjaw and Silverwind into ordinary run sheets.
See docs/JOINTED-ANIMATION.md.

    python3 scripts/bake-roster.py [team ...] [--out folder]

One rig, with a block of settings a team. Lengths are part pixels (twice the final sheet); angles are degrees,
0 = straight down, + = forward. Everything is posed facing right. Scrapheap and Ironjaw wear different gear on each
side, so their left run is posed again with the left-run parts and only then turned round.
"""
import math, sys
from functools import partial
from pathlib import Path
from types import SimpleNamespace as Settings
import numpy as np
from PIL import ImageOps
from jointed import ILLUSTRATED, K, bake, fade, finish, load, place, rad, smooth

BASE = dict(
    cell=(384, 320), anchor=(192, 307), ms=85, lopsided=False,
    # The body. `hip` is its height as a share of the leg, at landing, weight, push-off and flight.
    hip=[.84, .81, .86, .90], lean=[22, 24, 22, 20], waist=(0, -30), twist=22, gap=8, head_turn=-8, head_at=(0, 0),
    torso=['a', 'a', 'c', 'b', 'b', 'b', 'c', 'a'], slide=[-7, -4, 2, 7, 8, 4, -2, -7], near_at=(0, 0), far_at=(0, 0),
    # One leg's eight phases; the other leg is four behind. The first three are on the ground and give only the
    # pitch of the boot. The rest are (thigh, shin, boot).
    ground=[18, 0, -38], air=[(-38, -78, -66), (-12, -106, -92), (36, -92, -70), (68, -18, -10), (56, 30, 32)], plant=4,
    # Each arm's (upper arm, bend of the elbow), for the leg on the same side.
    arm=[(-84, 78), (-62, 80), (-12, 86), (26, 84), (32, 82), (16, 86), (-30, 82), (-74, 78)],
    # (narrowest top, narrowest bottom, overall width) for each limb.
    thigh=(1, 1, 1), shin=(1, 1, 1), upper=(1, 1, 1), fore=(1, 1, 1),
    # Rows over which a rounded end dissolves.
    fades={}, guard=(0, 0), skirt_at=(0, 0), pad_at=(0, 0), pad_turn=.1, far=(.84, .74), tone=(1, 1, 1), contrast=1,
    size=1, chest=1, droop=0, left_near=(0, 0))   # drawn size in the game, chest width, how far the skirt tails hang, near shoulder when running left

TEAMS = {
    'stonewall': dict(tone=(1, 1.08, 1.11), hip=[.80, .77, .82, .86], chest=1.08, thigh=(1, 1, 1.1), shin=(1, 1, 1.1),
        stride=3.5, air=[(-38, -80, -66), (-12, -108, -92), (38, -100, -74), (72, -22, -10), (58, 32, 34)], fades=dict(shin=((14, 40), (134, 152)), boot=((18, 40), None), near_forearm=((14, 40), None), far_forearm=((14, 40), None))),
    'scrapheap': dict(tone=(.995, 1.05, 1.1), stride=3.3, hip=[.72, .68, .74, .79], lean=[24, 26, 24, 22], head_at=(-4, 26), head_turn=-4, droop=.2, thigh=(1, .9, 1), shin=(.9, 1, 1),
        arm=[(-88, 78), (-66, 78), (-14, 84), (26, 78), (32, 74), (14, 82), (-34, 80), (-78, 78)],
        air=[(-60, -92, -82), (-26, -112, -96), (42, -100, -74), (84, -30, -12), (72, 32, 38)], ms=70, lopsided=True, fades=dict(head=(None, (225, 262)), shin=((14, 40), (160, 182)), boot=((18, 42), None), near_forearm=((14, 40), None), far_forearm=((14, 40), None), left_near_forearm=((14, 40), None), left_far_forearm=((14, 40), None))),
    'ironjaw': dict(tone=(.97, 1.03, 1.05), size=1.11, stride=4.8, lean=[31, 33, 31, 29], hip=[.83, .80, .85, .89], upper=(1, .95, 1.25), fore=(1, 1, 1.12), thigh=(1, .84, 1.12), shin=(.84, 1, 1.16),
        strap_at=(98, 14), far_pad_at=(70, 50), near_at=(10, 0), left_near=(54, -34), chest=1.12, droop=.75,
        arm=[(-78, 72), (-56, 76), (-10, 80), (24, 74), (30, 70), (14, 78), (-24, 80), (-62, 74)], cell=(448, 448), anchor=(224, 430), lopsided=True, fades=dict(shin=((14, 44), (208, 230)), boot=((38, 54), None), near_forearm=((14, 44), None), far_forearm=((14, 44), None))),
    'silverwind': dict(tone=(1.08, 1.065, 1.035), stride=5.0, hip=[.80, .77, .82, .86], lean=[26, 28, 26, 24], droop=.3, thigh=(1, .9, 1), shin=(.84, 1, 1.1),
        ms=70, fades=dict(shin=((14, 44), (196, 218)), boot=((14, 40), None), near_forearm=((14, 40), None), far_forearm=((14, 40), None))),
}

def pinch(ends, long):
    """Narrow a limb's rounded ends, and widen or slim the whole of it."""
    top, bottom, width = ends
    def w(u, v):
        t = 1 - smooth((v + 22) / 50); b = smooth((v - long + 28) / 50)
        return u / (width * (1 - (1 - top) * t - (1 - bottom) * b)), v
    return w

length = lambda j, a, b: math.dist(j[a], j[b])
rest = lambda j, a, b: math.atan2(*(j[b] - j[a]))

class Rig:
    def __init__(self, team):
        self.s = s = Settings(**{**BASE, **TEAMS[team]}); self.team = team
        self.p = load(ILLUSTRATED / 'animation-parts' / team)
        for k, (top, bottom) in s.fades.items(): self.p[k] = fade(self.p[k][0], top, bottom), self.p[k][1]
        import json
        self.ppu = json.loads((ILLUSTRATED / 'animation-parts' / team / 'parts.json').read_text())['pixelsPerMetre'] / K
        self.L1, self.L2 = length(self.p['thigh'][1], 'hip', 'knee'), length(self.p['shin'][1], 'knee', 'ankle')
        b, j = self.p['boot']; self.sole = j['ground'][1] - j['ankle'][1]; wide = b.shape[1] - 24
        self.heel, self.ball = np.array([12 + wide * .1 - j['ankle'][0], self.sole]), np.array([12 + wide * .88 - j['ankle'][0], self.sole])
        self.ppu /= s.size; self.g = s.stride * self.ppu * K / 8   # ground covered a frame

    def turn(self, q, deg):
        c, s = math.cos(rad(deg)), math.sin(rad(deg)); return np.array([c * q[0] + s * q[1], -s * q[0] + c * q[1]])

    def ankle(self, hip, ph):
        """Where the ankle is, and the boot's pitch. On the ground the heel or ball stays on one spot."""
        s = self.s; ax, ay = s.anchor[0] * K, s.anchor[1] * K
        if ph < 3:
            pitch = s.ground[ph]; p = self.heel if pitch > 0 else self.ball; q = self.turn(p, pitch)
            return np.array([ax + s.plant + p[0] - (ph - 1) * self.g - q[0], ay - q[1]]), pitch
        t, k, pitch = s.air[ph - 3]; t, k = rad(t), rad(k)
        return hip + (self.L1 * math.sin(t) + self.L2 * math.sin(k), self.L1 * math.cos(t) + self.L2 * math.cos(k)), pitch

    def leg(self, cv, hip, ph, shade, guard=True):
        s, P, L1, L2 = self.s, self.p, self.L1, self.L2
        at, pitch = self.ankle(hip, ph); dx, dy = at - hip; d = math.hypot(dx, dy); reach = (L1 + L2) * .994; stretch = d / (L1 + L2)
        if d > reach: dx, dy, d = dx * reach / d, dy * reach / d, reach
        at = hip + (dx, dy)
        t = math.atan2(dx, dy) + math.acos(np.clip((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1))
        knee = hip + (L1 * math.sin(t), L1 * math.cos(t)); k = math.atan2(*(at - knee))
        out, cv = cv, np.zeros_like(cv)
        a, j = P['thigh']; place(cv, a, j['hip'], hip, t - rest(j, 'hip', 'knee'), (1, 1), shade, pinch(s.thigh, L1))
        a, j = P['shin']; place(cv, a, j['knee'], knee, k - rest(j, 'knee', 'ankle'), (1, 1), shade, pinch(s.shin, L2))
        a, j = P['boot']; place(cv, a, j['ankle'], at, rad(pitch), (1, 1), shade)
        if guard:
            m = (t + k) / 2; a, j = P['knee_guard']
            place(cv, a, j['knee'] - s.guard, knee, m, (1, 1), shade)
        out[:] = cv + out * (1 - cv[..., 3:])
        return stretch

    def arm(self, cv, upper, fore, at, ph, shade=1.0):
        s = self.s; u, j = self.p[upper]; f, i = self.p[fore]; a, b = map(rad, s.arm[ph % 8]); n = length(j, 'shoulder', 'elbow')
        e = at + np.array([n * math.sin(a), n * math.cos(a)]); out, cv = cv, np.zeros_like(cv)
        place(cv, u, j['shoulder'], at, a - rest(j, 'shoulder', 'elbow'), (1, 1), shade, pinch(s.upper, n))
        place(cv, f, i['elbow'], e, a + b - rest(i, 'elbow', 'wrist'), (1, 1), shade, pinch((*s.fore[:1], 1, s.fore[2]), length(i, 'elbow', 'wrist')))
        out[:] = cv + out * (1 - cv[..., 3:])

    def frame(self, f, left=False):
        s, P = self.s, self.p; pick = lambda k: f'left_{k}' if left and f'left_{k}' in P else k
        # Near and far swap when running left, so the right foot still leads.
        n = (f + 4) % 8 if left else f; m = (n + 4) % 8
        cv = np.zeros((s.cell[1] * K, s.cell[0] * K, 4), np.float32); sway = lambda ph: s.twist * math.cos(ph * math.pi / 4)
        hip = np.array([s.anchor[0] * K, s.anchor[1] * K - self.sole - s.hip[f % 4] * (self.L1 + self.L2)])
        T, J = P[f'torso_{s.torso[n]}']; lean = -rad(s.lean[f % 4]); waist = hip + s.waist
        def on(j, dx=0, dy=0):
            v = (J[j] - J['waist']) * (s.chest, 1) + (dx, dy); c, q = math.cos(-lean), math.sin(-lean); return waist + (c * v[0] - q * v[1], q * v[0] + c * v[1])
        near_at = s.left_near if left else s.near_at
        near = on('nearShoulder', P['torso_c'][1]['nearShoulder'][0] - J['nearShoulder'][0] + s.slide[n] + near_at[0], near_at[1])
        far = on('farShoulder', -s.slide[n] + s.far_at[0], s.far_at[1])
        self.arm(cv, 'far_upper_arm', pick('far_forearm'), far, m, s.far[0])
        if left and 'far_shoulder_pad' in P:
            a, j = P['far_shoulder_pad']; place(cv, a, j['shoulder'], far + s.far_pad_at, lean * .4, (-1, 1), .9)   # turned so its spikes lead
        one = self.team == 'scrapheap'   # his only knee pad is on his right
        r = [self.leg(cv, hip + (s.gap + sway(m), 0), m, s.far[1], not one or left), self.leg(cv, hip + (sway(n), 0), n, 1, not one or not left)]
        lift = max(0, math.sin(rad(max(s.air[p - 3][0] if p > 2 else 0 for p in (n, m)))))
        def drape(u, v): return u + np.maximum(v, 0) * .14, (v + np.minimum(u + 30, 0) * s.droop) * (1 + smooth(u / 90) * .3 * lift)
        a, j = P['skirt']; place(cv, a, j['waist'], waist + s.skirt_at, lean, (1, 1), 1, drape)
        a, j = P['head']; place(cv, a, j['neck'], on('neck', *s.head_at), rad(s.head_turn))
        place(cv, T, J['waist'], waist, lean, (s.chest, 1))
        if 'strap' in P and not left: a, j = P['strap']; place(cv, a, j['top'], on('nearShoulder', *s.strap_at), lean)
        self.arm(cv, pick('near_upper_arm'), pick('near_forearm'), near, n)
        if 'shoulder_pad' in P and not (left and s.lopsided):
            a, j = P['shoulder_pad']; place(cv, a, j['shoulder'], near + s.pad_at, lean * .8 + rad(s.arm[n][0] + 15) * s.pad_turn)
        out = finish(cv, s.tone, s.contrast); self.stretch = r
        return tuple(ImageOps.mirror(i) for i in out) if left else out

RIGS = {}
def pose(team, left, f):
    if team not in RIGS: RIGS[team] = Rig(team)
    return RIGS[team].frame(f, left)

if __name__ == '__main__':
    args = sys.argv[1:]; out = ILLUSTRATED / 'animation-jointed'
    if '--out' in args: i = args.index('--out'); out = Path(args[i + 1]); del args[i:i + 2]
    for team in args or TEAMS:
        s = Settings(**{**BASE, **TEAMS[team]}); ppu = Rig(team).ppu
        sides = {'E': partial(pose, team, False), **({'W': partial(pose, team, True)} if s.lopsided else {})}
        bake(None, out / team, team, s.cell, s.anchor, round(ppu, 3), s.ms, 'approved', 'bake-roster.py', sides)
        print(team, 'done')

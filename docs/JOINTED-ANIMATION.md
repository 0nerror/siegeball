# Jointed animation

- [Stonewall, Scrapheap, Ironjaw and Silverwind](#the-last-four-teams): approved and in the game
- [Graveyard](#graveyard): approved and in the game
- [Redhorn](#redhorn-pilot-result): approved and in the game

## The last four teams

**All four work, and none needs repainting.** The parts are described in [ROSTER-JOINTED-PARTS.md](ROSTER-JOINTED-PARTS.md). **Chris approved them, and the game now uses them.** ("Current" below means the older drawn runs, which are kept.)

Current and new, at match speed:

![Stonewall](images/stonewall-jointed-loop.webp)
![Scrapheap](images/scrapheap-jointed-loop.webp)
![Ironjaw](images/ironjaw-jointed-loop.webp)
![Silverwind](images/silverwind-jointed-loop.webp)

The same moments of the same matches: [Stonewall](images/stonewall-jointed-match.webp), [Scrapheap](images/scrapheap-jointed-match.webp), [Ironjaw](images/ironjaw-jointed-match.webp), [Silverwind](images/silverwind-jointed-match.webp).

| | Poses shown now, right / left | New | Left run |
|---|---|---|---|
| Stonewall | 4 / 4 | 8 / 8 | Mirrored |
| Scrapheap | 4 / 2 | 8 / 8 | Its own, so the spring bracer and knee pad stay on his right |
| Ironjaw | 4 of 8 / 4 of 8 | 8 / 8 | Its own, so the spiked pad stays on his right shoulder |
| Silverwind | 4 / 4 | 8 / 8 | Mirrored |

Legs now alternate properly on every team. For each team, 150 seconds of a match played with the current run and with the new one had identical scores and movement, and the stride never restarted in about 1,400 to 1,600 turns.

**Adjusted in the bake:** colours lifted up to 11% a channel to match the current art; Ironjaw drawn 11% larger, with a wider chest and thicker limbs; Stonewall's chest and legs thickened; joint ends narrowed and faded; skirts made to hang while the body leans.

**Still imperfect:** heads bob more than in the current drawings, by 4 to 6% of their height. Stonewall and Scrapheap take shorter, more upright strides than their old lunges. Silverwind's boots are plainer. When Ironjaw runs left, his far shoulder pad shows only as spikes under the chin.

Rebuild with `python3 scripts/bake-roster.py [team]`. Each team has a block of settings at the top. To see them, run `npm run dev`, then open `anim.html?team=ironjaw` or `dev.html?home=ironjaw`.

**One order change comes with them.** The drawn rear runs, and Ironjaw's front run, started on the left foot while every side run starts on the right, so feet swapped in a turn. They now start half a cycle later. No art was changed.

**To go back** for one team, open `src/data/animations.ts` and delete two lines under that team: the `skip` line and the `animation-jointed` line.

## Graveyard

**A clear success, and better than Redhorn's.** The parts followed the [brief](GRAVEYARD-JOINTED-BRIEF.md) closely, so nothing had to be stretched. **Chris approved it, and the game now uses it**, facing right and mirrored for left. ("Current" below means the older drawn run, which is kept.)

Match speed, then quarter speed:

![Current run and new run at match speed](images/graveyard-jointed-loop.webp)
![Current run and new run at quarter speed](images/graveyard-jointed-slow.webp)

The same moments of the same match, running right and left (left is mirrored):

![Both runs in a real match](images/graveyard-jointed-match.webp)
![Eight new frames above the four current ones](images/graveyard-jointed-frames.jpg)

| | Current run | New run |
|---|---|---|
| Legs | Same leg leads both steps | **Alternate properly** |
| Poses in a cycle | 4 | **8** |
| Outline of head, chest and arms changes, per frame | 16–43% | **17–29%** |
| Planted foot | Shown in one pose a step, so it jumps | **Stays within about 5 pixels a frame** of its spot on the ground |
| Colour, brightness, contrast | Reference | Within about 4% after a small correction |

One full match was played with each run: score and movement were identical, and the stride never restarted in 4,233 turns. Turns between E and SE, NE, S and N read well in film strips.

**Adjusted in the bake:** contrast raised 17%, bone ends narrowed by about a quarter, the body leaned 25 to 29 degrees, and the cape made to ripple. The poses copy the reach of the current run.

**Still imperfect:** he bobs up and down a little more than before, stands about 4% taller at the top of a stride, and his chest is slimmer and plainer than in the current drawing.

**One order change comes with it.** The drawn rear run (N) starts on the left foot while every other direction starts on the right, so his feet swapped when he turned up the screen. It now starts half a cycle later. No art was changed.

Rebuild with `python3 scripts/bake-graveyard.py`. See it with `npm run dev`, then `anim.html?team=graveyard` or `dev.html?home=graveyard`.

**To go back,** open `src/data/animations.ts` and delete two lines under `graveyard`: the `skip` line and the `animation-jointed/graveyard` line.

## Redhorn pilot result

**The method works, and it suits side-on runs for every team.** Redhorn now has an eight-pose run facing right (E), baked from ten painted parts. It moves better than the current run, but its single poses are less powerful. **Chris approved it, and the game now uses it.** The old drawings are kept.

## See it

At match speed. The left shows the old run, the right shows the jointed run. (The labels in these films were made before approval.)

![Both runs at match speed](images/redhorn-jointed-loop.webp)

At quarter speed:

![Both runs at quarter speed](images/redhorn-jointed-slow.webp)

The same moments of the same match, played with each run:

![Both runs in a real match](images/redhorn-jointed-match.webp)

All frames, with the current four at the bottom:

![Eight baked frames above the four current drawings](images/redhorn-jointed-frames.jpg)

## Comparison

| | Old run | Jointed run |
|---|---|---|
| Legs | Same leg leads both steps | **Alternate properly** |
| Poses in a cycle | 4 | **8** |
| Planted foot slides, as a share of ground covered | About 16% | **About 8%** |
| Outline of head, chest and arms changes, per frame | 26–35% | **12–24%**, partly because there are twice as many frames |
| Costume | Boots; pads vary between drawings | **Same parts in every frame**, split hooves as in S and N |
| Power of each pose | **Deeper lunge, heavier limbs** | More upright, limbs look lumpier |
| Colour and brightness | Reference | Very close, slightly richer |
| Download | 4 cells of a shared 1.5 MB sheet | 0.25 MB more |
| Graphics memory | About 4 MB | About 8 MB |

In two full matches played with each run, scores, turns and player movement were identical. The stride never restarted in about 7,900 Redhorn turns. Turns into and out of SE, NE and S look right in film strips.

## What I tuned

- **Limbs were widened** by 22–46%, but lengthened by only 4–20%. The painted parts are much slimmer than the current Redhorn.
- **Elbows and knees:** each rounded joint end is cut to the limb beneath it, which removed the "ball joint" look.
- **Shoulder:** the pad is cut from the chest and drawn again over the arm. It slides forward and back as the arm swings, which softens the change between the two chest drawings.
- **Head:** enlarged 14% and tipped back, so he looks ahead while the body leans 18 degrees.
- **Skirt:** drapes over whichever thigh is lifted.
- **Feet:** posed for exactly 5.2 m a stride, the same as the current run. He starts on the right foot, like the front run.
- **Brightness:** raised about 9% to match the other sheets.

## Faults that remain

- The two chest drawings differ most in the fur on his back, so the hump grows and shrinks once a stride.
- Upper arms and thighs look knobbly up close. That is in the painted parts.
- Hooves here do not match the boots in the SE, SW, NE and NW runs.
- Motion was judged from film strips and measurements, not by watching it live.

## Is it suitable for the other teams?

**Yes, for side runs (E and W).** Diagonals should work with their own parts, but nobody has tested one yet. Front and rear runs should stay drawn, because flat parts cannot point at the viewer. So should throws, tackles and falls.

| Team | Fit | Why |
|---|---|---|
| Graveyard | Best | Knee guards and bracers hide the joints. The cape needs its own part |
| Stonewall | Very good | Knee guards, wraps and boots cover most joints |
| Scrapheap | Very good | A bracer fixed to one arm ends the wrong-arm fault. Needs separate left and right parts |
| Ironjaw | Good, and needs it most | Side runs can show only half their frames today. Needs separate left and right parts |
| Silverwind | Hardest | Long, smooth, slim limbs show every joint. Do this team last |

These are judgements from the current art. Only Redhorn has been tested.

## Changes to the parts sheet for the next team

1. **Paint limbs at their final thickness.** Lay them over the current run drawing to check.
2. **Give the shoulder pad its own part.** Do the same for knee guards.
3. **Give the head its own part**, with a full neck, so it can stay level.
4. **Add a third chest**, halfway between A and B, and keep the back and belt the same outline in all three.
5. **Fade out the outline on rounded joint ends**, and paint smoother muscle.
6. **Match the brightness** of the current sheets.

Keep the scale, the spacing, the clean edges and the joint list exactly as they were. Those were all correct.

## Next steps

1. **Done:** the sheet is in the game, in `animation-jointed/redhorn`.
2. **Done:** it also plays mirrored for W, which used to show only two drawings. No extra file or memory is needed. The mirror starts half a cycle later, so the right foot leads both ways and turns keep their feet.
3. **Graveyard's parts:** in the game, see the top of this page. **The last four teams:** also in the game. Every team now has jointed side runs.

**To go back to the old run,** open `src/data/animations.ts` and delete two lines under `redhorn`: the `skip` line and the `animation-jointed/redhorn` line. That restores both sides. To restore only the left, remove `W` from the `skip` line and `flip: true` from the other.

![Running left in a real match, before and now](images/redhorn-jointed-left.webp)

## Using the tools

- `python3 scripts/bake-jointed.py` rebuilds the sheet in about 8 seconds. Poses, sizes and lean are tables near the middle of the file. It needs Python with Pillow and NumPy.
- `npm run dev`, then open `anim.html?team=redhorn` for the viewer, or `dev.html?home=redhorn` for a match.
- To test new art before approval, list it under `TRIAL_PACKS` in `src/data/animations.ts` and add `&trial` to either address.
- Loose parts and trial art are left out of the published game.

## Why bake instead of animating live?

Baked frames are ordinary pictures, so outlines, shadows, hit flashes and speed need no new code. Animating the parts live would need a new renderer and about 10 more off-screen drawings a frame. The same parts could still be used that way later.

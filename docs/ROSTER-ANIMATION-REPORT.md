# Roster animation: test report

Covers the run, throw and tackle packs described in [ROSTER-ANIMATION-PACK.md](ROSTER-ANIMATION-PACK.md). Branch `feature/roster-animation`; not merged or published.

**In short:** all six teams now run, throw and tackle with the new drawings in real matches. Four run clips use only their good frames. The throws and tackles are the best animation in the game so far. The most valuable next art is **left-facing throws and tackles for Ironjaw and Scrapheap**, then true opposite steps for the side and diagonal runs.

Rules, computer players and balance are untouched: nothing under `src/sim` changed.

## What each team shows

| | Run | Throw and tackle, facing right | Facing left |
|---|---|---|---|
| Ironjaw | Pilot run, as before | New art | Old single poses |
| Stonewall | New, all 8 directions | New art | New art, mirrored |
| Silverwind | New, all 8 | New art | New art, mirrored |
| Scrapheap | New, all 8; three play 2 of 4 frames | New art | Old single poses |
| Redhorn | New, all 8; W plays 2 of 4 frames | New art | New art, mirrored |
| Graveyard | New, all 8 | New art | New art, mirrored |

![Throws and tackles from real matches, one team per row](images/roster-actions-in-match.jpg)

## Decisions made while integrating

- **Scrapheap NE, W and SW are in, using only their correct frames.** The bracer is on the right arm in NE 2–3, W 0–1 and SW 0–1, so those pairs play as a short step. The wrong frames never appear. This looked better than going back to the old poses.
- **Redhorn W plays frames 0–1.** Frames 2–3 turn the chest away and pop.
- **Ironjaw and Scrapheap are never mirrored.** When they face left they keep the old pose. That old pose is itself a flipped drawing, so their armour is already on the wrong side there; only new art fixes it.
- **Tackles follow the rules' timing.** Crouch, drive and impact match the real wind-up, lunge and hit. In six full matches, 717 of the 720 tackles that connected using the new art showed the drawn impact pose on the hit. The other three were one drawing late.
- **Throws:** the arm follows the charge meter, so the fully cocked pose appears just as the gold window opens. The stone now sits in the drawn fist (within 0.1 of a metre). This only moves the picture, not the real stone.
- **Straight up or down the screen**, a tackler keeps running instead of flashing a side view.
- **Leaps, cheers and signature moves** keep their old poses. Otherwise they would have borrowed the start of a throw.

## Measured in six full matches

Each team played two full matches, computer against computer.

| Team | Ground per full stride | Strides a second in play | Foot slip |
|---|---|---|---|
| Stonewall | 3.7 m | 1.7 | 3–5% |
| Silverwind | 4.5 m | 1.5 | 1–3% |
| Scrapheap | 3.3 m (limit raised to 3 a second) | 2.0–2.2 | 1–2% |
| Redhorn | 5.2 m | 1.3 | 2–5% |
| Graveyard | 5.0 m | 1.4 | 1–4% |
| Ironjaw | 4.4 m, E 5.2, W 3.6 | 1.3–1.9 | 1–6% |

- "Slip" compares playback with ground speed. Silverwind, Redhorn and Graveyard feet actually reach about 10–20% further than the stride used. I shortened it so four poses do not look like a slideshow.
- The stride never restarted on a turn, in about 49,000 turns. About 5% of turns flick back within a quarter second, the same as before.
- Players still drift at about 1 m a second while charging a throw, with planted feet. It is slight, but visible if you look for it.

## Run frames that need replacing

"Limp" means frames 2–3 nearly repeat 0–1, so the same leg leads twice.

| Team | Good as is | Fix |
|---|---|---|
| Stonewall | S, N | E, SE, NE, W, SW, NW: limp |
| Silverwind | S | N frame 4 repeats frame 0 instead of swapping legs. The six others: limp |
| Scrapheap | N | S frames 2–3 change legs too early. NE 0–1, W 2, SW 2: bracer on wrong arm. All six side and diagonal: limp |
| Redhorn | S, N | W 2–3: chest turns away. The six others limp; E and SE also twist the chest on every step |
| Graveyard | None | S frames 1–2 swap legs twice. N: the same leg is planted in all 8 frames. The six others: limp |
| Ironjaw | S, N | Unchanged from [V2-REPORT.md](V2-REPORT.md): E, W, NW fully; NE, SW, SE frames 4–7 |

The limp is much less noticeable than on Ironjaw, because these costumes hide which leg is which. Four poses at 5 to 6 changes a second is the more visible limit, most of all on Redhorn and Graveyard.

## Throw and tackle frames

All 96 frames are usable. No size jumps, clipped limbs or colour fringes found.

| Frame | Note | Needed? |
|---|---|---|
| Ironjaw, Redhorn throw 1 → 2 | Arm goes from fully stretched to tucked in one step | Nice to have: one in-between |
| Stonewall tackle 5 | Back foot tucks under, reads as a small hop | Nice to have |

## What to draw next, in order

Same cell sizes, scale and anchors as the current packs. Send them as extra clips in the same `atlas.json`, and they replace the stand-ins once the clip names match.

1. **Ironjaw and Scrapheap, facing left: `windup:W` (4), `throw:W` (4), `tackle:W` (8).** 32 frames. Until then, these two lose the new art whenever they attack left. When Scrapheap were the away side, 79% of the time they spent charging a throw used the old pose.
2. **Graveyard N, all 8**, and S frames 1–2. Then Silverwind N frame 4 and Scrapheap S frames 2–3.
3. **Side and diagonal runs with 8 frames**: E, SE and NE for all five teams, with frames 4–7 leading on the other leg. W, SW and NW can be mirrored, except for Scrapheap. Start with Redhorn and Graveyard.
4. **Throws and tackles toward (S) and away from (N) the viewer**, all teams, same frame counts.
5. **Fall, knocked out, stagger and get up.** Now the weakest moments on screen, because every good tackle ends in an old single pose. Sizes and timings are in V2-REPORT.md, section 5.

## Performance and tests

- Graphics memory: up to about 50 MB a team, 63 MB for Redhorn, 94 MB for Ironjaw. Only the two teams playing are kept.
- Scene update: about 0.05 ms a frame here, no slower than before. Frame rate on a real graphics card is not measured.
- The packs add about 12 MB to the published site. A match downloads only its own two teams.
- 82 unit tests and 13 browser play-throughs pass. A new one checks all six teams' art in real matches, then blocks the files and confirms the game carries on with the old poses.
- All clips also ran in `anim.html` at normal and quarter speed without errors.
- Motion was judged from film strips and measurements, not by watching it live.

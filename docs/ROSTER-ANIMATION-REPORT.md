# Roster animation: test report

Covers the packs in [ROSTER-ANIMATION-PACK.md](ROSTER-ANIMATION-PACK.md) and the follow-up art in [ANIMATION-FOLLOWUP.md](ANIMATION-FOLLOWUP.md).

**In short:** all 45 follow-up drawings are in the game. Every team now throws and tackles with new art in both directions. Front and rear runs now land on the correct foot. The next job for ChatGPT is **eight-frame side and diagonal runs**.

Rules, computer players, balance and sound are untouched.

## Correction to the last report

I named the wrong frames for some front and rear runs. In a run, the foot reaching forward in the air must be the next one to land. In most of these sheets the two airborne pairs are in each other's place, so the legs swapped at the moment of landing.

- For Scrapheap S, frames 2–3 were already right for their position and **6–7** were the wrong pair. The new 2–3 are still useful: they are the missing drawings for the other half of the step.
- I also called the Stonewall, Redhorn and Ironjaw front and rear runs good. All but Ironjaw N had the same swap.

The game now plays the existing frames in a corrected order. No art was changed.

| Team | Front (S) order | Rear (N) order |
|---|---|---|
| Ironjaw | 0 1 2 **7** 4 5 6 **3** | As drawn |
| Stonewall | 0 1 **7 6** 4 5 **3 2** | 0 1 **6 7** 4 5 **2 3** |
| Silverwind | 0 1 **7 6** 4 5 **2 3** | 0 1 2 **7** 4 **6** 6 **3** |
| Scrapheap | 0 1 **6 7** 4 5 **2 3** | 0 **5 6 7** 4 **1 2 3** |
| Redhorn | 0 1 **7 6** 4 5 **3 2** | 0 **5 6 7** 4 **1 2 3** |
| Graveyard | 0 1 **6 7** 4 5 **3 2** | As drawn |

![Front runs in playing order; the last picture is the first again](images/run-front-order.jpg)
![Rear runs in playing order](images/run-rear-order.jpg)

## Verdict on the follow-up art

| Art | Verdict |
|---|---|
| Ironjaw left throw and tackle | In. Wind-up frames 2–3 need a costume fix (below) |
| Scrapheap left throw and tackle | In. Clean and consistent |
| Graveyard rear run, all 8 | In, as drawn. Legs alternate properly. Frames 3 and 7 are drawn too small; the game enlarges them by 6% and 15% |
| Graveyard front run, 1–2 | In, reordered |
| Silverwind rear run, 4 | In. Frame 5 beside it is wrong and is skipped |
| Scrapheap front run, 2–3 | In, reordered |

The files are clean: no clipped limbs, consistent feet position, and the frames described as unchanged are identical to the old ones.

![Ironjaw and Scrapheap throwing left, from real matches](images/left-throws-in-match.jpg)

- **Stone in hand:** the left side has its own hand positions, measured from the new art. As each pose ends, the stone is on average within 0.15 m of the fist. The largest gap is Ironjaw's last pose, because the fist jumps almost a metre between wind-up frames 2 and 3.
- **Impact:** all 157 left-facing tackles that used the new art hit on the drawn impact pose.
- **Never mirrored:** Ironjaw and Scrapheap use only their own drawing for each side.

## Frames that still need replacing

| Team | Frames | Problem |
|---|---|---|
| Ironjaw | `windup:W` 2, 3 | The vest becomes a one-shoulder toga, the fang emblem and rear knee pad vanish, and the line work is darker and sharper. Match frames 0–1 |
| Silverwind | N 5 | Wrong foot down. Should be the right foot planted, left foot lifted |
| Silverwind | N 4 | Paler than its neighbours (colour strength 0.35 against 0.40) |
| Graveyard | N 3, 7 | Skull and shoulders about 6% and 15% too small |
| Scrapheap | NE 0–1, W 2, SW 2 | Bracer on the wrong arm. Not shown |
| Redhorn | W 2–3 | Chest turns away. Not shown |
| Redhorn | E, SE | Chest twists on every step |
| Ironjaw | E, W, NW fully; NE, SW, SE 4–7 | As listed in [V2-REPORT.md](V2-REPORT.md) |
| All five newer teams | E, SE, NE, W, SW, NW | Only four poses, and the same leg leads both steps |

Nice to have: an in-between after throw frame 1 for Ironjaw and Redhorn facing right, and a steadier back foot in Stonewall tackle frame 5.

Two style notes, no redraw needed: Scrapheap stands with feet together when throwing left but lunges when throwing right, and Graveyard's arms barely swing in the rear run.

## What to draw next, in order

Same cell sizes, scale, feet position and file layout as now.

1. **Side and diagonal runs, 8 frames.** E, SE and NE for Stonewall, Silverwind, Scrapheap, Redhorn and Graveyard; plus W, SW and NW for Scrapheap. Ironjaw needs all six. The game can mirror the rest. Start with Redhorn and Graveyard, where four poses show most.
2. **The small fixes:** Ironjaw `windup:W` 2–3, Silverwind N 4–5, Graveyard N 3 and 7. That is 6 frames.
3. **Fall, knocked out, stagger, get up.** Every good tackle still ends in an old single pose, so this now matters more than item 4. Sizes and timings are in V2-REPORT.md, section 5.
4. **Throws and tackles toward (S) and away from (N) the viewer.** About a quarter of tackles go straight up or down the screen and still show no tackle drawing.

### Frame order for every new run

Please draw runs in this order, so nothing needs rearranging:

| Frame | Pose |
|---|---|
| 0 | Left foot lands in front |
| 1 | Body passes over the left foot |
| 2 | Left foot pushes off behind, right knee drives forward |
| 3 | In the air, **right** foot reaching forward |
| 4 | **Right** foot lands in front |
| 5 | Body passes over the right foot |
| 6 | Right foot pushes off behind, left knee drives forward |
| 7 | In the air, **left** foot reaching forward |

Then check four things: the foot reaching in frame 3 is the foot landing in frame 4; the same for 7 and 0; the head is the same size in all eight; and the chest faces the same way throughout.

## Measured in full matches

Three full matches with every team playing once, plus three more for the left-facing checks.

| Team | Ground per full stride | Strides a second | Foot slip |
|---|---|---|---|
| Stonewall | 3.7 m | 1.7 | 3–5% |
| Silverwind | 4.5 m | 1.5 | 1–4% |
| Scrapheap | 3.3 m (limit raised to 3 a second) | 2.0–2.2 | 1–2% |
| Redhorn | 5.2 m | 1.3 | 2–5% |
| Graveyard | 5.0 m | 1.4 | 1–4% |
| Ironjaw | 4.4 m, E 5.2, W 3.6 | 1.4–1.8 | 1–7% |

- "Slip" compares playback with ground speed. It does not judge the drawings.
- The stride never restarted on a turn, in about 24,000 turns.
- Players still drift at about 1 m a second while charging a throw, with planted feet.
- Straight up or down the screen, a tackler keeps running instead of flashing a side view.
- Leaps, cheers and signature moves keep their old poses.

## Performance and tests

- Graphics memory: about 50 MB a team, 58 MB for Scrapheap, 63 MB for Redhorn, 111 MB for Ironjaw. Only the two teams playing are kept.
- Scene update: under 0.1 ms a frame on average. Frame rate on a real graphics card is not measured.
- 85 unit tests and 13 browser play-throughs pass. New checks cover separate left and right art, a hand position for every wind-up, and two landings in every full run.
- All clips also ran in `anim.html` at normal and quarter speed without errors. Its "Every drawn frame" box shows sheets in their original order.
- Motion was judged from film strips and measurements, not by watching it live.

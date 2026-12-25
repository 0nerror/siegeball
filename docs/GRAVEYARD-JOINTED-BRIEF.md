# Art brief: Graveyard jointed parts, facing right (E)

**For ChatGPT.** Paint one sheet of separate body parts for the Graveyard Royals skeleton. Claude Code will pose the parts into an eight-frame run. The left-facing run is made by mirroring, so only the right-facing parts are needed.

This is the second team. Redhorn was the first, and its run is in the game. This brief already includes everything learned from it, so you do not need the older documents.

**Please do not paint run frames, change game code, or change any existing file.**

## Match this character

![Graveyard's current run at the exact scale to paint](images/graveyard-e-reference.png)

This picture is at the exact scale to paint: **205 pixels a metre**. You can lay parts straight over it. It shows two frames of the run now in the game (`animation-roster/graveyard/run-side-diagonal.webp`, top row), enlarged to twice their size, so paint sharper detail than you see here. The standing poses are in `characters/graveyard-idle.png`.

![Measured sizes](images/graveyard-e-measured.jpg)

## Parts to paint

Paint every part upright, as if he were standing straight and facing right. Limbs hang straight down. Sizes are in pixels, measured from the picture above, give or take about 5. They cover the visible part only; add the overlap described below.

| Part name | What it is | Size |
|---|---|---|
| `head` | Skull with the **full neck**, down to where it goes inside the collar. Teal eye | Skull 104 wide, 119 tall |
| `torso_a` | Chest and belt, near shoulder turned **back**. No head, near shoulder pad, arms, cape or skirt | About 150 from neck to belt, 95 wide |
| `torso_c` | The same chest **halfway** between A and B | Same |
| `torso_b` | The same chest, near shoulder turned **forward** | Same |
| `shoulder_pad` | Near shoulder pad, complete, as a shell that sits over the arm | 116 × 92 |
| `cape` | Whole cape streaming back to the left, with the full top edge that tucks behind the shoulders | About 280 long, 270 from top to bottom |
| `skirt` | Green armour plate, purple strips and a waistband to hide under the belt | 178 × 112 |
| `near_upper_arm` | Bone | 110 shoulder to elbow, 35 thick |
| `near_forearm` | Bracer and closed fist | 84 elbow to wrist, 40 thick at the bracer. Fist 55 × 52 |
| `far_upper_arm` | Same, seen from its inner side | Same |
| `far_forearm` | Same, seen from its inner side | Same |
| `thigh` | Bone. One drawing serves both legs | 135 hip to knee, 45 thick |
| `shin` | Purple boot leg with gold trim, **without** the knee guard | 158 knee to ankle, 65 thick at the top, 38 at the ankle |
| `knee_guard` | Green and gold guard, side view | 49 × 76 |
| `boot` | Flat on the ground | 143 × 61 |
| `guide` | All the parts put together in one running pose, half size. For reference only | About 280 tall |

The far shoulder pad may stay painted on the torso.

## The six things that matter most

1. **Paint limbs at their final thickness.** Redhorn's were too thin and had to be stretched by up to 46%, which made them lumpy. Lay each limb over the picture to check.
2. **Paint past every joint.** Continue each limb about 25 pixels beyond the joint at both ends, with a rounded end, so nothing gaps when it bends.
3. **No dark outline around those rounded ends.** Let the outline fade out there. Keep it along the sides of the limb.
4. **Keep the three torsos the same outline** at the back, neck and belt, with the neck and waist in the same place. Only the shoulder and the chest emblem move. Redhorn's back changed shape, so his hump visibly grows and shrinks as he runs.
5. **Match the brightness.** The current run averages 94 out of 255 across its solid pixels. Redhorn's parts came out about 9% too dark.
6. **One costume.** Same green, gold, purple and bone colours, same trim and same light direction in every part.

## File rules

- One RGBA PNG with a fully transparent background. No labels, shadows, glow or pale edges.
- At least 32 pixels of empty space between parts, and at least 10 inside each rectangle. Sheet size is up to you, no more than 2048 pixels on a side.
- Each part appears once, whole, and with nothing overlapping it.
- `parts.json` in the same layout as `public/assets/illustrated/animation-parts/redhorn/parts.json`, with `pixelsPerMetre` 205 and `nominalCharacterHeightMetres` 2.75. Give each part its rectangle, and its joints measured from the rectangle's top left corner.

| Part | Joints to list |
|---|---|
| `head` | `neck` |
| `torso_a`, `torso_c`, `torso_b` | `neck`, `nearShoulder`, `farShoulder`, `waist`, `nearHip`, `farHip`, `cape` |
| `shoulder_pad` | `shoulder` |
| `cape` | `collar` |
| `skirt` | `waist` |
| upper arms | `shoulder`, `elbow` |
| forearms | `elbow`, `wrist`, `grip` (centre of the fist) |
| `thigh` | `hip`, `knee` |
| `shin` | `knee`, `ankle` |
| `knee_guard` | `knee` |
| `boot` | `ankle`, `ground` (middle of the sole) |

## Where to put it

Start a new branch from `main`, named **`assets/graveyard-jointed-parts`**, and add only these files:

- `public/assets/illustrated/animation-parts/graveyard/graveyard-e-parts.png`
- `public/assets/illustrated/animation-parts/graveyard/parts.json`
- `docs/GRAVEYARD-JOINTED-PARTS.md`: what was made, and anything you are unsure of
- `docs/images/graveyard-jointed-static-check.jpg`: the actual parts from the sheet, put together in the pose of the left-hand figure above, beside that figure at the same size

Please push it, but do not merge it.

## Check before you push

- [ ] All 16 parts are there, with the exact names above
- [ ] In the static check, limbs are as thick as in the current run, and he is the same height
- [ ] No gaps at the shoulder, elbow, hip, knee or ankle
- [ ] Laid over each other, the three torsos match at the back, neck and belt
- [ ] On a bright background, no pale edges and no stray pixels
- [ ] No existing file has changed

## What happens next

Claude Code bakes the run, compares it with the current one and shows Chris both. The current run stays in the game until Chris approves the new one.

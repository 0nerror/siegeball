# Art brief: jointed parts for the last four teams

**For ChatGPT.** Paint one sheet of separate body parts for each of these teams: **Stonewall, Scrapheap, Ironjaw and Silverwind**. Four sheets in total. Claude Code poses the parts into eight-frame side runs, exactly as was done for Redhorn and Graveyard.

Your Graveyard sheet was excellent and went into the game. Work the same way: same quality, same care with sizes, same file layout. Its files are the example to copy: `public/assets/illustrated/animation-parts/graveyard/`.

**Please do not paint run frames, change game code, or change any existing file.**

Do the teams in this order and push after each one, so finished teams can be used even if you have to stop: **1. Stonewall, 2. Scrapheap, 3. Ironjaw, 4. Silverwind.**

## Rules for every team

1. **Paint everything facing right.** Left runs are made by mirroring. Scrapheap and Ironjaw wear different things on each side, so they need a few extra parts, listed below. Those face right as well.
2. **Paint parts upright**, as if the athlete stood straight, with limbs hanging straight down.
3. **Paint at the size given.** Each team's reference picture is at the exact scale to paint, so you can lay parts straight over it. It is enlarged to twice the game's size, so paint sharper detail than you see there. Sizes are in pixels, give or take about 5, and cover the visible part only.
4. **Paint about 25 pixels past every joint** with a rounded end, and let the dark outline fade out around that end. Keep the outline along the sides.
5. **Keep rounded ends no wider than the limb.** Graveyard's bone ends were a quarter too wide and had to be narrowed.
6. **Three torsos, one outline.** `torso_a` has the near shoulder turned back, `torso_b` turned forward, and `torso_c` halfway. Back, neck and belt must match exactly. Only the front of the chest and the near shoulder change. This worked perfectly for Graveyard.
7. **Keep the chest as wide and as detailed as in the reference.** Graveyard's came out slimmer and plainer than the original.
8. **Match brightness and contrast.** Graveyard's brightness was right, but its contrast was about 15% too soft. Shadows need to be properly dark and highlights properly bright. Targets are in each team's table.
9. **One costume.** Same colours, trim, face and light direction in every part.
10. **Hair stays on the head**, streaming back as in the reference. Leave a clear gap between hair and neck where you can.

## Parts every team needs

| Part name | What it is |
|---|---|
| `head` | Head, hair and beard, with the **full neck** down to where it goes inside the collar |
| `torso_a`, `torso_c`, `torso_b` | Chest and belt. No head, near shoulder pad, arms or skirt. The far shoulder pad may stay painted on, except on Ironjaw |
| `shoulder_pad` | Near shoulder pad as a complete shell that sits over the arm. **Not Scrapheap**, who has none |
| `skirt` | Whatever hangs below the belt, with a waistband to hide under it |
| `near_upper_arm`, `near_forearm` | The arm closest to the viewer. The forearm includes the closed fist |
| `far_upper_arm`, `far_forearm` | The other arm, seen from its inner side |
| `thigh`, `shin`, `boot` | One drawing serves both legs. The shin has no knee guard. The boot is flat on the ground |
| `knee_guard` | Side view, on its own |
| `guide` | The actual parts put together in one running pose, half size. For reference only |

---

## 1. Stonewall

![Stonewall at the exact scale to paint](images/stonewall-e-reference.png)
![Stonewall measured](images/stonewall-e-measured.jpg)

**15 parts.** `pixelsPerMetre` **250.66**, `nominalCharacterHeightMetres` 2.25. Brightness averages 86 of 255, contrast (standard deviation) 49.

| Part | Size |
|---|---|
| `head` | Face and beard 165 × 185. The ponytail adds about 175 to the left |
| torsos | About 215 from neck to belt, 190 wide |
| `shoulder_pad` | 174 × 115 |
| `skirt` | Armour flaps, 235 × 110 |
| upper arms | 120 shoulder to elbow, 120 thick. Very stocky |
| forearms | 110 elbow to wrist, 80 thick with the wraps. Fist 65 × 75 |
| `thigh` | 95 hip to knee, 110 thick. Dark cloth at the top, straps near the knee |
| `shin` | 92 knee to ankle, 88 thick |
| `knee_guard` | 75 × 84 |
| `boot` | 170 × 62 |

- The zigzag tattoo is on **both** upper arms, so mirroring is fine.
- The legs are very short. Paint the full thigh, including what the skirt hides.

---

## 2. Scrapheap

![Scrapheap at the exact scale to paint](images/scrapheap-e-reference.png)
![Scrapheap measured](images/scrapheap-e-measured.jpg)

**16 parts.** `pixelsPerMetre` **296.84**, `nominalCharacterHeightMetres` 1.9. Brightness averages 82 of 255, contrast 45.

| Part | Size |
|---|---|
| `head` | 308 × 218 with hair, ear and nose |
| torsos | About 175 from neck to belt, 105 wide. Pouches on the belt |
| `skirt` | His ragged shorts, 200 × 110, covering the tops of both legs |
| upper arms | 100 shoulder to elbow, 50 thick |
| `near_forearm` | **Spring bracer**, 107 × 127. 100 elbow to wrist. Fist 75 × 60 |
| `far_forearm` | **Plain arm with a wristband**, inner side. 100 elbow to wrist, 45 thick |
| `thigh` | 100 hip to knee, 60 thick |
| `shin` | 122 knee to ankle, 70 thick, with the striped sock and boot leg |
| `knee_guard` | 57 × 74 |
| `boot` | 152 × 67 |

**The spring bracer and the knee pad are only on his own right side.** Running right, that is the side nearest the viewer. Running left, it is the far side. So paint two more forearms, also facing right:

| Extra part | What it is |
|---|---|
| `left_near_forearm` | The plain arm with wristband, seen from its **outer** side |
| `left_far_forearm` | The spring bracer, seen from its **inner** side |

The knee pad needs no extra part. Do not paint one on the thigh or shin.

---

## 3. Ironjaw

![Ironjaw at the exact scale to paint](images/ironjaw-e-reference.png)
![Ironjaw measured](images/ironjaw-e-measured.jpg)

**18 parts.** `pixelsPerMetre` **272**, `nominalCharacterHeightMetres` 2.95. Brightness averages 76 of 255, contrast 41.

| Part | Size |
|---|---|
| `head` | 285 × 212 with the mane |
| torsos | About 250 from neck to belt, 200 wide. Fang emblem on the chest |
| `shoulder_pad` | Spiked plate, 193 × 167 including spikes |
| `skirt` | Ragged cloth, 310 × 110 with the tails |
| upper arms | 148 shoulder to elbow, 105 thick. Heavy muscle |
| forearms | 115 elbow to wrist, 115 thick at the bands. Fist 100 × 80 |
| `thigh` | 143 hip to knee, 125 thick, with straps |
| `shin` | 170 knee to ankle, 115 thick at the cloth cuff, 90 at the ankle |
| `knee_guard` | 93 × 111 |
| `boot` | 193 × 84 |

**The spiked pad is only on his own right shoulder.** Running left, the viewer sees his bare left shoulder, and only the tips of the pad behind his neck. See the bottom row of `animation-pilot/ironjaw` or the left-facing pose in `characters/ironjaw-idle.png`. So:

- Paint the torsos **with no pad, no pad strap and no far pad**, and with the gold-trimmed armhole complete.
- Paint three more parts, also facing right:

| Extra part | What it is |
|---|---|
| `strap` | The short strap and buckle that hangs from the pad to the belt, about 45 × 120. Used only when he runs right |
| `left_near_upper_arm` | The bare arm with its **complete rounded shoulder muscle**, since no pad covers it. Same length and thickness |
| `far_shoulder_pad` | The spiked pad seen past the chest from the other side, as it peeks out behind the neck when he runs left |

---

## 4. Silverwind

![Silverwind at the exact scale to paint](images/silverwind-e-reference.png)
![Silverwind measured](images/silverwind-e-measured.jpg)

**15 parts.** `pixelsPerMetre` **202.88**, `nominalCharacterHeightMetres` 2.78. Brightness averages 113 of 255, contrast 52.

| Part | Size |
|---|---|
| `head` | 178 × 110 with the hair, plus the neck |
| torsos | About 165 from collar to belt, 95 wide. High green collar |
| `shoulder_pad` | White feathers, 105 × 63 |
| `skirt` | White feathers, mostly at the back, 143 × 110 |
| upper arms | 96 shoulder to elbow, 45 thick |
| forearms | 80 elbow to wrist, 38 thick. Fist 42 × 45 |
| `thigh` | 142 hip to knee, 78 thick at the top, 55 near the knee |
| `shin` | 158 knee to ankle, 62 thick at the top, 38 at the ankle |
| `knee_guard` | 38 × 81 |
| `boot` | 104 × 56 |

**This is the hardest one, because long smooth limbs show every joint.** Take extra care with rule 4. Paint the elbow and knee ends as smooth skin or cloth with soft, even shading and no dark edge, so one limb can slide over the next unseen. Keep the muscle lines away from the ends.

---

## Files

- One RGBA PNG a team, with a fully transparent background. No labels, shadows, glow or pale edges.
- At least 32 pixels between parts and at least 10 clear inside each rectangle. No more than 2048 pixels on a side.
- `parts.json` in the same layout as Graveyard's, with these joints, measured from each rectangle's top left corner:

| Part | Joints |
|---|---|
| `head` | `neck` |
| torsos | `neck`, `nearShoulder`, `farShoulder`, `waist`, `nearHip`, `farHip` |
| `shoulder_pad`, `far_shoulder_pad` | `shoulder` |
| `strap` | `top` |
| `skirt` | `waist` |
| all upper arms | `shoulder`, `elbow` |
| all forearms | `elbow`, `wrist`, `grip` (centre of the fist) |
| `thigh` | `hip`, `knee` |
| `shin` | `knee`, `ankle` |
| `knee_guard` | `knee` |
| `boot` | `ankle`, `ground` (middle of the sole) |

Start one new branch from `main`, named **`assets/roster-jointed-parts`**. For each team add only:

- `public/assets/illustrated/animation-parts/<team>/<team>-e-parts.png`
- `public/assets/illustrated/animation-parts/<team>/parts.json`
- `docs/images/<team>-jointed-static-check.jpg`: the actual parts posed like the left-hand figure in that team's reference, beside that figure, at the same size. For Scrapheap and Ironjaw, add a third figure using the left-run parts

And one shared page, `docs/ROSTER-JOINTED-PARTS.md`: what was made for each team, and anything you are unsure of.

Use the folder names `stonewall`, `scrapheap`, `ironjaw` and `silverwind`. Push the branch after each team, but do not merge it.

## Check each team before pushing

- [ ] Every part is there, with the exact name: 15, 16, 18 and 15
- [ ] In the static check, the athlete is the same height as the reference, with limbs and chest as thick
- [ ] No gaps at the shoulder, elbow, hip, knee or ankle
- [ ] Laid over each other, the three torsos match at the back, neck and belt
- [ ] Brightness and contrast are close to that team's targets
- [ ] Nothing one-sided is painted on a shared part
- [ ] On a bright background, no pale edges and no stray pixels
- [ ] No existing file has changed

## What happens next

Claude Code bakes each run, compares it with the current one and shows Chris both. The current runs stay in the game until Chris approves the new ones.

# Art brief: hits, falls, winning, losing and the missing moves

**For ChatGPT.** All six teams now run, throw and tackle with proper art. Everything else still uses one old pose that is tipped over or bounced by code. This brief covers the rest: getting hit, falling, lying knocked out, getting up, celebrating, sulking, and the moves that have no drawings yet.

**These are ordinary drawn frames, not jointed parts.** Work the way you did for the throw and tackle sheets in `public/assets/illustrated/animation-actions/`. Those went straight into the game.

**Please do not change game code or any existing file.** Only add new ones.

## Order of work

Do each stage for **all six teams** before starting the next. Push after every sheet, so finished art can be used even if you have to stop.

| Stage | What | Files a team | Total |
|---|---|---|---|
| **1** | Hit, fall, knocked out, get up | 1, or 2 for Ironjaw and Scrapheap | 8 sheets |
| **2** | Winning and losing | 2 | 12 sheets |
| **3** | A second, funnier knockdown, and being zapped | 1, or 2 for Ironjaw and Scrapheap | 8 sheets |
| **4** | Large victory and defeat pictures for the results screen | 2 | 12 pictures |
| **5** | Catch, dodge, leap, special move | 1, or 2 for Ironjaw and Scrapheap | 8 sheets |
| **6** | Throws and tackles toward and away from the viewer | 2 | 12 sheets |

Team order in each stage: Ironjaw, Stonewall, Silverwind, Scrapheap, Redhorn, Graveyard.

## Sizes

Two cell sizes a team: **wide** for people falling over, **tall** for people with their arms in the air. Every sheet is a grid 4 cells across. The anchor is the point on the ground between the feet, measured from the cell's top left corner.

| Team | `pixelsPerUnit` | Standing height | Wide cell, anchor | Tall cell, anchor |
|---|---|---|---|---|
| Ironjaw | 136 | 401 px | 512 × 448, (256, 435) | 448 × 512, (224, 499) |
| Stonewall | 125.33 | 282 px | 448 × 320, (224, 307) | 384 × 416, (192, 403) |
| Silverwind | 101.44 | 282 px | 448 × 320, (224, 307) | 384 × 416, (192, 403) |
| Scrapheap | 148.42 | 282 px | 448 × 320, (224, 307) | 384 × 416, (192, 403) |
| Redhorn | 103.03 | 340 px | 448 × 384, (224, 371) | 448 × 480, (224, 467) |
| Graveyard | 102.55 | 282 px | 448 × 320, (224, 307) | 384 × 416, (192, 403) |

Each guide below shows the character at the exact final size. Blue is the ground line and yellow is the anchor. The faded lying figure is only the standing drawing tipped over. **Use it for size, and draw a proper lying pose.**

![Ironjaw](images/ironjaw-reactions-guide.jpg)
![Stonewall](images/stonewall-reactions-guide.jpg)
![Silverwind](images/silverwind-reactions-guide.jpg)
![Scrapheap](images/scrapheap-reactions-guide.jpg)
![Redhorn](images/redhorn-reactions-guide.jpg)
![Graveyard](images/graveyard-reactions-guide.jpg)

For costume and face, use the eight idle drawings in `public/assets/illustrated/characters/<team>-idle.png`.

## Rules for every frame

1. **The game does the lifting and sliding.** It already throws a hit player into the air, slides them back, and raises a jump. So keep the lowest part of the body on the ground line and the hips over the anchor, **even in mid-air poses**. The one exception is the winning sheet, where small hops are welcome.
2. **Same size in every frame.** A bent or lying body takes less height, but the head, fists and boots never shrink or grow.
3. **One costume.** Same face, colours, trim, line weight and light in all frames.
4. **One-sided gear stays on the correct side.** Ironjaw's spiked pad and its strap are on their own right shoulder. Scrapheap's spring bracer and knee pad are on their own right arm and knee. These two teams need separate left-facing sheets, **drawn, not mirrored**.
5. **Redhorn has split hooves on both feet, never boots.** Some old drawings get this wrong.
6. **Do not draw** the stone, shadows, dust, stars, speed lines, sparks, lettering or props. The game adds stars, dust and flashes itself.
7. **Loops must join up.** The last frame leads naturally back to the first.
8. **Big, readable poses.** Players are about 100 to 150 pixels tall on screen, so the outline has to tell the joke.
9. Funny, not gory. No blood or injuries.

---

## Stage 1: hit, fall, knocked out, get up

**File `hits-e.webp`**, wide cells, 4 × 4. Ironjaw and Scrapheap also need `hits-w.webp`, facing left.

In the E sheet the player **faces right and is knocked to the left**, because the game always turns them toward whoever hit them. They land on their back with the **head on the left**. In the W sheet, everything goes the other way.

| Row | Clip | Time a frame | Loops | Frames |
|---|---|---|---|---|
| 1 | `stagger:E` | 150 ms | No | **0** head and chest snap back. **1** rocking on one heel, arms windmilling. **2** catching their balance. **3** almost back in the idle stance, annoyed. Never falls |
| 2 | `fall:E` | 80 ms | No | **0** folded by the hit, feet leaving the ground. **1** flat out in the air, face up. **2** shoulders land, legs still up. **3** flat on the back |
| 3 | `knockout:E` | 220 ms | Yes | Flat on the back, same place as fall frame 3. Only small changes: chest rises, a foot twitches, dazed eyes, a hand lifts and flops |
| 4 | `getup:E` | 150 ms | No | **0** propped on the elbows. **1** sitting up. **2** on one knee, pushing up. **3** standing, shaking it off, close to the idle stance |

Fall frame 3, every knockout frame and get-up frame 0 must line up. The body must not jump between rows.

How each team lies there:

| Team | Knocked out |
|---|---|
| Ironjaw | Arms wide, tongue out, still trying to growl |
| Stonewall | Rigid as a plank, boots straight up, arms crossed, refusing to admit it |
| Silverwind | Back of the hand on the forehead, one knee raised. A tragic heroine |
| Scrapheap | Limbs in four directions, giddy grin, goggles crooked |
| Redhorn | A huge heap, tongue out, one hoof kicking |
| Graveyard | Hands folded on the chest, entirely at home |

---

## Stage 2: winning and losing

Everyone turns to the camera for these, so there is **one front view (S) only**. No left or right versions.

**File `win-s.webp`**, tall cells, 4 × 4.

| Rows | Clip | Time a frame | Loops | When it shows |
|---|---|---|---|---|
| 1–2 | `celebrate:S`, 8 frames | 110 ms | Yes | A few seconds after scoring. Quick and bouncy |
| 3–4 | `victory:S`, 8 frames | 130 ms | Yes | After winning the match. Bigger and prouder. Frame 0 should also work as a still picture |

**File `lose-s.webp`**, tall cells, 4 × 2.

| Row | Clip | Time a frame | Loops | When it shows |
|---|---|---|---|---|
| 1 | `sulk:S`, 4 frames | 260 ms | Yes | The other side has just scored. Annoyed, still standing |
| 2 | `defeat:S`, 4 frames | 320 ms | Yes | The match is lost. May sit or kneel. Slow and theatrical |

All five players on a team use the same drawings, and the game starts them at different moments. Keep hips over the anchor so they do not drift into each other.

| Team | Celebrate | Victory | Sulk | Defeat |
|---|---|---|---|---|
| **Ironjaw** "We came. We saw. We bit it." | Pounds the chest, roars | Flexes both arms, snaps at the air, flexes again | Arms folded, lip out | On one knee, punching the ground |
| **Stonewall** "No." | One stiff nod, then a very small stomping dance | Fists on hips, beard thrown back, booming laugh | Slowly shakes the head: no | Sits down heavily, chin in both fists |
| **Silverwind** "You may applaud now." | A twirl and a hair flick | Deep bow, then blows kisses to the crowd | Looks away, hand to the brow | Sinks gracefully to the knees, overcome |
| **Scrapheap** "It was like that when we got here!" | Frantic jumping, arms everywhere | Mad cackling jig, elbows and knees flying | Ears droop, shrugs, points at someone else | Pulls the ears down over the eyes |
| **Redhorn** "Gate? What gate?" | Stamps a hoof, tosses the horns | Rears back, bellows, both fists high | Snorts, glares at the ground | Sits like a sad cow, horns drooping |
| **Graveyard** "Over our dead bodies. Again." | Rattling dance, loose knees and elbows | Lifts off their own skull and raises it like a hat | Drops the jaw, then pushes it shut | Falls in a tidy heap of bones and armour, skull on top, still sighing |

---

## Stage 3: a second knockdown, and being zapped

The same fall every time gets dull. The game will pick between this one and stage 1 at random.

**File `knockdown-e.webp`**, wide cells, 4 × 4. Ironjaw and Scrapheap also need `knockdown-w.webp`.

| Row | Clip | Time a frame | Loops | Frames |
|---|---|---|---|---|
| 1 | `fall2:E` | 80 ms | No | **0** spun round by the hit. **1** twisting in the air, belly down. **2** lands on the chin, rear end highest. **3** flat on the face. Head on the **left** |
| 2 | `knockout2:E` | 220 ms | Yes | Face down, one arm slowly waving for help or patting the ground |
| 3 | `getup2:E` | 150 ms | No | **0** pushing the chest up. **1** on hands and knees. **2** on one knee, turning to face right. **3** standing, close to the idle stance |
| 4 | `shock:E` | 80 ms | Yes | Zapped or scalded, still standing. Rigid, hair and ears on end, fingers spread, teeth clenched, shaking between frames |

---

## Stage 4: large pictures for the results screen

One victory and one defeat picture a team. **1024 × 1024**, transparent, whole character, in the style of the cover art.

- Victory: the best moment of `victory:S`, with more drama and detail.
- Defeat: the best moment of `defeat:S`, funny rather than sad.
- Fill about 90% of the height, with nothing cut off. No text, background or trophy.

Save as `public/assets/illustrated/results/<team>-victory.webp` and `<team>-defeat.webp`.

---

## Stage 5: the missing moves

**File `moves-e.webp`**, tall cells, 4 × 4. Ironjaw and Scrapheap also need `moves-w.webp`.

| Row | Clip | Time a frame | Loops | Frames |
|---|---|---|---|---|
| 1 | `catch:E` | 65 ms | No | **0** hands reaching up and forward. **1** hands closing at chest height. **2** hugged to the body, rocked back. **3** settling. Leave room for the stone, but do not draw it |
| 2 | `dodge:E` | 68 ms | No | A quick swerve past someone: **0** dip, **1** twist, body bent away, **2** slipping by, **3** back in stride |
| 3 | `leap:E` | 210 ms | No | **0** crouch. **1** taking off, arms going up. **2** full stretch, both hands high. **3** landing, knees bent. Feet stay on the ground line, because the game raises the jump |
| 4 | `special:E` | 140 ms | No | The wind-up of the team's special move, below. The move goes off **after** frame 3, so that is the strongest pose |

| Team | Special | Wind-up |
|---|---|---|
| Ironjaw | Earthshaker | Both fists raised high, then smashed into the ground |
| Stonewall | Iron Fortress | Stamps both boots wide, sets the shoulders, arms crossed like a gate |
| Silverwind | Windstep | Rises on the toes, arms swept back, hair and feathers streaming |
| Scrapheap | Rocket Toss | Bracer arm wound right back, tongue out, one eye shut. Do not draw the rocket |
| Redhorn | Stampede | Head down, horns forward, one hoof scraping the ground |
| Graveyard | Second Death | Arms slowly raised, palms up, as if calling everyone out of their graves |

---

## Stage 6: throws and tackles toward and away from the viewer

About a quarter of tackles go straight up or down the screen and show no tackle at all.

**Files `throw-tackle-s.webp`** (toward the viewer) and **`throw-tackle-n.webp`** (away, seen from behind). Tall cells, 4 × 4, in the same layout as `throw-tackle-e.webp`. All six teams, no mirroring.

| Rows | Clip | Time a frame | Frames |
|---|---|---|---|
| 1 | `windup:S`, 4 | 52.5 ms | Stone held overhead or behind the shoulder, drawn further back each frame |
| 2 | `throw:S`, 4 | 52.5 ms | The stone leaves the hand on frame **0**, marked `"release"`, then follow-through |
| 3–4 | `tackle:S`, 8 | 75 ms | Crouch, lunge, contact on frame **4**, marked `"contact"`, then recovery to the stance |

For the rear sheet, use `windup:N`, `throw:N` and `tackle:N`. Toward the viewer, the lunging shoulder gets a little bigger. Away, the back and boot soles show.

---

## Files

Start **one new branch from `main`** named `assets/reactions`. Push it, but do not merge it.

```
public/assets/illustrated/animation-reactions/<team>/
    atlas.json
    hits-e.webp          stage 1   (and hits-w.webp for ironjaw, scrapheap)
    win-s.webp           stage 2
    lose-s.webp          stage 2
    knockdown-e.webp     stage 3   (and knockdown-w.webp for ironjaw, scrapheap)
    moves-e.webp         stage 5   (and moves-w.webp for ironjaw, scrapheap)
    throw-tackle-s.webp  stage 6
    throw-tackle-n.webp  stage 6
public/assets/illustrated/results/<team>-victory.webp, <team>-defeat.webp    stage 4
docs/REACTIONS-PACK.md   what was made, and anything you are unsure of
```

- Transparent WebP with alpha. No white or dark halo, no stray pixels, nothing touching a cell's edge.
- One `atlas.json` a team, in the same layout as `animation-actions/<team>/atlas.json`. Add to it as sheets are finished. Every clip gives its `file`, `imageSize`, `grid`, `loop` and `frames`, and every frame its `cell`, `anchor`, `opaqueBounds` and `durationMs`.
- Clip keys exactly as written above, such as `"stagger:E"`. For left-facing sheets use `:W`.

## Check each sheet before pushing

- [ ] Standing frames are as tall as the guide, and heads and boots are the same size throughout
- [ ] The lowest part of the body is on the ground line, except hops in the winning sheet
- [ ] E sheets: player faces right, falls to the left, head on the left when lying
- [ ] Rows that follow each other line up, and loops join
- [ ] One-sided gear is on the correct side, and Redhorn has two hooves
- [ ] Play each row as a small animation and watch it before pushing
- [ ] No existing file has changed

## What happens next

Claude Code adds each finished stage to the game, tests it in real matches and shows Chris before publishing. Names such as `victory`, `defeat`, `fall2` and `shock` are new, and Claude Code will teach the game to use them.

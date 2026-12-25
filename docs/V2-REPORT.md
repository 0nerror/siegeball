# Siegeball v2: development report

Branch `feature/siegeball-v2`. `main` and the published game are unchanged. Nothing has been deployed.

**In short:** the siege game is complete and playable in every mode, sound works, and the commentary is in speech bubbles. The new animation engine runs the Ironjaw pilot in real matches. The pilot art is a clear step up, but only two of its eight directions are good enough to keep as drawn.

## 1. What changed in play

| Rule | How it works now |
|---|---|
| Wards | Three per fortress. Break two and the gate opens. A direct hit, a bank shot or a loose rebound all count, and so does hitting your own |
| Gate | Open for 9 seconds with a countdown, then slams shut and one ward grows back |
| Breach | One point. The fortress is rebuilt and play restarts |
| Ward ring | Nobody can walk the stone up to the enemy gate. You have to throw it |
| Fuse | 4 seconds in one pair of hands, then it bursts and flattens the carrier |
| Finish | Two halves, or first to 3. A tie goes to sudden death; after 60 seconds both gates jam open |
| Classic | The original game, one switch in match setup |

**Signature moves in the siege, and how to beat them**

| Team | Effect | Counter |
|---|---|---|
| Ironjaw | Earthshaker holds an open gate up 3 seconds longer | Leap, or stand off |
| Stonewall | Every standing ward gets a shell that eats one hit | Hit it twice, or use a rocket |
| Silverwind | A ward broken during Windstep returns the stone to the thrower | Tackle before the throw |
| Scrapheap | Rocket hits from anywhere and cracks shells | Knock the stone loose during the wind-up |
| Redhorn | Stampede is the only way to carry over the ward ring | Sidestep; a miss leaves them staggering |
| Graveyard | One broken ward mends itself | Open the gate quickly |

Season, career and practice all use the siege rules. Practice has 11 lessons.

**Presentation:** carved ward stones with tethers to the gate, a timber gate that flies up and slams down, debris, shockwaves, dust, short freezes, restrained shake, a target marker while charging, and impact lettering (WHAM!, KRAK!, THUD!, BZZT!). Reduced motion and shake settings still apply. The wards, gate and rubble are painted in code over the approved terrain art; see section 5 for proper replacements.

**Commentary:** about 270 exchanges (up from about 100), plus short lines for each team. Pip gets jagged shouting bubbles; Brann gets dry round ones. A line is not reused in a match until its situation has run out of fresh ones. There are no voices.

## 2. Computer players

They pick wards, guard weak ones, pass before the fuse, intercept, chase rebounds, storm open gates, and change risk with score and clock. Difficulty changes reaction, decisions and aim, not speed or strength.

| Check (computer against computer) | Result |
|---|---|
| 420 Pro matches | All finished. 92 went to overtime (22%) |
| Average match | 6 min 48 s including stoppages, winning margin 1.6 |
| 120 Rookie and 120 Legend matches | All finished |
| 60 Classic matches | All finished |
| Win rate by team at Pro | Ironjaw 43%, Redhorn 44%, Scrapheap 49%, Stonewall 53%, Graveyard 54%, Silverwind 57% |
| Same athletes, sharper side wins | Pro over Rookie 30 of 36, Legend over Pro 33 of 36, Legend over Rookie 36 of 36 |
| Clumsy stand-in for a new player | Wins 17 of 24 on Rookie, 4 on Pro, 3 on Legend |

A typical Pro match has about 38 throws at targets, 20 broken wards, 10 gate openings and 3 breaches.

Problems found and fixed by these matches: stalemates in overtime, breaches being too rare, and Redhorn winning 22% while Silverwind won 72%. Rookie is less even (33% to 68% by team), because slow reactions suit teams that throw from range.

## 3. Sound

All 17 recordings decode, and all 16 sound names played in real matches.

The silence in the old version had two causes. The game asked the browser for sound only after a download, by which time the click no longer counted as permission. It also asked for the crowd once, before the file was ready, and never again. Both are fixed.

| Check in Chromium | Result |
|---|---|
| Before any input | Silent, as browsers require |
| After a real key press | Playing |
| Crowd alone, loudest moment (3 runs) | 0.030 to 0.033 RMS |
| Heavy tackle, loudest moment (3 runs) | 0.184 to 0.204 RMS, about six times the crowd |
| Paused, muted, back on the title screen | 0 |
| Crowd loops after a rematch | Exactly 1 |

These are measured signal levels. **Nobody has listened to the mix yet**, so please judge the balance by ear.

Heavier players hit deeper and louder, and big hits layer several of your recordings.

## 4. Ironjaw run cycle, in motion

Checked in the viewer at normal and reduced speed, frame by frame, and in a real match (543 seconds of running by five players).

![One player, every fourth game frame, from a real match](images/ironjaw-in-match.jpg)

| Direction | Verdict | What happens |
|---|---|---|
| S (toward viewer) | **Works** | Feet alternate properly. Small jump in scale and expression at the halfway frame; boots sit 10 px higher in frames 4–7 |
| N (away) | **Works** | Feet alternate, very steady head. Second half sits about 8 px higher |
| SE | **Adjust** | Best foot contact of all (47–49 px a frame), but the same leg leads both steps, so it limps |
| SW | **Redraw frames 4–7** | Same leg leads. Planted foot barely moves back, so it slides |
| NE | **Redraw frames 4–7** | Same leg leads. Planted foot slips forward, then jumps. Body sways 26 px |
| NW | **Redraw** | Foot movement is erratic from frame to frame, and the same leg leads |
| E | **Redraw all 8** | Body snaps from open chest with emblem to turned away at frames 4–5. Same leg leads |
| W | **Redraw all 8** | Same snap at frames 2–3 and 7–0. Same leg leads. Stride a third shorter than E |

| Quality | Result |
|---|---|
| Smoothness | Much better than the old two poses, even where flawed |
| Foot sliding | Playback now matches ground speed to within 1–5% in all directions. What sliding remains is in the drawings |
| Bouncing | Head height varies 1–12 px in the art. The engine adds none |
| Size and ground contact | Steady; boots stay on the marker ring through turns |
| Costume | Consistent except the E and W torso swap |
| Turning | The stride never restarts on a turn. About 5% of heading changes flick back within a quarter second |
| Response | Animation follows the rules, so controls are not delayed |

**One thing the game is hiding, on purpose:** E and W play only half their frames (E 0–3, W 4–7), because the torso snap looked worse than a shorter loop. The full sheets can be seen in `anim.html`. Nothing is masked with stretch, tilt or camera movement: drawn clips get none.

The engine takes any number of frames, a duration for each, loops or one-shots, named events, and separate packs per team. Missing or broken clips fall back one by one to the original poses. Slots exist for idle, run, sprint, carry, pass, throw, catch, leap, dodge, tackle, stagger, fall, knockout, get up, celebrate, sulk and special.

## 5. Artwork for ChatGPT to make next

### First: fix the Ironjaw run

Same format as the pilot, so files drop straight in: 4×2 sheet of 448×448 cells (1792×896), transparent WebP, 8 frames at 85 ms (680 ms loop), anchor at (224, 430), 136 px per world unit.

1. **E and W, all 8 frames.** W must not be a mirror of E, because the shoulder armour is on one side.
2. **NW, all 8 frames. NE and SW, frames 4–7.**
3. **SE, frames 4–7**, with the other leg leading.
4. **S and N**: lower frames 4–7 onto the same ground line.

What every direction needs:

- Frame 0: left foot lands. Frame 4: **right** foot lands. Frames 4–7 are the same positions as 0–3 with arms and legs swapped.
- The planted foot moves back evenly: about 75 px a frame side-on, 52 px on diagonals.
- Sole of the planted foot on y = 430 in every frame.
- Chest and shoulders keep the same angle for all 8 frames. The emblem is visible in all or none.
- Head height moves no more than 8 px. Hips stay within 10 px of centre.
- Same face, armour, hair volume and line weight throughout.

### Then: the same run for the other five teams

8 directions × 8 frames each. Please use **320×320 cells** (sheet 1280×640), anchor (160, 307), 96 px per unit. That is still sharper than players appear at 1080p, and halves graphics memory: one team's run at 448 px takes about 68 MB, at 320 px about 35 MB. Redhorn's horns may need 384×384 cells.

Loop length: Scrapheap and Silverwind 560 ms, Graveyard and Stonewall 680 ms, Redhorn 760 ms.

### Then: actions, all six teams, in this order

| Action | Frames | Length | Loops | Directions | Must show |
|---|---|---|---|---|---|
| Throw | 6 | 420 ms | No | 8 | Wind-up in 0–2, stone leaves the hand at frame 3 |
| Tackle | 6 | 600 ms | No | 8 | Crouch 0–1, contact at 2–3, recovery 4–5 |
| Fall | 6 | 320 ms | No | E, W | Airborne at 2, flat on the ground at 5 |
| Knocked out | 4 | 800 ms | Yes | E, W | Lying flat, dazed |
| Get up | 6 | 350 ms | No | E, W | Starts from the last fall frame, ends standing |
| Carry the stone | 8 | As run | Yes | 8 | Run with an empty cradling arm; the stone is drawn by the game |
| Idle breathing | 6 | 1200 ms | Yes | 8 | Feet do not move at all |
| Catch | 4 | 260 ms | No | 8 | Hands close at frame 1 |
| Stagger | 5 | 500 ms | No | E, W | Off balance, stays standing |
| Dodge | 6 | 270 ms | No | 8 | Quick sidestep or spin |
| Pass | 4 | 260 ms | No | 8 | Release at frame 1 |
| Celebrate | 8 | 960 ms | Yes | S, SE, SW | A different joke per team |
| Signature move | 8 | 700 ms | No | 8 | One per team; hits at frame 4 |
| Sprint | 8 | 520 ms | Yes | 8 | Longer lean and stride than the run |

Lying poses need wider cells: 448×320, anchor (224, 307). Do not draw the stone, shadows, dust or speed lines into any sheet. Include an `atlas.json` like the pilot's; clip names such as `"tackle:SE"` let several actions share one file. Extra timings can go in it as `"events": ["release"]` on a frame.

### Fortress art (currently painted in code)

| Asset | Size | Notes |
|---|---|---|
| Ward stones | 512×512, transparent | 3 runes × awake, asleep, shell-covered (9 images), facing the viewer. Leave the glow pale so the game can tint it |
| Ward shattering | 6 frames of 512×512, 50 ms each | Transparent |
| Broken ward rubble | 512×512, seen from above | Transparent |
| Gate door | 2048×716 | One per arena (6). Flat front view |
| Commentator faces | 512×512 | Pip and Brann × calm, shouting, horrified |

## 6. Sounds still needed

Ogg, mono (crowd stereo), peaks around −6 dB, no music or speech. The file name is what the game looks for; adding it to the manifest is enough.

| Priority | Names | Length | Description |
|---|---|---|---|
| 1 | `seal.break` ×3 | 1.2 s | Magic stone shattering, falling shards |
| 1 | `gate.open`, `gate.close` | 1.5 s, 1 s | Chains and timber hauled up; heavy slam |
| 1 | `horn.goal`, `horn.period`, `horn.final` | 2–3 s | War horns, the last one longest |
| 1 | More takes of `hit.big`, `hit.small`, `stone.catch`, `stone.drop` | Under 0.8 s | 3 each; these repeat most |
| 2 | `gate.reject`, `stone.clang` | 0.6 s | Stone on shut timber; stone on iron |
| 2 | `special.earthshaker`, `.fortress`, `.windstep`, `.rocket`, `.stampede`, `.seconddeath` | 1–2 s | One per team |
| 2 | `clock.warning`, `momentum.full` | 0.5 s, 1 s | Bell; swelling magic |
| 3 | `hazard.<name>.warn` and `.fire` for steam, barriers, wind, mist, bumpers, dustdevil | 1 s | 12 files |
| 3 | More takes of `crowd.cheer`, `crowd.ooh`, `crowd.roar` | 2–4 s | 2 each |

Wards and gates currently use layers of your existing stone and impact recordings. Horns, clock, most hazards and most signature moves have no sound of their own yet. Footsteps and menu music would need a small code change as well.

## 7. Testing

| Check | Result |
|---|---|
| Type check and production build | Pass |
| Unit tests | 79 of 79 |
| Browser play-throughs of the production build | 12 of 12, no console errors or warnings |
| Venues checked by eye in siege | All 6 |

The play-throughs use real key presses or a simulated gamepad: siege (two wards, gate, breach), sound, Classic, a full exhibition and rematch, settings, saves, gamepad, two players, championship, career, practice and failed downloads.

**Performance:** game logic and scene update together take about 0.1 ms of a 16.7 ms frame here. A frame draws about 100–130 batches and 44,000 triangles.

## 8. Known limits

- **Frame rate on a real graphics card is not measured.** This machine has none. Please check it on your own.
- **Only Chromium was tested.** Firefox and Safari were not.
- Gamepad was tested with a simulated pad. In some browsers a pad button does not unlock sound, so one click or key press may be needed.
- The other five teams still run on their old two poses until they have their own sheets.
- Turning into or out of E and W can skip part of a step, because those two play half a cycle.
- Fun was judged through measurements and screenshots, not by people playing. Pace, the 4-second fuse and the 9-second gate are the first things to feel out. They are single numbers in `src/sim/constants.ts`.
- No touch controls. No licence has been chosen for the project.

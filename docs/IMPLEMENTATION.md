# How the game is put together

## Layout

| Folder | Holds |
|---|---|
| `src/sim` | The match. Fixed 60 Hz, seeded, no DOM and no three.js, so every rule is unit-tested in Node |
| `src/render` | Three.js scene: venues, illustrated sprites, stone, effects, crowd, camera |
| `src/ui` | Menus and HUD in plain DOM and CSS |
| `src/modes` | Championship, career and lessons as pure, serialisable state |
| `src/input` `src/audio` `src/save` | Devices and bindings, mixer, versioned saves |
| `src/app.ts` | Screen routing, frame loop, life of a match |

People and computer players act through the same `Intent`, so nothing in the rules knows who is holding the pad.

## Decisions the brief left open

- **Sprites.** Each frame is cut from the approved atlases into its own mip-mapped texture. Sprites face the camera but keep upright depth, so athletes overlap correctly. Shadows are the real silhouette projected on the floor.
- **Telling teams apart.** Home stands on a blue ring, away on an orange broken diamond. Shape and colour both differ, and full outlines are optional.
- **Holding the stone (Classic).** Twelve seconds in one pair of hands and it wriggles free, with a warning at nine. Without this, one player could sit on a lead in two-player matches.
- **Keepers.** A keeper gets 0.9 s of safety after a catch in their own arc, and a stone tackled out of their hands on the line spills outwards. Before that, one goal in three against a hesitant player was a tackled keeper bundling it in.
- **Overtime.** Keepers tire after 45 s so sudden death ends.
- **Career.** Training is capped at six sessions an athlete and ratings at 10. Career squads are copies: exhibition teams never change. Losing still pays.
- **Championship.** Everyone meets once, top four to semi-finals, then a final. Other results are simulated from real squad strength.
- **Venue thumbnails** (`public/assets/venues`) are captures of the game itself, not new art.
- **Old prototype art** (GLB athletes, toy portraits, old title) stays in the repository for reference. The build removes it from `dist`, and a browser test fails if the game ever requests it.

## Siege rules

All numbers sit in `SIEGE` in `src/sim/constants.ts`. `src/sim/fortress.ts` owns wards, gate and timers; `src/sim/siegeai.ts` extends the Classic brain; `src/render/siegeview.ts` draws it.

- **Ward ring.** Carriers cannot walk within nine metres of the gate they attack. Without it, every attack is a run to the line, which is rugby.
- **Four-second fuse.** Then the stone bursts and flattens whoever is holding it.
- **Opening a gate** knocks back nearby defenders and spits the stone out to 8.5 to 12.5 metres, so the next move is a scramble instead of a tap-in or a clearance.
- **An open gate is hard to guard.** Saves are much less likely while it is up.
- **Overtime.** Next breach wins. After 60 seconds both gates jam open.
- **Team trims.** `SIEGE.charge` and `SIEGE.spread` tune signature moves and throwing steadiness per team. They apply to siege only, so Classic is untouched.

## Animation

`src/render/anim.ts` plays clips: any number of frames, a duration for each, looping or not, named events, and a phase that carries across turns. Movement clips advance by ground covered. Actions follow the rules' own timers. `src/data/animations.ts` lists the packs; anything missing falls back clip by clip to the key poses. Added squash and hop apply **only** to key poses, never to drawn cycles.

## Tools

```bash
npm run balance 3 pro
```

plays 90 computer matches and prints win rates. Add `classic` for the old rules.

```bash
npx vitest run --config vitest.balance.config.ts tests/balance/human.test.ts
```

plays a slow-reacting stand-in for a new player at each skill level.

```bash
npx vitest run --config vitest.balance.config.ts ladder
```

gives both sides the same athletes and different brains, to check skill levels.

`anim.html` (with `npm run dev`) plays any team's clips in all eight directions: speed, slow motion, frame stepping, and a switch for the original key poses.

`dev.html` with `scripts/shot.mjs` renders any venue and match-up at a chosen second, for art checks. None of these are part of the build.

## A player's team mates

When a person is on a side, the athlete they steer gets no job, because nobody can make them do it. The other four share out everything: one always goes for a loose stone, one always presses the carrier, the rest mark man to man in stable pairs, and one runs interference when the side has the stone. They mark closer and hit marks more often than the computer's team because they are a body short. The computer's own team, computer-only matches and practice are unchanged. The signature move stays the player's to spend.

`npx vitest run --config vitest.balance.config.ts mates` compares both sides, with a simple stand-in at the pad (`DIFF=legend` for another level, `STILL=1` for a player who only moves with the stone).

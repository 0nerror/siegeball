# How the game is put together

## Layout

| Folder | Holds |
|---|---|
| `src/sim` | The match. Fixed 60 Hz, seeded, no DOM and no three.js, so every rule is unit-tested in Node |
| `src/render` | Three.js scene: venues, illustrated sprites, stone, effects, crowd, camera |
| `src/ui` | Menus and HUD in plain DOM and CSS |
| `src/modes` | Championship, career and lessons as pure, serialisable state |
| `src/input` `src/audio` `src/save` | Devices and bindings, commentary and mixer, versioned saves |
| `src/app.ts` | Screen routing, frame loop, life of a match |

People and computer players act through the same `Intent`, so nothing in the rules knows who is holding the pad.

## Decisions the brief left open

- **Sprites.** Each frame is cut from the approved atlases into its own mip-mapped texture. Sprites face the camera but keep upright depth, so athletes overlap correctly. Shadows are the real silhouette projected on the floor.
- **Telling teams apart.** Home stands on a blue ring, away on an orange broken diamond. Shape and colour both differ, and full outlines are optional.
- **Holding the stone.** Twelve seconds in one pair of hands and it wriggles free, with a warning at nine. Without this, one player could sit on a lead in two-player matches.
- **Keepers.** A keeper gets 0.9 s of safety after a catch in their own arc, and a stone tackled out of their hands on the line spills outwards. Before that, one goal in three against a hesitant player was a tackled keeper bundling it in.
- **Overtime.** Keepers tire after 45 s so sudden death ends.
- **Career.** Training is capped at six sessions an athlete and ratings at 10. Career squads are copies: exhibition teams never change. Losing still pays.
- **Championship.** Everyone meets once, top four to semi-finals, then a final. Other results are simulated from real squad strength.
- **Venue thumbnails** (`public/assets/venues`) are captures of the game itself, not new art.
- **Old prototype art** (GLB athletes, toy portraits, old title) stays in the repository for reference. The build removes it from `dist`, and a browser test fails if the game ever requests it.

## Tools

```bash
npm run balance 3 pro
```

plays 90 computer matches and prints win rates.

```bash
npx vitest run --config vitest.balance.config.ts tests/balance/human.test.ts
```

plays a slow-reacting stand-in for a new player at each skill level.

`dev.html` with `scripts/shot.mjs` renders any venue and match-up at a chosen second, for art checks. Neither is part of the build.

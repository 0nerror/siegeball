# Siegeball — roster locomotion and first action packs

Chris confirmed that v2 siege gameplay is fun, the audio works and the Ironjaw pilot is visibly better. These additive art packs extend the pilot to the five other teams and introduce a first power-throw/tackle pass for every team. They do not change rules, gameplay code, the current Ironjaw run pack, or the deployed game.

## Run packs

Under `public/assets/illustrated/animation-roster/{team}/`:
- `run-front-rear.webp` — 8 S poses then 8 N poses, left-to-right 4-column grid.
- `run-side-diagonal.webp` — 4 candidate poses for each of E, SE, NE, W, SW, NW (row order); use atlas coordinates, not assumptions.
- `atlas.json` — same PackMeta structure as the Ironjaw pilot, eight clip keys, durations, ground anchor, actual exported alpha bounds, SHA-256 and per-clip quality notes.

| Team ID | Direction frames | Nominal cycle | Cell height | Original world height |
| --- | --- | --- | --- | --- |
| stonewall | S/N 8 each; six others 4 each | 680 ms | 320 px | 2.25 |
| silverwind | same | 560 ms | 320 px | 2.78 |
| scrapheap | same | 560 ms | 320 px | 1.90 |
| redhorn | same | 760 ms | 384 px | 3.30 |
| graveyard | same | 680 ms | 320 px | 2.75 |

200 exported run frame cells total (168 independently drawn source poses, 32 mirrored left-diagonal cells for the four broadly symmetric teams). The goblin left diagonals are drawn separately because of its anatomical-right spring bracer. Four-pose directional cycles are a deliberate first pass, not the eight-frame all-heading final target in V2-REPORT.md. Some show a repeated leading limb rather than a full alternating gait; those should be evaluated at the in-game view and replaced if the motion is objectionable. W on Redhorn changes torso angle between halves; evaluate the first half or fallback rather than accepting a visible pop. The new sheets retain the original detailed illustration style and distinct racial body proportions.

Cells may be wider than their height to protect extended limbs, capes and horns. In particular Redhorn's side cells are wider than 384 pixels. Do not hard-code square cells, a universal PPU, sheet layout or a fixed frame count. Use the exact per-team atlas PPU and per-frame cell/anchor. Anchors start at common ground lines (height minus 13 px); alignment was adjusted per source half-cycle, not individually to each boot, to retain flight. Source components were separated by alpha and laid out at consistent scale without interpolating or warping body parts. Modest size/ground variations remain possible in motion.

### Integration in current engine

The implementation at `src/data/animations.ts` and `src/render/atlas.ts` supports these files as separate packs. Keep the existing Ironjaw run config. Add each other team with a run pack:
```ts
{ folder: 'animation-roster/stonewall', action: 'run' }
```
Repeat for silverwind, scrapheap, redhorn and graveyard. Use stride calibration after observing planted feet, so distance-driven playback maintains believable cadence. Default durations implement the nominal cycle while stride calibration is pending. Some lateral four-pose cycles may be more convincing treated as a short repeated half-cycle; tune duration and part after visual review, not by arbitrary squash.

**Scrapheap continuity gate:** the authored NE frames 0–1, W frame 2 and SW frame 2 have the spring bracer on the wrong arm. These clips have `recommended:false` in the atlas and notes, but the current loader does not read that extra flag. Set the run pack's `skip` for NE, W, SW initially (or select a safe subset with `only` after motion testing). Preserve original cardinal fallbacks. Do not claim these three are fixed. The S/N repaired rear bracer is correct throughout.

## Drawn power throws and tackles (all six teams)

Under `public/assets/illustrated/animation-actions/{team}/`:
- `throw-tackle-e.webp` — sixteen independent frames, 4 × 4; rows 1–2 are throw poses, rows 3–4 tackle.
- `atlas.json` — three named clips: `windup:E` (4 frames, 210 ms nominal), `throw:E` (4 frames, 210 ms nominal), `tackle:E` (8 frames, 600 ms nominal).

96 new independently drawn action poses. The throw is designed as eight source poses split at the actual release: charge frames 0–3 and release/follow-through frames 4–7. The ball is intentionally not in the art. The `throw:E` first frame marks `release`; the tackle frame at index 4 marks `contact`. These markers are visual, not rules engine triggers; keep gameplay authority and audio events at actual simulation times. Use `charge` progress for windup and current `throw` timer for the follow-through, so the ball does not leave while the drawn arm is still winding up. Map tackle frames across windup/lunge/recovery and test actual collisions; adjust frame durations to match the simulation without delaying control input.

Register an action pack next to each team's run pack:
```ts
{ folder: 'animation-actions/stonewall', action: 'throw' }
```
The explicit action:direction keys are respected by loadPack; default action is only a fallback. Include Ironjaw's action pack next to its existing run pack. Broadly symmetric costumes may use the engine's automatic mirrored E fallback for W once reviewed. **Ironjaw and Scrapheap are asymmetric**: don't use the E action reversed to represent actual W armor. Prefer existing direction-aware fallbacks, or have Claude explicitly avoid mirroring authored E actions for those teams until dedicated west views exist. All other headings currently use tested old/fallback behavior; this is not a set of eight independently illustrated action headings.

## Quality and test requirements

- Use the current `anim.html` viewer and real matches; compare the existing and candidate art at normal and reduced rates.
- Validate hand/ball alignment, stride distance, facing consistency, stable head/hips, ground contact, no excessive limb repetition, foggy fringes or cell bleeding, and correct shoulder/brace orientation. Check a full match per team and both camera-side headings. Note any direction or frame that needs redrawing.
- Report accepted/rejected clips, suggested stride lengths and timing, playback and GPU memory/performance. Keep old poses as fallback on load failure or poor visual continuity; no forced switch.
- Do not change play balance or the existing live game's deployment until Chris approves.

### Still outstanding

Full separate eight-frame diagonal and side running cycles where needed, reworking the remaining Ironjaw run directions per V2-REPORT.md, independently drawn additional directions for throws/tackles (especially asymmetric teams), fall, knockout, getup, carrying, idle breathing, catch, stagger, dodge, pass, celebrations, racial abilities and sprint variants. This is a meaningful expansion, not a claim that all action/direction combinations are complete.

## Validation performed

All source figures were individually isolated using actual alpha-connected components; no adjacent opaque bodies were fused. Each exported clip has unique per-frame pixel hashes, clean internal alpha margins, accurate dimensions and SHA-256 checksums. Source boxes that strayed beyond the nominal generated grid were extracted by measured bounds so neighboring frames were not chopped. Reviewed static composites of the exported sheets. Actual motion/game integration and performance have not been tested in this workspace; Claude should run that QA in the project.

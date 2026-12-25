# Siegeball reaction and missing-action art pack

Asset-only handoff for [REACTIONS-BRIEF.md](REACTIONS-BRIEF.md). Branch: `assets/reactions`, created from main at `6186f71a21ee091cf264d489ce7f5d57a63b4ba7`. Each delivered sheet is a separate commit with its team's additive atlas data and this handoff. All six size guides, original idle poses and checked-in throw/tackle references are the costume/scale sources; no game code or pre-existing files changed.

These are separately drawn complete-character frames, not jointed parts or rotated idle art. WebP alpha, exact brief grid/cell dimensions, fixed anchor, measured cell-local alpha bounds, clip names and timing per brief. Each finished sheet is checked individually; static registration and authored preview are not a replacement for Claude's in-game motion testing.

## Stage 1 — hit, fall, knockout, get up


### Ironjaw — east hits (complete)
- `public/assets/illustrated/animation-reactions/ironjaw/hits-e.webp`: 2048 × 1792, 16 separately drawn right-facing poses, 512 × 448 cells, anchor (256,435). Rows: stagger (150 ms), fall (80 ms), knockout (220 ms loop), get up (150 ms). Atlas entries `stagger:E`, `fall:E`, `knockout:E`, `getup:E`.
- Checklist: exact grid, alpha and empty margins; every frame measured and grounded to anchor; gray and white background inspection; reference size/costume inspection; four rows rendered and inspected as timed playback; fall endpoint exactly matches knockout start; near armored shoulder, far bare shoulder; lying head left and boots right. The final rise returns to a standing silhouette.
- Uncertainty: hand lift during knockout changes the lowest point, so the grounded torso rises/settles slightly in that loop. Hand/boot sizes vary slightly with foreshortening between drawings; check in-game at actual sprite scale. No in-game test or code changes performed.

### Ironjaw — west hits (complete)
- `public/assets/illustrated/animation-reactions/ironjaw/hits-w.webp`: 2048 × 1792, 16 separately drawn left-facing poses, 512 × 448 cells, anchor (256,435). Rows: stagger (150 ms), fall (80 ms), knockout (220 ms loop), get up (150 ms). Atlas entries `stagger:W`, `fall:W`, `knockout:W`, `getup:W`.
- Checklist: exact grid, alpha and empty margins; every frame measured and grounded to anchor; gray and white background inspection; reference size/costume inspection; all four rows rendered and checked in timed playback; fall endpoint exactly matches knockout start; near bare shoulder and far armored shoulder, not a mirror of east; lying head right and boots left. Final rise returns to standing silhouette.
- Uncertainty: small torso repositioning during the knocked-out hand lift and slight variation in hand/boot sizes; verify at actual sprite scale. No in-game test or code changes performed.

### Stonewall — east hits (complete)
- `public/assets/illustrated/animation-reactions/stonewall/hits-e.webp`: 1792 × 1280, 16 frame slots with individually drawn poses, 448 × 320 cells, anchor (224,307). Rows: stagger (150 ms), fall (80 ms), knockout (220 ms loop), get up (150 ms). Atlas entries `stagger:E`, `fall:E`, `knockout:E`, `getup:E`.
- Checklist: exact grid and alpha bounds; final standing height 282 px, head/boots kept consistent across the poses; every frame grounded against (224,307), hips centered; right-facing character falls head-left and boots-right; crossed arms, rigid back and boots pointing upward for knockout; matched fall endpoint and KO start; inspected alpha on gray and white backgrounds and cleaned knockout edge halo; rendered all four rows and watched timed playback. No existing assets or game code changed.
- Uncertainty: knockout loop has deliberately very small movement; the elbow-propped rise shifts feet and shoulders slightly as the hips stay planted. Some subtle head/boot proportion variation may remain; review at actual gameplay scale. No in-game test performed.

### Silverwind — east hits (complete)
- `public/assets/illustrated/animation-reactions/silverwind/hits-e.webp`: 1792 × 1280, 16 frame slots, 448 × 320 cells, anchor (224,307). Rows: stagger (150 ms), fall (80 ms), knockout (220 ms loop), get up (150 ms). Atlas entries `stagger:E`, `fall:E`, `knockout:E`, `getup:E`.
- Checklist: guide, idle and existing action art viewed; 282 px standing target, proportional scale across poses; measured grounding and alpha bounds in every cell; facing right, falling head-left and boots-right; exact final fall frame shared with knockout start; hand to forehead, raised knee and small hand lift in knockout; matching silhouette and a subtle return to first loop frame. Inspected sheet on gray and white, all four rows rendered in timed playback and inspected. No existing game code or assets changed.
- Uncertainty: minor head/boot-size differences between independently drawn rows, and the first recovery frame props the torso on hands rather than elbows. Body positions change slightly as the hands take weight; check motion in-game.

### Stage 1 continuation
Next sheet: Scrapheap `hits-e.webp`, then Scrapheap `hits-w.webp`, Redhorn east, Graveyard east. Stages 2–6 not started.

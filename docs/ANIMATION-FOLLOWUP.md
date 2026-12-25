# Siegeball animation follow-up — priorities 1 and 2

Art review batch following `docs/ROSTER-ANIMATION-REPORT.md`. This is an asset-only branch based on the current main game. No gameplay, sound, renderer, animation-state logic, build workflow or live deployment has been modified.

## 1. Independently drawn west action sprites (32 new frames)

| Team | Atlas directory (under public/assets/illustrated/) | New sheet | Cell | Feet anchor | PPU |
|---|---|---|---|---|---|
| Ironjaw | animation-actions/ironjaw | throw-tackle-w.webp | 448 × 448 | [224,435] | 136 |
| Scrapheap | animation-actions/scrapheap | throw-tackle-w.webp | 384 × 320 | [192,307] | 148.42 |

Each sheet has 4 columns × 4 rows. The new keys are `windup:W` (row 1, 4 frames), `throw:W` (row 2, 4 frames), and `tackle:W` (rows 3–4, 8 frames). Timing and event markers are copied from the corresponding E clips (210 ms windup, 210 ms release, 600 ms tackle; release first frame and contact fifth tackle frame). W art is independently drawn, not mirrored. Near Ironjaw shoulder is bare; the spiked armor remains on the far side. For Scrapheap the right forearm's spring bracer is occluded behind the character in this side view; the visible left arm wears its ordinary purple cuff. The current east assets and all existing E metadata are untouched.

**Important integration:** The currently registered action packs have a single `hands` array for their windup frames, measured in world units ahead of and above the feet. The new W poses are not reflections of E. Extend the pack to allow direction-specific hand coordinates (e.g., `handsByDirection`), measure all four W hand positions against the new art and preserve the existing E values. Do not change gameplay shot/release or collision timing solely to accommodate a drawing. Keep `oneSided: true` and do not synthesize W by mirroring E. Check visual continuity when starting charges, releases, tackles and lateral turns. The atlas loader already understands action:direction keys.

## 2. Targeted running replacements (13 newly drawn frames)

The old `run-front-rear.webp` sheets are untouched and remain available for fallback. New lossless WebP sheets have 4 columns × 2 rows; each corrected direction points at its own texture. Frame positions are zero-based:

| Team | Clip | New file in existing animation-roster/team directory | Replaced indices |
|---|---|---|---|
| Graveyard | N | run-n-fix.webp | 0–7 (two independently drawn opposite-leg half cycles) |
| Graveyard | S | run-s-fix.webp | 1, 2 |
| Silverwind | N | run-n-fix.webp | 4 |
| Scrapheap | S | run-s-fix.webp | 2, 3 |

Unchanged frames in the corrected clips were extracted from the existing sprite atlas; the new direction sheets retain original timing, size, scale and feet anchors. Existing other-direction clip metadata is untouched. The `replacement` flag is informational and should not affect the loader. Candidate visual quality is still subject to in-motion review: in particular, check the different cape/armor silhouettes and stride lead phase on Graveyard, the Silverwind 3→4→5 transition, the Scrapheap foot motion and size in S 1→2→3→4, and the new W windup's slight pose and costume drawing variation on Ironjaw. If any replacement clip is worse in-game, restore that original clip metadata from main and keep its source image for future revision.

## Claude integration / verification checklist

1. Fetch and inspect this branch. Test on it before merging; do not overwrite newer unrelated game changes.
2. Confirm the 6 new action keys load and render, and that the four repaired running clips load their new filenames; test all remaining original clips for regression.
3. Calibrate per-direction W hand attachments, inspect ball attachment and releases in the animation viewer and in an actual match. Test charge hold, short and full throws, facing changes, tackles and recovery. Never mirror asymmetric action sprites.
4. Check running at slow and full speed. Watch actual alternating foot contacts, scale/pivot continuity and animation event synchronization; tune direction-specific stride if necessary.
5. Run existing build, type checks and any automated tests. Check the live-style local match with both mouse/keyboard and any supported gamepad controls, audio, performance and camera angles. Report results, including exact remaining frame defects, before merging or deploying.
6. Keep game mechanics and existing sound effects intact; no synthetic voice lines are requested.

## QA and remaining work

This batch supplies 45 new/replacement illustrations in six transparent WebP files with atlas entries. Asset QA checks dimensions, unique frames, alpha bounding boxes, cell safety margins, shared anchors, duration and events, and visually identical reused frames on black/white backgrounds with identical alpha. It is not a live gameplay or motion test. Art is AI-assisted and some details can vary between drawings; final motion review is necessary.

The next work, in Claude's order: eight-frame side and diagonal runs with two genuine alternating strides (not duplicated halves), camera-facing and away-facing throws/tackles, then falls/knockouts/staggers/get-up sequences. Those assets are NOT included in this batch.

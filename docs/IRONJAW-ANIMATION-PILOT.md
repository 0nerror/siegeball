# Ironjaw Raiders — run animation pilot

This is the first animation test package for Siegeball v2, not a finished roster replacement. It contains 64 independently illustrated running poses (eight camera-relative directions × eight frames), matching the established Ironjaw design. The source art was generated using the original team idle and action sheets as visual references; the front sequence combines two separately generated half cycles and the rear sequence has been corrected to keep the single pauldron on the correct shoulder. The files were extracted, uniformly resized, padded, and packed; no new body movement was simulated with whole-sprite transforms.

## Files

All assets are under `public/assets/illustrated/animation-pilot/ironjaw/`:
- `run-{s,se,e,ne,n,nw,w,sw}.webp`: eight 1792 × 896 alpha-transparent sheets (4 × 2 cells of 448 pixels).
- `atlas.json`: standalone experimental metadata; includes direction, ordered frames, exact cell rectangles, measured alpha>0.5 bounds, provisional shared anchors, duration and scale.
- `preview.html`: standalone local QA viewer; serve via HTTP, e.g. Vite's public directory and visit `/siegeball/assets/illustrated/animation-pilot/ironjaw/preview.html` if base is `/siegeball/`. Adjust path for the current dev server base.

The original illustrated atlas/characters and game code are unchanged.

## Integration and quality gate

1. Run the preview first. S and N are the strongest tests of an alternate leading leg. All clips are experimental. E/W have more variation than the original two-frame cycle, but ambiguous leg alternation and some changes in torso angle; diagonals tend to repeat lead limbs. Do not claim a perfect walk/run cycle or ship it as finished art merely because eight frames exist. Some poses show little weight transfer. Review in motion, select clips that genuinely improve the game and keep old frames as fallback.
2. Add a separate optional animation registry keyed by team/action/direction. Load these WebPs and use the exact atlas coordinates and frame order. Use phase accumulation at a nominal 85 ms per frame (680 ms per cycle); phase should follow velocity/distance and not reset on facing transitions. Preserve the original team world height (2.95); nominal pixelsPerUnit 136 is a starting estimate. Anchors are fixed provisional baselines, not measured foot-contact tracks; compare against ground shadows and adjust after playback. Do not normalize every frame to its lowest opaque pixel, which removes useful flight motion.
3. Verify no adjacent cell bleeding (alpha cutoff around 0.5 and appropriate texture filtering), stable root, no inconsistent shoulder plate, obvious alternating footfalls, and no size/facing flicker. Inspect at actual in-game zoom. If a clip fails, retain existing animation until improved poses arrive.
4. Test first on Ironjaw in a feature branch, without changing deployed build or other teams. After a successful pilot, commission the remaining teams and separate tackle, catch, throw, stagger, fall, recovery, idle and celebration sequences. This pack does not supply those sequences or complete the full animation overhaul.

Static checks: sheets normalized to exact cell grid; image dimensions, alpha-derived bounds and per-cell padding checked after export; SHA-256 included in atlas. The game itself has not been run against these assets yet.

Every exported direction has eight distinct frame pixel hashes, verified SHA-256, and no opaque source pixels within two pixels of their cell edges. The preview module passes a JavaScript syntax check; browser playback could not be tested in the asset workspace because the installed headless-browser executable is unavailable.

# Eight-frame run pilot and small repairs

Follow-up to the updated `ROSTER-ANIMATION-REPORT.md`. Asset-only review branch; do not deploy before checking motion. No gameplay, renderer, networking, sound, or existing deployment changes are included.

## Side/diagonal run pilot: Redhorn SE / SW

One eight-frame southeast cycle is supplied, plus a baked horizontal mirror for southwest. The five other initial direction-sheet attempts (including Redhorn E and NE and Graveyard's E/SE/NE) did not reliably alternate the planted or reaching leg; repeated same-leg drawings are not production replacements. The artist tried explicit limb descriptions and a color-coded pose guide before retaining this one candidate. The other existing four-frame clips remain untouched.

- Directory: `public/assets/illustrated/animation-roster/redhorn/`
- Sheet: `run-8-se-sw.webp` (1920×1536, 4×4 grid; cells 480×384, anchor [240,371], 103.03 PPU).
- `atlas.json`: SE and SW keys only updated. First eight cells are SE, second eight are mirrored SW; compatible with existing loader.
- 95 ms per frame, 760 ms per full cycle retained, step events on indices 0 and 4. Source art is independently drawn for all eight southeast frames; the southwest sequence is mirrored because the costume is bilateral. Intended sequence: opposite-foot contact at 0/4, pass 1/5, push and knee drive 2/6, airborne reaches 3/7. The second contact has the more extended reaching leg; inspect first contact/pass (0/1) because they are closer in pose than ideal. Inspect consistency of chest/shoulders, head size, depth of planted feet and any apparent changes in leg proportions at the two source-art seams. Animation image files and metadata pass structural checks; gait must still be viewed in motion.

The current Redhorn `only.W` restriction remains needed because W has not changed. Do not remove any direction restriction for an unrevised clip.

## Small fixes from report (six affected frame positions)

### Ironjaw windup:W 2–3 (two new drawings)

`public/assets/illustrated/animation-actions/ironjaw/windup-w-costume-fix.webp`, 1792×448 (4×1), 448×448 cells, 136 PPU, anchor [224,435].
- New drawings restore original red tank-top vest, visible fang emblem and both knee pads, with bare nearer shoulder and far pauldron. Frames 0–1 reused visibly pixel-identical.
- Only `windup:W` points to new file. Other throw/tackle data remain untouched.
- Re-measure W hand attachment for the two new fists and test interpolation through the full wind-up, particularly 2→3. Existing timing is unchanged.

### Silverwind N 4–5 (two new drawings)

`public/assets/illustrated/animation-roster/silverwind/run-n-fix-v2.webp`, 1280×640 (4×2), 320×320 cells, 101.44 PPU, anchor [160,307].
- Both drawings show the right-of-image boot planted with left heel raised; no early swap at index 5. Stronger green/tan colors than old pale 4. Inspect saturation and continuity beside 3 and 6; poses 4/5 are close together and should be reviewed in motion. Six other frames are reused visibly pixel-identical.
- Current runtime N order `[0,1,2,7,4,6,6,3]` repeats 6 because 5 was bad. Trial `[0,1,2,7,4,5,6,3]`, then confirm both contacts and flights in viewer and match.

### Graveyard N 3 and 7 (two corrections, not new drawings)

`public/assets/illustrated/animation-roster/graveyard/run-n-fit-baked.webp`, 1280×640 (4×2), 320×320 cells, 102.55 PPU, anchor [160,307].
- The current renderer already fits frame 3 by 1.06× with +12 pixel drop, and frame 7 by 1.15× with +28 pixel drop. Baked those exact transformations (with integer image resampling/rounding) into the original approved sprites rather than replace the skull/costume with less-consistent new art. Other six frames visually pixel-identical. Same clip duration and events.
- Remove only `fit.N[3]` and `fit.N[7]` on Graveyard for this sheet to avoid double-enlargement. Compare to current approved running appearance; if it looks worse, keep the previous sheet plus renderer fit.

## Review checklist

1. Test on the branch in current animation viewer and actual matches; inspect all step phases at normal and quarter speed. Redhorn SE/SW is a pilot, not a completed full-roster run pass. Confirm the opposite foot leads both contact phases and that the chest/large horns do not pop.
2. Update Ironjaw directional hand attachments; release and impact mechanics remain unchanged.
3. Trial the corrected Silverwind N order and remove Graveyard's now-baked N fit only for the two corrected sprites.
4. Confirm other directions and action clips have no regressions; run existing unit/browser/build tests. If the pilot fails, restore the prior SE/SW clip entries only. Do not delete working assets.
5. The rest of priority 1 (all other directions and teams), knockouts/falls/staggers/recovery, and front/rear throws/tackles are pending. The text-to-image model repeatedly draws the same lead leg in side-view sheets, even after detailed pose instructions. A layered or rigged original-character animation approach may be a better next step than repeatedly drawing the full stride. Discuss a one-character proof of concept.

Structural check: existing atlas keys not under repair remain unchanged. New textures and metadata checked against cell boundary, dimensions, opaque bounding box, anchor, timeline, and unique visual frame hashes; reused frames compare identically on black and white plus alpha. Actual animation motion and gameplay have NOT been tested by ChatGPT.

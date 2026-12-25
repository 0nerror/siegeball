# Redhorn E — jointed animation art pilot

Source art for the first parts-sheet experiment requested in [JOINTED-ANIMATION.md](JOINTED-ANIMATION.md). This is an asset-only handoff built against main at 1d4aa7d6383b7e54b6f1aaab976034fdcbd35853. No game code, existing sprite sheets, loaders, animation timings or live deployment have been changed.

## Files

- `public/assets/illustrated/animation-parts/redhorn/redhorn-e-parts.png`: 1280 × 864 RGBA atlas. Ten independent pieces and one small painted assembly guide. Exact rectangles and starter joints are in the manifest. No labels or background pixels in the atlas.
- `public/assets/illustrated/animation-parts/redhorn/parts.json`: local pixel coordinates, art scale, crop rectangles, joint anchors and layering hints. The guide is visual reference only; never use it as a run frame.
- `docs/images/redhorn-jointed-static-check.jpg`: one static proof-of-assembly using the extracted parts, not an animation frame or a gameplay screenshot.

![Static assembly check](images/redhorn-jointed-static-check.jpg)

The assembled pose demonstrates overlapping painted caps and a coherent costume; the rounded elbows and knees are still visible in this test and need tuning. Joint coordinates are **starter estimates**, not solved rig coordinates. Shoulder sockets, hips, ankle overlap and torso A/B transitions merit particular review. This is new painted art matched to the existing E frames, not a pixel-identical redraw. The guide was painted independently and is not an exact composite of the parts.

## Bake, do not add a new runtime renderer

1. Read the existing jointed animation evaluation and animation report. Reuse or extend the offline test baker. Extract the ten exact part rectangles from the atlas, keeping RGBA and the complete caps. Use the manifest's local joints as initial guesses, and tune them against the current E pose and desired gait.
2. Work at approximately 206 pixels per metre (2×). Redhorn's nominal standing height is 3.3 m, roughly 680 px. The torso pieces and limb lengths are normalized to that initial scale; confirm final body height and silhouette against the accepted original E frames. Assemble with the far limbs behind the trunk and the near limbs above as appropriate. Tuck the skirt's waistband beneath the belt. Keep the torso pauldron reading over the upper arm, not like an exposed mechanical ball joint (if needed, use a mask or split a pad overlay from the torso in the baker). Use one leg for both sides and shade the far leg to match the original.
3. Pose the eight-phase E run with actual alternating near/far feet: contact 0, passing 1, push 2, reach/air 3, other contact 4, passing 5, push 6, reach/air 7. Preserve the existing stride, consistent gaze and face, and allow subtle body bob and chest twist. Avoid foot skating, caps breaking silhouette, obvious circular joints, dangling gaps and unintentional armour overlaps. Pay close attention to the A/B transition: new paintings vary a little in outline by design, so register to common waist/shoulder coordinates before alternating.
4. Bake to the established sprite-sheet contract (confirm the current metadata against the accepted E sheet before writing). Target 480 × 384 cells, foot anchor [240,371], approximately 103.03 pixels/metre, 8 frames at 95 ms; foot contacts 0 and 4. Compose at 960 × 768 per frame, then downsample once, preserving transparency. Use the existing animation tooling's layout and metadata rather than introducing a second runtime format.
5. Keep the current live run as the fallback. Compare the existing and baked E runs at gameplay scale and at enlarged scale, both in a run-loop preview and real matches. Validate transparency, foot contacts, ground alignment, seams, arm swing, visual team identity and performance. Run unit/browser tests; record screenshots/contact sheets and findings in the roster animation report. Request Chris's visual approval before replacing the accepted run or expanding to the rest of the roster.

## Asset QA

- 10 independently cropped parts + 1 reference pose.
- RGBA atlas; zero nontransparent pixels outside specified rectangles.
- Minimum rectangle-to-rectangle separation is 32 pixels (requested minimum 20).
- No visible pale backdrop/halo in preview; parts have separately painted overlapping joint ends rather than limbs cut from flattened frames.
- Static composition built from the actual ten pieces; this is not a tested eight-frame rig. The bake, motion evaluation and silhouette comparison are Claude's next step.

Do not treat this pilot as completion of the remaining falls, knockouts, staggers, recoveries, or front/rear throws and tackles; those remain on the animation backlog. If this pilot succeeds, expand art to other directions/teams in the order proposed in the jointed animation evaluation.

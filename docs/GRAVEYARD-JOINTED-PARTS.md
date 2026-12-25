# Graveyard Royals E — jointed parts handoff

Art-only delivery for [GRAVEYARD-JOINTED-BRIEF.md](GRAVEYARD-JOINTED-BRIEF.md). Both the full-scale run reference and measured picture were inspected before painting. All art faces right; no run frames have been painted or baked. The only full-character image in the atlas is the half-scale static guide requested by the brief.

- `public/assets/illustrated/animation-parts/graveyard/graveyard-e-parts.png` — 1536 × 704, 8-bit RGBA, 16 isolated entries.
- `public/assets/illustrated/animation-parts/graveyard/parts.json` — the Redhorn-format crop rectangles, opaque bounds and local joint positions, at 205 px/m and 2.75 m nominal height.
- `docs/images/graveyard-jointed-static-check.jpg` — original E reference on the left and the actual atlas parts posed on the right. Both are at the original 205 px/m scale, with no resizing of the assembled character relative to the reference.

![Original left, assembled parts right, at the same scale](images/graveyard-jointed-static-check.jpg)

## Parts and sizing

Dimensions below are visible alpha bounds, including the intentional hidden joint extensions where relevant. Each crop additionally has clear padding. Limbs were repainted with thicker shafts and rounded overlapping ends, then normalized at atlas scale to the brief's dimensions. The three torso interiors are independently painted, registered onto a shared silhouette/back/neck/belt to prevent a changing body outline.

| Part | Painted bounds, px | Sizing check |
|---|---:|---|
| head | 104 × 175 | Skull about 104 × 119; full neck continues under collar |
| torso_a | 95 × 150 | Shared neck, back, belt, waist and outline |
| torso_c | 95 × 150 | Same; chest details intermediate |
| torso_b | 95 × 150 | Same; emblem and shoulder position turn forward |
| shoulder_pad | 116 × 92 | Complete separate shell |
| cape | 280 × 270 | Whole attachment edge, flows left |
| skirt | 178 × 127 | 112 visible plus 15 waistband overlap |
| near_upper_arm | 70 × 160 | Shoulder–elbow distance 110; middle shaft 32–36 wide; wider painted caps |
| near_forearm | 74 × 163 | Elbow–wrist 84, exposed bracer shaft about 38–44, fist about 55 × 52; complete elbow cap |
| far_upper_arm | 70 × 160 | Joint distance 110; middle shaft 32–36, inner/darker side |
| far_forearm | 74 × 163 | Elbow–wrist about 85, bracer 38–45, fist about 54 × 52 |
| thigh | 94 × 185 | Hip–knee 135, exposed shaft 41–47, large overlap caps |
| shin | 65 × 208 | Knee–ankle 158; near knee 61–62, narrow visible portion 34–40, wide rounded hidden ankle cap |
| knee_guard | 49 × 76 | Independent green/gold plate |
| boot | 143 × 86 | 61 visible plus 25 ankle cuff overlap |
| guide | 332 × 279 | Half-scale actual posed parts, referenceOnly, not an animation frame |

The padded torso rectangles are deliberately larger than their visible silhouettes: several attachment points (near shoulder, cape, far hip) are outside the painted torso but inside its rectangle. This preserves actual static assembly coordinates and avoids forcing pivots into the visible chest. All three torso joint sets share neck, waist, hips and cape; the near shoulder moves five pixels per variant.

## Static QA / brief checklist

- [x] Exactly 16 named entries; all specified joints present, no duplicates. Atlas crops were checked against the isolated source pieces: zero differing visible RGBA pixels. All 16 major silhouettes are separate.
- [x] Static scale and visible thickness checked against the reference. At alpha ≥128, reference height is **557 px**, assembled height **555 px** (2 px / 0.36% difference), without whole-pose rescaling. Upper-arm shaft 32–36 vs 35 requested; thigh 41–47 vs 45 requested. Bracer middle 38–44 vs 40. Visible lower shin narrows to 34–40 vs 38. The hidden rounded shin cap reaches 48 at its pivot; the boot cuff overlays it.
- [x] No transparent gaps at shoulder, elbow, hip, knee or ankle in the static pose. The union is a single connected solid silhouette. Direct alpha ≥128 overlap at both elbows exceeds 1,600 pixels, both hip-to-skirt overlaps exceed 5,300, both thigh/shin overlaps exceed 2,400 and both shin/boot overlaps exceed 1,800. The near shoulder pad overlaps the upper arm and torso, the far upper arm overlaps the torso, and the collar overlaps the neck.
- [x] Torso A/C/B checked laid over one another. The three alpha masks are byte-identical, common back, neck and belt are retained; only the chest interior and the near-shoulder pivot differ.
- [x] Bright-background inspection: no visible pale halo, no stray visible pixels outside the 16 rectangles. Minimum rectangle separation 32 px, minimum clear inside padding 12 px, zero nontransparent atlas pixels outside declared rectangles. Dark edge shading remains on some painted caps; see limitations.
- [x] Asset-only change set: four new files, no existing file edits, no game changes. Branch must remain unmerged.

Brightness was checked with mean RGB of pixels at alpha ≥230. The left figure measures 93.28/255 (both references together about 94.16); the actual static composite measures **94.09/255** after a uniform 3% RGB normalization of the parts. Far leg shading is 80% of the near leg in the static check.

## Things to watch in the baker

- Body proportions are checked on the requested one pose, not a running loop. The isolated limb caps are intentionally broad, especially the thigh ends and ankle cap. Some round bone ends retain dark shaded edging; even though the static overlaps are closed, cap seams or hard dark edges can appear as the joints bend. Place boot cuffs above shins and guards above the knees. Choose overlap and depth order rather than thinning the entire limb. No claim is made that every rotation is seam-free.
- Cape is exactly 280 × 270 as requested. It has a somewhat shorter reach in the static pose than the current wind-swept cape; the original also has a longer-raking silhouette. The statically posed foot tips span slightly wider than the reference (659 vs 633 px overall width). Height is essentially matched.
- All joint pivots are measured starting coordinates, used for the illustrated proof-of-assembly, not a motion-tested rig. The knee guards in the static pose are offset 17 px toward the outer side of each shin; the guard can be positioned in the baker independently. The near pad sits over the near arm, and the head neck tucks behind the collar. The guide is a direct half-scale composite, not separate hand-drawn pose art.
- The far forearm, skull engraving, garment trim and joint shapes are faithful new paintings, not pixel-identical portions of the old flattened art. The static fit is close but the broad caps and cape silhouette may need adjustment before approval.

Claude should bake and evaluate the eight-frame run using existing tooling; keep the accepted production sheet untouched pending Chris's approval. No runtime animation evaluation has been performed here.

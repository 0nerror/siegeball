# Roster jointed parts — E (right-facing)

Asset-only handoff for [ROSTER-JOINTED-BRIEF.md](ROSTER-JOINTED-BRIEF.md). All eight reference pictures and Ironjaw's left-facing idle were inspected before painting. No new run frame or game code is included. Each static check uses the actual separately painted, registered parts at the reference scale, no whole-character resizing. The small guide in each atlas is that same actual assembly at 50%.

Common checks: alpha ≥128 for silhouettes, intersections and heights; alpha ≥230 for mean RGB brightness and standard deviation of per-pixel mean RGB. Compare to the brief's target numbers. Clear gutters are measured between crop rectangles (and each rectangle has its own transparent inset). Torso variants are registered to one actual alpha silhouette, retaining a common neck, back and belt, with painted chest variations. All joints are initial measured coordinates used for the static assembly; animation through all joint angles is Claude's next step. Where the static view or actual paint differs from the brief, it is noted explicitly.

## 1. Stonewall — delivered

![Existing reference on left, actual assembled parts on right, same scale](images/stonewall-jointed-static-check.jpg)

- Atlas: `public/assets/illustrated/animation-parts/stonewall/stonewall-e-parts.png`. Manifest alongside it.
- 15 entries, 2016 × 704 RGBA, 250.66 px/m, 2.25 m nominal height. Faces right.
- Three 190 × 215 torsos, 340 × 235 head with complete 175-ish left-streaming ponytail and full neck, 174 ×115 pad, 235 ×125 skirt (15 px waistband overlap). Both bare upper arms have the matching zigzag tattoo. 120 ×170 upper arms, 84 ×210 wrapped forearms with fist, 110 ×145 thigh, 88 ×142 shin, 75 ×84 guard, 170 ×87 boot (25 px hidden cuff). These are full painted bounds, including joint caps. Shoulder–elbow, elbow–wrist, hip–knee, knee–ankle pivots are placed about 120, 110, 95 and 92 px apart; anatomy tapers within its bounds.
- Reference height 560 px; actual composite 564 px (+4 px, no global rescaling). The chest width is 190 px. Static mean 85.62 and SD 48.68 vs target 86/49, after common RGB tonal normalization.
- Checked exactly 15 names; 15 major connected isolated silhouettes; 32 px minimum crop gap; 12 px minimum inset; no stray nontransparent pixels outside the rectangles; all crop pixels verified; torso alpha masks are byte-identical. On white no visible pale edges.
- Single connected static composite, both elbows, hips, knees, ankles and shoulders overlap. Both tattoos are shared-side appropriate and armor is separate. No existing repo files changed.
- Caveats: the far arm extends somewhat lower and is bulkier than the foreshortened reference arm; the leather wrap bands and rounded muscles are newly painted rather than pixel-identical. Some cuff/cap shading remains darker than ideal. Thickest dimensions match the brief, but shafts taper within their visible widths (not constant 120/110/88 at every slice). The arm/elbow layer order used in the check is forearm behind upper arm to conceal the cap. The torso chest turns are subtle; through-frame seam and foot checks are still needed.

## 2. Scrapheap — delivered

![Original right-facing pose, assembled E pose, mirrored left-run pose with alternate gear](images/scrapheap-jointed-static-check.jpg)

- Atlas: `public/assets/illustrated/animation-parts/scrapheap/scrapheap-e-parts.png`. Manifest alongside it.
- 16 entries, 2016 × 704 RGBA, 296.84 px/m, 1.9 m nominal height. All isolated art faces right.
- 308 ×255 head includes full neck below the 308 ×218 head/hair region, 105 ×175 registered torsos with pouch belt, 200 ×125 shorts (15 px waistband), no shoulder pad. 55 ×150 upper arms; 107 ×190 spring forearms and 93 ×185 plain forearms including caps/fists and the sideways offset of the fist; 60 ×150 thigh; 70 ×172 sock/shin; 57 ×74 guard; 152 ×92 boot including hidden cuff. Nominal joint spans are 100/100/100/122 px. All four forearms are separate paintings, not just flipped copies.
- Left-run alternate gear: `left_near_forearm` is plain wristband outer view; `left_far_forearm` is spring inner view, knee guard far only. Normal E: spring near / plain far, knee guard near only. No knee pad or spring painted on shared limbs or vest. Third static figure is the left-run parts assembled, then mirrored.
- Reference height 550 px; both assembled poses 550 px, no global scaling. Mean 81.36 and SD 44.38 vs target 82/45 (alternate 81.13, 43.90); common tonal calibration. Chest is the full 105 px painted width.
- Checked exactly 16 names, 16 major silhouettes, 32 px min gutters, 12 px min padding, zero outside pixels, verified crop equality and identical torso alpha masks. White preview has no visible pale halo. Both assembled poses are single connected solid silhouettes; each required shoulder, elbow, hip, knee, ankle overlap is positive in both poses. No existing repo files changed; this commit adds three files and extends only this new branch handoff page.
- Caveats: smooth muscle tapers (some middle upper-arm slices are 34–42 px rather than a constant 50); the widest part is 55 px. The spring housing is in the specified 107 px bounding width but its inner shaft varies, and its fist/cap geometry is not pixel-identical to the reference. The long, backward-hanging bare neck is hidden by torso collar in the check. The feet have a somewhat wider reach, and the far leg is less foreshortened. Some dark joint edging remains; evaluate dynamic overlap. The asymmetric equipment selection is verified in the static check, not yet in gameplay.


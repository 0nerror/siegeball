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

### Scrapheap — east hits (complete)
- `public/assets/illustrated/animation-reactions/scrapheap/hits-e.webp`: 1792 × 1280, 16 frame slots, 448 × 320 cells, anchor (224,307). Rows: stagger (150 ms), fall (80 ms), knockout (220 ms loop), get up (150 ms). Atlas entries `stagger:E`, `fall:E`, `knockout:E`, `getup:E`.
- Checklist: guide, original idle and east action sheet inspected; standing height normalized to 282 px, head and boots matched visually; grounded alpha bounds measured for all cells, hips registered; east-facing, falls head-left with boot soles right; large bronze spring on near/right arm and metal pad on near/right knee, far arm and knee simpler. Regenerated the knockout row to flatten pose and eliminate edge halo; fall end exactly shares first knockout drawing, knockout shows four-direction sprawl, grin and small boot/hand twitches. Light/dark transparency previews inspected and all four rows played and inspected at brief timings. No existing files changed relative to main.
- Uncertainty: middle recovery poses independently drawn and scaled to match the head/boots, some foreshortening remains; first get-up pose braces with near forearm/hand, and the goblin’s goggles stay on his forehead but their crooked angle is quite subtle. Review transitions in real matches.

### Scrapheap — west hits (complete)
- `public/assets/illustrated/animation-reactions/scrapheap/hits-w.webp`: 1792 × 1280, 16 frame slots, 448 × 320 cells, anchor (224,307). Rows: stagger (150 ms), fall (80 ms), knockout (220 ms loop), get up (150 ms). Atlas entries `stagger:W`, `fall:W`, `knockout:W`, `getup:W`. East clips retained unchanged.
- Checklist: guide, idle, existing west action and east reaction art inspected; 282 px standing target, same costume with copper spring and round knee pad on far/right limbs and plain near/left limbs; corrected the stagger strip's misplaced gear in an independent redraw. West-facing falling head-right/boots-left, fall end equals knockout start, subtle foot twitch and giddy sprawl, centered hips and measured ground-line/alpha bounds; sheet checked on gray/white and timed animation reviewed. No pre-existing files changed relative to main.
- Uncertainty: some slight variation in head/boot proportions and visual angle between four individually drawn rows; the recovery sits up and props on forearm/hand rather than strictly both elbows. Crooked goggles remain subtle. Verify motion and gear visibility at actual gameplay scale.

### Redhorn — east hits (complete)
- `public/assets/illustrated/animation-reactions/redhorn/hits-e.webp`: 1792 × 1536, 16 frame slots, 448 × 384 cells, anchor (224,371). Rows: stagger (150 ms), fall (80 ms), knockout (220 ms loop), get up (150 ms). Atlas entries `stagger:E`, `fall:E`, `knockout:E`, `getup:E`.
- Checklist: guide, idle and original action sheet viewed; normal standing poses 340 px, body parts matched by proportional scaling; all frames grounded and alpha bounds measured, hips registered, east-facing head-left/back-down fall; matched fall endpoint to knockout start, tongue-out heavy heap with subtle hoof flick; both feet depicted as exposed cloven hooves under armor cuffs; inspected gray/white transparency and watched each row in timed preview. No existing files changed.
- Uncertainty: hoof split is less obvious when viewing soles edge-on or where legs obscure one another; check readability at game size. Knockout movement is intentionally subtle and body shifts a little as he props himself up. Mild head/armor-angle differences between strips. No in-game test performed.

### Graveyard — east hits (complete)
- `public/assets/illustrated/animation-reactions/graveyard/hits-e.webp`: 1792 × 1280, 16 frame slots, 448 × 320 cells, anchor (224,307). Rows: stagger (150 ms), fall (80 ms), knockout (220 ms loop), get up (150 ms). Atlas entries `stagger:E`, `fall:E`, `knockout:E`, `getup:E`.
- Checklist: guide, idle and existing east action reference viewed; standing target 282 px; skeleton costume and skull scale visually matched across rows; exact measured floor/anchor, alpha bounds and clear margins, east-facing falling head-left, back down, feet right. Final fall and initial knockout are identical; hands folded over chest and tiny finger/chest/foot twitches, loop joins; gray/white previews inspected and all four rows sampled in timed playback. No existing files changed.
- Uncertainty: cape position and ground contact shift as body gets up; slight differences in skull/boot scale across independently drawn strips. Get-up starts supported on a hand/forearm. Check visual transitions in live matches.
 
**Stage 1 complete:** all eight hit/fall/knockout/get-up sheets, including both asymmetric west sheets, pushed in roster order.

## Stage 2 — winning and losing

### Ironjaw — win (complete)
- `public/assets/illustrated/animation-reactions/ironjaw/win-s.webp`: 1792 × 2048, 16 front-facing drawn frames, 448 × 512 cells, anchor (224,499). `celebrate:S` eight looping frames at 110 ms; `victory:S` eight looping frames at 130 ms.
- Checklist: original idle, scale guide and action reference viewed; normal upright 401 px, corresponding head and boot proportions, hips centered and every frame grounded; one spiked shoulder on own right (viewer left) with strap, opposite shoulder bare. Alternating chest pounds and roar, double-biceps flex with forward bite and return to flex. Both loops inspected in timed playback and light/dark transparency previews, clean margins, exact grid/atlas and measured bounds; no existing files changed.
- Uncertainty: bite is a small forward jaw/torso snap, not a large leap; loops have grounded bounces rather than literal hops. Minor dimensional/pose variation between individually drawn frames; check gameplay.

### Ironjaw — loss (complete)
- `public/assets/illustrated/animation-reactions/ironjaw/lose-s.webp`: 1792 × 1024, eight front-facing drawn frames, 448 × 512 cells, anchor (224,499). `sulk:S` four looping frames at 260 ms; `defeat:S` four looping frames at 320 ms.
- Checklist: idle, scale guide and previous front victory art referenced; normal standing 401 px, one correctly oriented spiked shoulder, all eight complete silhouettes, same scale; arms crossed, protruding lip, glances and head tilt; one knee down, fist lifted, driven down, and raised again. Hips centered, feet/knee planted, visual loop checked at match speed; dark and white backgrounds checked, exact WebP alpha grid, atlas and bounds verified. No original files changed.
- Uncertainty: the bottom of the striking fist is very close to the ground line and the other hand and planted foot shift slightly; gameplay check recommended.

### Stonewall — win (complete)
- `public/assets/illustrated/animation-reactions/stonewall/win-s.webp`: 1536 × 1664, 16 front-facing drawn frames, 384 × 416 cells, anchor (192,403). `celebrate:S` eight looping frames at 110 ms; `victory:S` eight looping frames at 130 ms.
- Checklist: original idle, size guide and throwing art inspected; standing reference 282 px; same boots, braids, gold shoulder and knee plates, navy jersey and mountain mark; subtle stiff nod and alternating small boot stomps; hands on hips with repeated beard-tossing laugh and return. Atlas, measured bounds, transparent margins and dark/light previews checked; both loops sampled in timed playback. New assets only.
- Uncertainty: feet and beard shift a small amount between drawings, and laugh is in place not a hop; verify visually in match.

### Stonewall — loss (complete)
- `public/assets/illustrated/animation-reactions/stonewall/lose-s.webp`: 1536 × 832, eight front-facing drawn frames, 384 × 416 cells, anchor (192,403). `sulk:S` four looping frames at 260 ms; `defeat:S` four looping frames at 320 ms.
- Checklist: original idle, scale guide, and win artwork referenced; same costume, mountain mark, beard and anatomical scale, 282 px standing; head shakes left/right, then sits low with chin in both fists and sighs. Rejected opaque first draft and used actual alpha correction; all eight isolated silhouettes, ground line and hips aligned; exact WebP dimensions, atlas, bounds, dark/light preview and both timed loops checked. New assets only.
- Uncertainty: defeat is a low seated squat with the legs splayed (rather than a fully reclined seat), and movement is small, concentrating on his face and shoulders. Check in-game readability.

### Silverwind — win (complete)
- `public/assets/illustrated/animation-reactions/silverwind/win-s.webp`: 1536 × 1664, 16 drawn frames in a front-facing clip, 384 × 416 cells, anchor (192,403). `celebrate:S` eight looping frames at 110 ms; `victory:S` eight looping frames at 130 ms.
- Checklist: idle, guide and throw/tackle artwork referenced; standing 282 px; matching blonde hair, feather shoulder/hip armor, forest-green clothing, knee plates and gold-laced boots. Celebration turns through the profiles and rear briefly as an intentional full twirl, ends on front-facing hair flick. Victory has a deep bow and two blown kisses. Repositioned asymmetric silhouettes to center hips, checked exact grid, WebP alpha, dark/light previews, bounds, and both timed loops. New assets only.
- Uncertainty: twirl is grounded pivoting at the same anchor rather than a hop; no distinct rear three-quarter pose between profile and rear. The bow and kisses use a little natural foot placement variation; verify smoothness at game speed.

### Silverwind — loss (complete)
- `public/assets/illustrated/animation-reactions/silverwind/lose-s.webp`: 1536 × 832, eight front-facing drawn frames, 384 × 416 cells, anchor (192,403). `sulk:S` four looping frames at 260 ms; `defeat:S` four looping frames at 320 ms.
- Checklist: idle, size guide, and front-facing win art inspected; height 282 px for normal standing, original head, hair, feather armor, costume and boots preserved. Looking away with hand to brow and haughty head tilt; kneeling on both armored knees, hand to chest, slump and rise. Hips aligned, knees/feet grounded, transparent margins and light/dark backgrounds checked, exact atlas and alpha WebP bounds, timed playback sampled. New assets only.
- Uncertainty: first two sulk frames are fairly similar; the third head tilt gives the most noticeable gesture, and kneeling loop is more dramatic. Check readability at gameplay scale.

### Scrapheap — win (complete)
- `public/assets/illustrated/animation-reactions/scrapheap/win-s.webp`: 1536 × 1664, 16 front-facing individually drawn frames, 384 × 416 cells, anchor (192,403). `celebrate:S` eight looping frames at 110 ms; `victory:S` eight looping frames at 130 ms.
- Checklist: idle, guide, and existing actions inspected; 282 px upright reference, correct purple/gold jersey and goggles, single coil bracer on own right (viewer left) and matching knee pad on the same side, other knee bare. Two frantic hops with arms opening and knees tucked; elbows and knees alternate in cackling jig. Ground placement for stationary frames; intentional hop heights 10–36 px for win-only rule, hips centered by silhouette offsets, exact atlas and transparent WebP dimensions/bounds checked. Both dark/light backgrounds and timed loops inspected. New assets only.
- Uncertainty: the jump crouch makes his head dip in the tucked-knee pose, and his stance shifts slightly between paintings; the airborne offset is an art-side choice permitted by the brief. Check if the game adds separate vertical movement in this clip.

### Scrapheap — loss (complete)
- `public/assets/illustrated/animation-reactions/scrapheap/lose-s.webp`: 1536 × 832, eight front-facing individually drawn frames, 384 × 416 cells, anchor (192,403). `sulk:S` four looping frames at 260 ms; `defeat:S` four looping frames at 320 ms.
- Checklist: original idle, scale guide and win art inspected; 282 px standing size; purple and gold costume, hair, goggles, own-right spring bracer and own-right single knee pad preserved. Ears droop, shoulders shrug, points accusingly, returns; goblin grabs his own flexible ear tips and pulls them down over eyes, then partially opens them. Hips centered, soles grounded, no added effects, clean alpha verified, exact grid and atlas bounds, dark/light previews and timed playback checked. New assets only.
- Uncertainty: the ears are comically flexible and fold inward farther than usual; slight adjustment in the head and grin across the loop. Verify effect at 100–150 px gameplay scale.

### Redhorn — win (complete)
- `public/assets/illustrated/animation-reactions/redhorn/win-s.webp`: 1792 × 1920, 16 drawn front-facing frames, 448 × 480 cells, anchor (224,467). `celebrate:S` eight looping frames at 110 ms; `victory:S` eight looping frames at 130 ms.
- Checklist: original idle, scale guide and action artwork viewed; normal upright 340 px; original russet fur, horns, nose ring, red cream skull jersey, shoulder plates, split cloven hooves (no boots). Alternating hoof lifts, head/horn tosses, proud bellow with both fists high. All silhouettes complete and grounded on at least one hoof, hips centered; exact alpha WebP grid and atlas measured, dark/light previews inspected, timed loops sampled. New assets only.
- Uncertainty: head and horn perspective varies as he turns and rears; the loop is a grounded stomp and pump, no full airborne hop. Check game integration for motion readability.

### Redhorn — loss (complete)
- `public/assets/illustrated/animation-reactions/redhorn/lose-s.webp`: 1792 × 960, eight front-facing drawn frames, 448 × 480 cells, anchor (224,467). `sulk:S` four looping frames at 260 ms; `defeat:S` four looping frames at 320 ms.
- Checklist: idle, scale guide and celebration artwork viewed; standing 340 px, same russet fur, horn shape, nose ring, red breastplate, cream emblem and straps, two clearly exposed split hooves throughout. Sulk is an angry head dip/snort and regain; defeat is a truly seated, hands-on-thighs sad-cow pose, head tilting and slumping. Hips center, soles on ground line, exact alpha WebP grid and atlas measured, dark/light previews inspected and timed loops sampled. New assets only.
- Uncertainty: no drawn snort cloud (per no effects rule); the snort reads mainly through the lowered muzzle. Head/horn angle changes with the downward nod rather than bending the horns. Check in-game expression readability.

### Graveyard — win (complete)
- `public/assets/illustrated/animation-reactions/graveyard/win-s.webp`: 1536 × 1664, 16 front-facing drawn frames, 384 × 416 cells, anchor (192,403). `celebrate:S` eight looping frames at 110 ms; `victory:S` eight looping frames at 130 ms.
- Checklist: original idle, scale guide and action sprites viewed; 282 px standing reference, ivory skull and turquoise eyes, gold sunburst purple tunic, teal-gold armor, tattered cape and original skeletal proportions. Rattling dance with alternating knees and loose elbows; rejected repeated knee lift and drew replacement opposite-knee pose separately. Victory lifts only its own skull in one hand like a hat, then lowers it onto bare neck; one skull in every frame. Ground line and anchor checked, exact transparent WebP grid and atlas bounds, dark/light previews reviewed and both timed loops sampled. New assets only.
- Uncertainty: individually painted replacement knee pose has slightly different skull ornament/size and a more pronounced cloak sweep; check its transition and skull handling at game scale.

### Graveyard — loss (complete)
- `public/assets/illustrated/animation-reactions/graveyard/lose-s.webp`: 1536 × 832, eight front-facing drawn frames, 384 × 416 cells, anchor (192,403). `sulk:S` four looping frames at 260 ms; `defeat:S` four looping frames at 320 ms.
- Checklist: original idle, size guide and victory drawings used; standing 282 px, matching skull, cyan eyes, purple gold sunburst tunic, teal/gold armor and bone proportions. Sulk has an exaggerated dropped mandible, reaching hand and jaw pushed closed; defeat is a compact disassembled pile of bones, two boots, cape and armor with the single skull on top, sighing. Hips/pile center fixed, all lowest points grounded, clean alpha margins, exact grid, measured atlas bounds, dark and light previews and timed playback inspected. New assets only.
- Uncertainty: the bone heap motion is deliberately tiny (mainly the skull's tilt and mandible); the open jaw in sulk is exaggerated beyond realistic anatomy for comic effect. Verify in game at sprite scale.

**Stage 2 complete.** All 12 win/loss sheets committed and checked; 144 additional drawn frame slots. Stages 1–2 total: 20 sheets, 272 frame slots.

## Stage 3 — alternate knockdown and shock

### Ironjaw — east (complete)
- `public/assets/illustrated/animation-reactions/ironjaw/knockdown-e.webp`: 2048 × 1792, 16 individually painted frames, 512 × 448 cells, anchor (256,435). `fall2:E` four frames at 80 ms nonloop; `knockout2:E` four frames at 220 ms loop; `getup2:E` four frames at 150 ms nonloop; `shock:E` four frames at 80 ms loop.
- Checklist: original idle, scale guide, east action reference and original hits used; upright recovery frame 401 px, same boots/head, one correctly sided spiked shoulder. Turn from facing right to flying belly-down, chin-first landing head left and boots right, face-down hand flops/waves, push chest a little up, hands and knees, one knee facing right, return to right-facing stance; hair and fingers bristle, teeth clench in standing shock. Last fall/prone/recovery bounds matched, lowest points grounded, individual hip offsets checked; alpha corrected from initial opaque draft, exact measured grid and atlas, dark/light previews and all four timed animations inspected. New assets only.
- Uncertainty: the first recovery pose raises chest only a little and the hand remains near the floor; standing shock has slight lean/hair-height variations and looks more like shaking than a rigid freeze. The initial fall twists most clearly on the second frame. Verify in live gameplay.

### Ironjaw — west (complete)
- `public/assets/illustrated/animation-reactions/ironjaw/knockdown-w.webp`: 2048 × 1792; 16 separately painted frames, 512 × 448 cells, anchor (256,435). `fall2:W` 4 frames at 80 ms nonloop; `knockout2:W` 4 at 220 ms loop; `getup2:W` 4 at 150 ms nonloop; `shock:W` 4 at 80 ms loop.
- Checklist: original west idle/action and guide viewed; standing recovery 401 px; own left near shoulder bare, only own right far spiked pad, not a mirrored sheet. Corrected initial recoil drawing so he faces left and leans right, turns head right and lands face-down with head right and boots left. Prone wave, chest push, hands and knees, one knee turning left, return to left-facing idle. Replaced shock row with clenched teeth, open fingers and short upright hair. Matched fall/knockout/recovery placement, aligned ground and hips, verified exact alpha WebP grid and atlas/bounds, checked light/dark previews and all timed rows. New assets only.
- Uncertainty: replacement initial recoil has slightly longer flowing hair and longer-looking silhouette, and shock poses are somewhat more frontal than west idle; exaggerated short spiky topknot and widened eyes are intentional. First recovery chest rise is small. Please verify proportions/flow at gameplay scale.

### Stonewall — east (complete)
- `public/assets/illustrated/animation-reactions/stonewall/knockdown-e.webp`: 1792 × 1280; 16 individually painted frames, 448 × 320 cells, anchor (224,307). `fall2:E` four frames at 80 ms nonloop; `knockout2:E` four at 220 ms loop; `getup2:E` four at 150 ms nonloop; `shock:E` four at 80 ms loop.
- Checklist: original idle/action and guide viewed; standing recovery exactly 282 px. Navy mountain emblem tunic, paired gold pauldrons, red braided beard, tattooed arms and wrapped hands, brown boots. Right-facing recoil twists left, belly-down flight, chin-first landing and flat on face, head left boots right; near hand waves and flops with the torso stable; chest pushed up, hands and knees, one knee turning right, ready stance. Shock fingers spread, clenched teeth and bristling ponytail. Checked every ground line and normalized scale, fall-to-prone-to-recovery placement, exact WebP alpha grid and atlas coordinates, dark/light previews and actual timing playback for four clips. New assets only.
- Uncertainty: frame 0 is more of a backward recoil than a full spin; shock poses lean slightly and raised hair gives 289–299 px height (same physical figure scale as 282 px ready pose). Please check how readable these are in game.

### Silverwind — east (complete)
- `public/assets/illustrated/animation-reactions/silverwind/knockdown-e.webp`: 1792 × 1280, 16 individually painted frames, 448 × 320 cells, anchor (224,307). `fall2:E` four at 80 ms nonloop; `knockout2:E` four at 220 ms loop; `getup2:E` four at 150 ms nonloop; `shock:E` four at 80 ms loop.
- Checklist: original scale guide, side idle/action viewed, standing recovery 282 px. Matched blonde short swept hair, pointed ears, green leather, ivory feather armor and silver knee guards, green laced boots. Right-facing recoil to left, airborne belly down and chin-first landing, head left boots right. Prone torso and legs remain in place while one arm waves; chest lift, hands and knees, one knee turning right and ready stance. Shock shows clenched teeth, wide eyes and spreading hands, upright with hair slightly raised. Same figure scale, grounded all frames, matched cross-row placements, exact alpha WebP grid/atlas bounds, dark/light previews and timed rows inspected. New assets only.
- Uncertainty: the initial recoil reads more strongly as the start of the turn than a full spin; shock hair is subtler than Ironjaw's, and standing shock is slightly taller than idle due to stance/hair. Prone face is turned partly toward the camera to emphasize expression. Check actual in-game transitions.


### Scrapheap — east (complete)
- `public/assets/illustrated/animation-reactions/scrapheap/knockdown-e.webp`: 1792 × 1280, 16 individually painted frames, 448 × 320 cells, anchor (224,307). `fall2:E` 4 at 80 ms nonloop; `knockout2:E` 4 at 220 ms loop; `getup2:E` 4 at 150 ms nonloop; `shock:E` 4 at 80 ms loop.
- Checklist: guide, side idle and action references viewed; 282 px standing recovery, single coil on own right forearm, single bronze disk on own right knee. Revision passes corrected leftward belly-down flight and removed visible metallic knee disks from left-facing prone poses (far right knee occluded, visible left knee green); only the far right spring bracer remains visible. Head left boots right, chin-first landing, flat on face, hand slowly lifts and flops; chest push, hands and knees, kneel facing right and ready stance. Right-facing shock with clenched teeth, open fingers, hair and ears raised. Same figure scale, all grounded, checked fall/prone/recovery alignment, exact alpha WebP grid and atlas bounds, timed playback and light/dark previews. New sheet; existing clips unchanged.
- Uncertainty: the green near knee still has a round outline in a few prone poses, but no bronze disk; prone movement is deliberately small, and chest push is relatively high. Shock poses lean a little. Check these in actual gameplay.


### Scrapheap — west (complete)
- New `knockdown-w.webp`, 1792 × 1280, 4 × 4, 448 × 320 cells, anchor (224,307). Independently drawn west-facing recoil/fall, face-down surrender wave, rise, and rigid shock. Near left cuff/bare knee and far right plated bracer/kneepad observed where visible. Four frames per clip; timings as brief.
- Checklist: verified 16 occupied cells, exact dimensions and anchors, alpha and padding, relative size, direction/gear, silhouette and sequence on light/dark backgrounds and timed clip playback; atlas adds four W clips without changing existing entries.
- Uncertainty: shock is very close to full profile, with much of the far arm/leg naturally occluded; the hair and extended knees add slight height. The transition between kneeling and ready turns fairly quickly. No in-game integration/test performed.


### Redhorn — east (complete)
- New `knockdown-e.webp`, 1792 × 1536, 4 × 4, 448 × 384 cells, anchor (224,371). Sixteen separately drawn frames: backward hit, airborne belly-down turn, chin-first landing, flat face-down knockout and weak wave, push from floor to hands-and-knees, kneel/turn, ready stance, and rigid shock. Revised airborne and first two rise poses for the correct body orientation.
- Checklist: all cells occupied and padded, exact dimension/ground anchor, transparent WebP decoded and reviewed on dark/light backgrounds, standing ready height 340px; two split cloven hooves visible where not occluded, no boots; directions checked and each row reviewed in timed playback. Four E atlas clips added, existing clips unchanged.
- Uncertainty: prone body extends somewhat further in impact than in resting knockout (roughly 10% width difference), and the horn/mane silhouette grows slightly in the rigid shock poses (345–365px). Turning toward the viewer between hands-and-knees and the kneel is quick. Test these transitions in-match.


### Graveyard — east (complete)
- New `knockdown-e.webp`, 1792 × 1280, 4 × 4, 448 × 320 cells, anchor (224,307). New normal illustrated poses for the skeleton: right-looking hit/recoil, belly-down flight and chin-first fall to left, face-down help wave, chest-up/hands-and-knees/reorient/ready, and four rigid shock twitches. Tattered purple cape and green-bronze armor retained.
- Checklist: exact pixel dimensions, 16 occupied cells, alpha/bounds and 5px minimum padding verified after WebP decode, lowest opaque pixel at 307 in every frame, ready stance 282px, head/gear/direction checked, row transitions/loop poses reviewed on light and dark backgrounds and in timed playback; atlas adds the four E clips and keeps prior entries unchanged.
- Uncertainty: shock height varies 280–300px as spine straightens and knees bend (shock drawings scaled as a group to avoid clipping). The cape changes fold slightly during recovery and the chin/torso turn rapidly; use real-match review. No gameplay integration performed.

### Stage 3 complete
All six teams have the new east knockdown sheet; Ironjaw and Scrapheap also have separately drawn west sheets. Stages 1–3 now total 28 sheets / 400 frames.

## Stage 4 — Results screen illustrations

Single, fully drawn results pictures (not frames). Each is a centered 1024 × 1024 WebP with transparent alpha. Original cover/idle art and Stage 2 pose references reviewed; no trophies, props, text or scenery. Animation row/anchor/playback checks are not applicable to stills. No atlas/game code edits.


### Ironjaw — victory (1/12)
- `public/assets/illustrated/results/ironjaw-victory.webp`: 1024 × 1024, character bounds 787 × 922, 90% canvas height, minimum 51px transparent margin. Checked decoded alpha and light/dark backgrounds, entire figure and costume/pose.
- Proud roaring double-biceps flex; fanged mouth crest, right spiked shoulder pad and bare left shoulder, tusks and red wraps observed. Cover-style close detail rather than exact sprite line weight. No integration tested.

### Ironjaw — defeat (2/12)
- `public/assets/illustrated/results/ironjaw-defeat.webp`: 1024 × 1024, character bounds 813 × 922, 90% canvas height, minimum 51px transparent margin. Checked decoded alpha and light/dark backgrounds, entire figure and costume/pose.
- One-knee ground-punching tantrum, fist down and opposite hand braced; right spiked pauldron and strap retained. Lower leg tucked behind knee; near heel visible. Enlarged kneeling portrait to the same visual height as victory per brief. No integration tested.

### Stonewall — victory (3/12)
- `public/assets/illustrated/results/stonewall-victory.webp`: 1024 × 1024, character bounds 736 × 922, 90% canvas height, minimum 51px transparent margin. Checked decoded alpha and light/dark backgrounds, entire figure and costume/pose.
- Fists planted on hips, chin thrown back in booming laughter, paired braided beard, blue and gold mountain-crest jersey and bandage wraps. Slightly more elaborate rivets/texture than sprites as intended for cover-style illustration.

### Stonewall — defeat (4/12)
- `public/assets/illustrated/results/stonewall-defeat.webp`: 1024 × 1024, character bounds 861 × 922, 90% canvas height, minimum 51px transparent margin. Checked decoded alpha and light/dark backgrounds, entire figure and costume/pose.
- Seated with elbows on knees and both fists squashing the beard/chin, exaggerated scowl; both boots and round gold knee plates visible. Enlarged seated pose per sizing brief. Both shoulders and team colors retained.

### Silverwind — victory (5/12)
- `public/assets/illustrated/results/silverwind-victory.webp`: 1024 × 1024, character bounds 544 × 922, 90% canvas height, minimum 51px transparent margin. Checked decoded alpha and light/dark backgrounds, entire figure and costume/pose.
- Smug blow-kiss toward viewer, elegant hip shift and outstretched palm, windswept blonde hair and green/gold feather-armored costume. No hearts or effects.

### Silverwind — defeat (6/12)
- `public/assets/illustrated/results/silverwind-defeat.webp`: 1024 × 1024, character bounds 766 × 922, 90% canvas height, minimum 51px transparent margin. Checked decoded alpha and light/dark backgrounds, entire figure and costume/pose.
- Overacted kneeling swoon, one hand on brow and one on heart, both knee plates and boots visible. Costume remains recognizable, though the bronze buckle is rendered more rectangular than the round buckle in the victory picture (minor detail difference).

### Scrapheap — victory (7/12)
- `public/assets/illustrated/results/scrapheap-victory.webp`: 1024 × 1024, character bounds 686 × 922, 90% canvas height, minimum 51px transparent margin. Checked decoded alpha and light/dark backgrounds, entire figure and costume/pose.
- Manic cackling jig, raised right knee and reaching right hand, goggles on forehead, purple-and-gold gear crest. Exactly one spring around own right forearm and one bronze pad on own right knee; other knee is bare green.

### Scrapheap — defeat (8/12)
- `public/assets/illustrated/results/scrapheap-defeat.webp`: 1024 × 1024, character bounds 624 × 922, 90% canvas height, minimum 51px transparent margin. Checked decoded alpha and light/dark backgrounds, entire figure and costume/pose.
- Pulls both ears over his eyes like an improvised blindfold, spectacles remain on forehead, exaggerated open-mouthed despair; right coil and right knee plate only, left cuff and exposed left knee. Costume checked in both pictures. No integration tested.

### Redhorn — victory (9/12)
- `public/assets/illustrated/results/redhorn-victory.webp`: 1024 × 1024, character bounds 746 × 922, 90% canvas height, minimum 51px transparent margin. Checked decoded alpha and light/dark backgrounds, entire figure and costume/pose.
- Reared chest, raised fists, giant jubilant bellow; horns, red jersey with bull crest, bronze gear and two anatomically split hooves checked. Shoulder engravings more detailed than sprites in the cover-art manner.

### Redhorn — defeat (10/12)
- `public/assets/illustrated/results/redhorn-defeat.webp`: 1024 × 1024, character bounds 922 × 906, 88.5% canvas height, minimum 51px transparent margin. Checked decoded alpha and light/dark backgrounds, entire figure and costume/pose.
- Comically glum seated bull with sagging shoulders and muzzle, both cloven hoof soles plainly split rather than boots. The width of the sitting silhouette limits height to 88.5%, still near the requested 90%, preserving a 51px margin.

### Graveyard — victory (11/12)
- `public/assets/illustrated/results/graveyard-victory.webp`: 1024 × 1024, character bounds 543 × 922, 90% canvas height, minimum 51px transparent margin. Checked decoded alpha and light/dark backgrounds, entire figure and costume/pose.
- Skeleton raises its own single skull like a hat with right hand, left on hip, visible clean neck-bones and tattered purple cape; no duplicate head or gore. Green-bronze armor and cyan eyes checked. Slightly more ornate engraved trim than the sprites.

### Graveyard — defeat (12/12)
- `public/assets/illustrated/results/graveyard-defeat.webp`: 1024 × 1024, character bounds 922 × 801, 78.2% canvas height, minimum 51px transparent margin. Checked decoded alpha and light/dark backgrounds, entire figure and costume/pose.
- Revised to an actual disassembled pile of bones, boots, armor, and cape, detached skull perched over chest cloth giving a weary humorous look. Width fills 90%, height 78.2%: natural heap proportions are wider than standing poses, so retained full silhouette and 51px side padding rather than distorting or clipping. Skull eye color, cape, clasp, and armor checked; no gore. No live results-screen integration tested.

## Stage 5 — Missing moves

Each sheet is 4 × 4 in the specified tall cells. Four independently drawn frames per non-looping clip: catch 65ms, dodge 68ms, leap 210ms, special 140ms. The stone, effects and props are not drawn. Existing atlas clips retained; no game code changed. Animation playback and light/dark alpha review before every push.


### Ironjaw — east (1/8)
- `public/assets/illustrated/animation-reactions/ironjaw/moves-e.webp`, 1792 × 2048, 16 frames, anchor (224,499), 4 × 4. `catch:E`, `dodge:E`, `leap:E`, `special:E`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, correct exact ground line on every frame, posture and gear inspected against guide, idle and action art, sequence checked in timed playback, four new atlas entries only.
- Ready catch pose 401px; reach/cup/hug/settle; dip/twist/slip/stride; leap crouch, lift, full 464px stretch and landing; Earthshaker two fists drive down after overhead windup. Right spiked shoulder plate stays on near shoulder. Leap source drawings scaled as a group to match head/body scale; dodge frame 2 has comparatively long stride. Check stone-hand sync and slam timing in gameplay.

### Ironjaw — west (2/8)
- `public/assets/illustrated/animation-reactions/ironjaw/moves-w.webp`, 1792 × 2048, 16 frames, anchor (224,499), 4 × 4. `catch:W`, `dodge:W`, `leap:W`, `special:W`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, correct exact ground line on every frame, posture and gear inspected against guide, idle and action art, sequence checked in timed playback, four new atlas entries only.
- Separately drawn left-facing reach/cup/hug/settle, dip/twist/slip/stride, leap with full extension (461px), and Earthshaker slam. Catch settling 401px. Near left shoulder unarmored; right pauldron becomes visible during frontward twist. Special slam is slightly more frontward-facing than east due to body rotation, and catch frame 0 hands are at different heights. Test the hand/stone timing and facing in play.

### Stonewall — east (3/8)
- `public/assets/illustrated/animation-reactions/stonewall/moves-e.webp`, 1536 × 1664, 16 frames, anchor (192,403), 4 × 4. `catch:E`, `dodge:E`, `leap:E`, `special:E`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, correct exact ground line on every frame, posture and gear inspected against guide, idle and action art, sequence checked in timed playback, four new atlas entries only.
- Catch settlement 282px; full leap 330px. Dwarf colors, both shoulder plates, wrapped hands, orange beard, round brass knee pads retained. Iron Fortress widens feet through frames 1–2 and locks crossed arms in frame 3. Dodge frame 2 is a fairly lively bounding stride and frame 1 rotates into a twist; game must supply actual displacement.

### Silverwind — east (4/8)
- `public/assets/illustrated/animation-reactions/silverwind/moves-e.webp`, 1536 × 1664, 16 frames, anchor (192,403), 4 × 4. `catch:E`, `dodge:E`, `leap:E`, `special:E`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, correct exact ground line on every frame, posture and gear inspected against guide, idle and action art, sequence checked in timed playback, four new atlas entries only.
- Catch settles at 282px and full stretch leap at 325px. Direct right-facing four-pose sequences, kept green tunic, ivory feathers and leaf hip flaps/pointed boots. Windstep progresses from ready to heels lifted and arms swept behind, finishing on pointed toes leaning forward, with hair flowing back. The final lean is slightly exaggerated and may need match review; lowest toe is grounded. No effect artwork or stone added.

### Scrapheap — east (5/8)
- `public/assets/illustrated/animation-reactions/scrapheap/moves-e.webp`, 1536 × 1664, 16 frames, anchor (192,403), 4 × 4. `catch:E`, `dodge:E`, `leap:E`, `special:E`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, correct exact ground line on every frame, posture and gear inspected against guide, idle and action art, sequence checked in timed playback, four new atlas entries only.
- 282px catch settled stance. Corrected leap frame 2 with full overhead reach from a separate drawing (370px extended, body slightly straighter/slimmer than surrounding crouched frames). Single near-side right bronze spring bracer and knee disk, bare green left knee and plain cuff; naturally occluded in some twists. Rocket Toss winds right arm back with protruding tongue, final shoulder twist and aim; wink may read as squint at playing size. No rocket drawn. Test leap scale, wind-up and hand/stone alignment in game.

### Scrapheap — west (6/8)
- `public/assets/illustrated/animation-reactions/scrapheap/moves-w.webp`, 1536 × 1664, 16 frames, anchor (192,403), 4 × 4. `catch:W`, `dodge:W`, `leap:W`, `special:W`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, correct exact ground line on every frame, posture and gear inspected against guide, idle and action art, sequence checked in timed playback, four new atlas entries only.
- Independently drawn west poses, catch settling 282px, full leap approximately 328px (knees remain softer than longer east extended pose). Foreground left cuff/bare knee; right bracer and knee disk visible when the right leg is forward or torso turns. Rocket Toss distinctly winds the far right coil arm back while left arm aims left, final pose with long stride and tongue out. No projectile. Actual wink and stone placement should be checked at gameplay size.

### Redhorn — east (7/8)
- `public/assets/illustrated/animation-reactions/redhorn/moves-e.webp`, 1792 × 1920, 16 frames, anchor (224,467), 4 × 4. `catch:E`, `dodge:E`, `leap:E`, `special:E`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, correct exact ground line on every frame, posture and gear inspected against guide, idle and action art, sequence checked in timed playback, four new atlas entries only.
- Catch settled 340px; preserved cloven hooves, bronze armor and muzzle; Stampede lowers horns with increasing crouch as a hoof extends/retracts. The far cleft is partly occluded in profile and the scraping gesture may read as stepping; verify in play.

### Graveyard — east (8/8)
- `public/assets/illustrated/animation-reactions/graveyard/moves-e.webp`, 1536 × 1664, 16 frames, anchor (192,403), 4 × 4. `catch:E`, `dodge:E`, `leap:E`, `special:E`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, correct exact ground line on every frame, posture and gear inspected against guide, idle and action art, sequence checked in timed playback, four new atlas entries only.
- Catch settled 282px, matching guide; leap reaches 305px. Second Death builds from low open hands to raised outstretched palms; chest turns slightly more toward viewer during the last special poses while skull remains right-facing. Cape, exposed bones and armor retained; verify summoning gesture visibility in play.

## Stage 6 — Throws and tackles north and south

Each sheet is 4 × 4 in specified tall cells. Independently drawn front/back poses. Windup and throw 4 frames × 52.5ms, tackle 8 frames × 75ms. Non-looping clips; release on throw frame 0, contact on tackle frame 4. No stone or effects drawn. Existing atlas clips retained; no game code changed.


### Ironjaw — south (front) (1/12)
- `public/assets/illustrated/animation-reactions/ironjaw/throw-tackle-s.webp`, 1792 × 2048, 16 frames, anchor (224,499), 4 × 4. `windup:S`, `throw:S`, `tackle:S`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, exact ground line; guide/idle/action gear and direction review, timed playback checked, three new atlas entries only with validated events and timing.
- 401px ready height; pad stays on his own right (viewer left). Front throw has a conspicuous foreshortened open hand on release and a low shoulder drive on contact; tackle stance grows wider rather than moving across cell. Check grip placement and exact contact exaggeration in live play.

### Ironjaw — north (rear) (2/12)
- `public/assets/illustrated/animation-reactions/ironjaw/throw-tackle-n.webp`, 1792 × 2048, 16 frames, anchor (224,499), 4 × 4. `windup:N`, `throw:N`, `tackle:N`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, exact ground line; guide/idle/action gear and direction review, timed playback checked, three new atlas entries only with validated events and timing.
- 401px standing; independently painted back with right pad on viewer right. Strong tackle lean with both boot soles visible at frames 3–5. Wind-up and release remain rear-facing; release hand reaches somewhat diagonally above right shoulder to read clearly, so verify stone trajectory/grip during game integration.

### Stonewall — south (front) (3/12)
- `public/assets/illustrated/animation-reactions/stonewall/throw-tackle-s.webp`, 1536 × 1664, 16 frames, anchor (192,403), 4 × 4. `windup:S`, `throw:S`, `tackle:S`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, exact ground line; guide/idle/action gear and direction review, timed playback checked, three new atlas entries only with validated events and timing.
- 282px ready stance, navy/gold armor, orange braided beard and paired wrapped fists. Throws toward view with an open foreshortened hand, contact shoulder drives forward and the leading boot steps toward camera. Verify in-game grip timing; front takeoff and contact both keep lowest boot at ground as specified.

### Stonewall — north (rear) (4/12)
- `public/assets/illustrated/animation-reactions/stonewall/throw-tackle-n.webp`, 1536 × 1664, 16 frames, anchor (192,403), 4 × 4. `windup:N`, `throw:N`, `tackle:N`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, exact ground line; guide/idle/action gear and direction review, timed playback checked, three new atlas entries only with validated events and timing.
- 282px rear ready stance. Revised tackle source to obtain clean alpha; depicted back harness and paired gold-edged navy shoulder plates. Both boot soles visible during lunge; release reaches diagonally forward/right in depth, grip trajectory needs in-game review.

### Silverwind — south (front) (5/12)
- `public/assets/illustrated/animation-reactions/silverwind/throw-tackle-s.webp`, 1536 × 1664, 16 frames, anchor (192,403), 4 × 4. `windup:S`, `throw:S`, `tackle:S`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, exact ground line; guide/idle/action gear and direction review, timed playback checked, three new atlas entries only with validated events and timing.
- 282px ready stance; both pale feather shoulders and pointed armored boots stay consistent. Throw release uses open palm close to viewer; tackle has conspicuous head/shoulder drop, forward step and rise. Slight front face expression changes and the last tackle stance reaches 288px; check in live play.

### Silverwind — north (rear) (6/12)
- `public/assets/illustrated/animation-reactions/silverwind/throw-tackle-n.webp`, 1536 × 1664, 16 frames, anchor (192,403), 4 × 4. `windup:N`, `throw:N`, `tackle:N`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, exact ground line; guide/idle/action gear and direction review, timed playback checked, three new atlas entries only with validated events and timing.
- 282px rear standing height. Rear feather skirt/back lacing intact; stance narrows into a forward lunge with a trailing boot sole then returns to ready. Windup and release raise right arm outward for readability; verify actual stone grip/release direction in play.

### Scrapheap — south (front) (7/12)
- `public/assets/illustrated/animation-reactions/scrapheap/throw-tackle-s.webp`, 1536 × 1664, 16 frames, anchor (192,403), 4 × 4. `windup:S`, `throw:S`, `tackle:S`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, exact ground line; guide/idle/action gear and direction review, timed playback checked, three new atlas entries only with validated events and timing.
- 282px ready height; correct right coil and round kneepad on viewer left throughout, left cuff/bare knee distinct. Front throw releases from foreshortened right gauntlet hand and tackle lunges from that shoulder. Big grin/goggles consistent; verify actual grip position during release in play.

### Scrapheap — north (rear) (8/12)
- `public/assets/illustrated/animation-reactions/scrapheap/throw-tackle-n.webp`, 1536 × 1664, 16 frames, anchor (192,403), 4 × 4. `windup:N`, `throw:N`, `tackle:N`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, exact ground line; guide/idle/action gear and direction review, timed playback checked, three new atlas entries only with validated events and timing.
- 282px rear ready height. Independently drawn back poses with bronze spring bracer on own right (viewer right) throughout; knee disk naturally hidden by rear geometry. Rear release opens right hand above shoulder; lunge shows boot soles. Throw recovery varies to 275–278px due slight knee bend, check in-game transitions and grip.

### Redhorn — south (front) (9/12)
- `public/assets/illustrated/animation-reactions/redhorn/throw-tackle-s.webp`, 1792 × 1920, 16 frames, anchor (224,467), 4 × 4. `windup:S`, `throw:S`, `tackle:S`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, exact ground line; guide/idle/action gear and direction review, timed playback checked, three new atlas entries only with validated events and timing.
- 340px ready; paired cloven hooves in each pose (trailing hoof partly foreshortened during lunge), horns, bronze armor and burgundy cloth. Open forward hand on release; low shoulders and horns drive toward camera at contact. Standing recovery reaches 346px, check visual transition and grip in play.

### Redhorn — north (rear) (10/12)
- `public/assets/illustrated/animation-reactions/redhorn/throw-tackle-n.webp`, 1792 × 1920, 16 frames, anchor (224,467), 4 × 4. `windup:N`, `throw:N`, `tackle:N`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, exact ground line; guide/idle/action gear and direction review, timed playback checked, three new atlas entries only with validated events and timing.
- 340px rear ready; paired horns, back harness, bronze armor and cloven hooves maintained. Both split hoof soles visible on strongest lunge, rear throw opens hand diagonally above shoulder. Some rear hoof clefts are naturally obscured in flat stance; verify stone grip and motion at play scale.

### Graveyard — south (front) (11/12)
- `public/assets/illustrated/animation-reactions/graveyard/throw-tackle-s.webp`, 1536 × 1664, 16 frames, anchor (192,403), 4 × 4. `windup:S`, `throw:S`, `tackle:S`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, exact ground line; guide/idle/action gear and direction review, timed playback checked, three new atlas entries only with validated events and timing.
- 282px standing; regenerated windup/throw to eliminate background. Bare skull, cyan eyes, skeletal limbs, gold-green armor and ragged purple cape preserved. Contact has forward shoulder, a step and cape sweep; cape intentionally moves left, adjusted hips to center. Verify grip and cape transitions in live play.

### Graveyard — north (rear) (12/12)
- `public/assets/illustrated/animation-reactions/graveyard/throw-tackle-n.webp`, 1536 × 1664, 16 frames, anchor (192,403), 4 × 4. `windup:N`, `throw:N`, `tackle:N`.
- Checklist: 16 occupied cells, decoded alpha/bounds and 5px min padding, exact ground line; guide/idle/action gear and direction review, timed playback checked, three new atlas entries only with validated events and timing.
- 282px rear standing; all poses show back of skull, tattered cape and boot soles during the rear lunge. Cape sweeps to the left through windup, release and charge; hip adjustment compensates for asymmetrical silhouette. Some arm/bone detail is hidden by cape, and release hand diagonally extends upward to right, so verify grip placement and animation readability in live play.

### Stage 6 continuation
Stage 6 complete; 60/60 assets. All six stages finished, ready for Claude integration. No art merged by ChatGPT.

# Jointed (layered skeletal) animation: is it worth it?

**Yes, for side and diagonal runs, if the joints are used to make the frames and not to draw them live.** Build each character once from separate painted parts, pose the parts with a skeleton, then save eight flat frames in the sheet format the game already uses. The painted style stays, the costume cannot change between frames, and the correct foot lands every time.

## What was tested

I cut one existing Redhorn drawing into thigh, shin and boot, jointed them, and used the same leg for both sides. Two existing drawings supplied the upper body, one for each arm swing. No new art was made.

![Top: jointed test. Middle: the run in the game now. Bottom: the test in a real match](images/jointed-run-test.jpg)

| Question | Result |
|---|---|
| Do the legs alternate? | Yes, in all eight frames |
| Does it keep the painted look? | Yes. Every pixel comes from the existing art |
| Does the game need renderer changes? | No. The sheet ran in a real match with none |
| Is it good enough to ship? | No. Knee, ankle and hip seams show up close |

The seams come from missing art, not from the method. When a leg bends, it uncovers areas that were never painted, such as the top of the thigh under the skirt. A proper parts sheet fixes that.

The test is an experiment only. The game does not use it. To repeat it, run `scripts/jointed-run-test.py`.

## Two ways to use it

| | Bake to flat frames (recommended) | Animate live in Three.js |
|---|---|---|
| Changes to the game | None | New rig loader, poser and part renderer |
| Outline, shadow, hit flash, afterimages | Work as they do now | Must first combine the parts into one picture per player, every frame |
| Speed | Same as now | About 10 more off-screen drawings a frame, on top of roughly 100 draw calls |
| Graphics memory | About 6–8 MB for each eight-frame direction | Lower for each direction, plus about 10 MB for the combined pictures |
| Smoothness | 8 frames, or 12 if wanted | Perfectly smooth, but can look like a paper puppet beside hand-drawn frames |
| Risk | Low | Medium |

The live costs are estimates, not measurements. Baking also leaves the door open: the same parts and skeleton could be animated live later.

## Where it fits

| Motion | Method |
|---|---|
| Runs: E and W | Jointed. Best fit, since limbs swing flat across the picture |
| Runs: SE, SW, NE, NW | Jointed, with its own parts for each view. Try it after E works. Redhorn SE and SW are already good |
| Runs: S and N | Keep the drawings. Limbs point at the viewer, which flat parts cannot show |
| Throws and tackles | Keep the drawings. They are already the strongest art |
| Falls, knockouts, getting up | Draw the key poses. Joints could add in-betweens later |

Ironjaw and Scrapheap need separate parts for left and right, because of their armour. The other four can be mirrored.

## Brief for ChatGPT: the first parts sheet

**Redhorn, facing right (E).** One transparent image, matching the current E drawing in style, light and colour. Parts must not touch. Each is painted whole, **including the areas other parts normally hide**.

| Part | Notes |
|---|---|
| Upper body A | Head, horns, chest, shoulder pads and belt. No arms, no skirt. Chest as in E frame 0 |
| Upper body B | The same, chest turned as in E frame 1 |
| Skirt | On its own, with the full waistband |
| Near upper arm, near forearm with fist | Round, fully painted shoulder and elbow ends |
| Far upper arm, far forearm with fist | The same |
| Thigh | Straight, hanging down. Hip end painted well past where the skirt covers it |
| Shin with greave | Straight. Round, furry knee end that overlaps the thigh |
| Hoof | Flat on the ground, with a round ankle end. Split hoof, not a boot |

- One thigh, shin and hoof serve both legs. The game darkens the far one.
- Scale: 206 pixels a metre, twice the current sheets, so rotating stays sharp. Redhorn is 3.3 m tall, so about 680 pixels.
- Paint limbs straight and side-on, with no shadows from other parts.
- Leave at least 20 clear pixels between parts, and clean the edges: no pale halo.
- Include a small picture of the assembled character as a guide.

## Suggested plan

1. ChatGPT paints the Redhorn E parts sheet: 11 parts, plus the guide picture.
2. I build the baking tool, pose the eight frames, and test them in matches beside the current run.
3. If you like it, repeat for the other teams' E, then NE and SE, mirroring where possible.

If step 2 disappoints, the only cost is one sheet of art. Nothing in the game changes until you approve it.

# CLAUDE CODE IMPLEMENTATION BRIEF — SIEGEBALL

You are the senior game developer implementing Chris Grant / 0nerror's original free browser game **SIEGEBALL: Glory. Gold. Broken Bones.** The game is a fictional full-contact fantasy arcade sport: colorful cel-shaded 3D, ridiculous non-graphic slapstick violence, and even more humor. The sport, teams, artwork, fictional identities and arena layouts must remain original. This is not a request to recreate another game.

## Repository (mandatory)
Work in the existing repository:
**https://github.com/0nerror/siegeball**
Clone with `git clone https://github.com/0nerror/siegeball.git` if you don't already have a checkout. Do not create a duplicate project repo. Verify `git remote -v` and inspect existing content before writing. All code, tests, documentation and shipped asset files belong here. Commit logical milestones and push to the repository using the owner's configured authentication (never ask for tokens in source code). Preserve pre-existing user work. If assets aren't present in the remote, stop and ask Chris to unpack the supplied kit into the checkout; don't invent replacement race artwork or fetch assets.

First read `docs/game-design.md`, `docs/ASSETS.md`, and `public/assets/manifest.json`. The art kit is already organized for a Vite public directory. **Use the supplied GLB models** rather than generating generic capsules or replacing them with borrowed artwork. The source generator is `tools/build_assets.py` (Blender 4.x); development does not require Blender unless modifying or regenerating assets.

### Actual asset paths
All paths below are repository relative. At runtime resolve using Vite's BASE_URL, not an origin-absolute path, so the GitHub Pages subpath works. With a public directory asset, use e.g.
```ts
const url = import.meta.env.BASE_URL + 'assets/characters/ironjaw-athlete.glb';
const asset = await gltfLoader.loadAsync(url);
```

- `public/assets/characters/{ironjaw,stonewall,silverwind,scrapheap,redhorn,graveyard}-athlete.glb`
- `public/assets/arenas/{iron-pit,great-forge,silverbough,boneyard,scrapheap-bowl,redhorn-coliseum}.glb`
- `public/assets/props/siegestone.glb`, `crowd-fan.glb`, `crate.glb`
- `public/assets/ui/{ironjaw,stonewall,silverwind,scrapheap,redhorn,graveyard}-portrait.png` — team selection portraits.
- `public/assets/ui/{ironjaw,stonewall,silverwind,scrapheap,redhorn,graveyard}-crest.png` — transparent team crests.
- `public/assets/ui/title-art.png` — menu/title and arcade promotional artwork. Use with native accessible menu controls.
- `public/assets/previews/`: supplied rendered previews for visual target and arcade listing; don't treat previews as gameplay geometry.

Athletes use modular transform nodes, not a skin/skeleton; no animation clips are embedded. Implement smooth procedural joint animation using the immutable rest transforms. Each athlete scene contains an `AthleteRoot` with `Hips`, `Spine`, `Head`, `UpperArm_L/R`, `Forearm_L/R`, `Hand_L/R`, `Thigh_L/R`, `Shin_L/R`, and `Foot_L/R`. Name lookup must select the non-mesh pivot with exactly that name. Keep their supplied local scales, rest offsets and hierarchy; move a wrapper group for locomotion and rotate local pivots for step cycles, throwing, tackling, celebration, stagger and comedic fall. Treat separately simulated world colliders as authoritative, never collide against every visual mesh. Cache GLTF, clone hierarchy, retain shared geometry/materials, clone only per-player materials that must differ. Team logos and palettes are modeled. Use supplied art as the starting point and maintain its character when polishing.

## Design vision
Create a satisfying real-time fictional sport, never a turn-based football simulation. Five athletes per side fight over the magical Siegestone. Carry, lead-pass, lob, shoot through the elevated gate, intercept, sprint, dodge and tackle. Start simple and rapidly playtest, then develop the full feature set.

- Two three-minute halves. 2 points inside the arc, 3 points when released beyond the arc. Match clock and overtime rules as specified. No referee and no fouls.
- Camera: elevated three-quarter broadcast-style camera that keeps active athlete, orb and play visible. Smooth pan, limited dramatic effects, optional reduced shake.
- Player controls: WASD/arrows movement, Space pass, J shoot (hold to charge), K tackle, Shift sprint, Q switch, E special, Escape pause. Gamepads per design. Include input guide and remapping.
- Momentum: earned via skillful plays (not tackle spam). Team-specific specials: Earthshaker, Iron Fortress, Windstep, Rocket Toss, Stampede and Second Death.
- AI: use roles, formations and exactly one primary chaser, lead runs and defensive coverage. Keeper can save. Difficulty adjusts decision latency and accuracy rather than hidden cheating.
- Six teams: Ironjaw Raiders (orcs), Stonewall Guard (dwarves), Silverwind Falcons (elves), Scrapheap Lunatics (goblins), Redhorn Stampede (minotaurs), Graveyard Royals (undead). Each has a roster, comedic names, ratings and balanced strengths/weaknesses.
- Six venues: Iron Pit, Great Forge, Silverbough, Boneyard, Scrapheap Bowl, Redhorn Coliseum. Use the actual supplied GLBs, not background images. Visual sets are decorative; implement separately coded field/goal collision and togglable hazards.

## Highest visual priorities
Create **true cel shading** at runtime. Preserve material colors and emissive runes from the GLBs while converting opaque PBR materials to MeshToonMaterial, with a 3-level nearest-filtered DataTexture gradient (generate a small data ramp, not a protected texture). Keep strong saturated team colors, warm directional key light, gentle fill and graphics quality settings. Use a selective inverted-hull outline or optimized post effect on athletes and ball; avoid a separate draw call for outlines on every arena plank. Throwing/travel trajectories, dust clouds, star halos, comic text, slapstick impact freeze frames and crowd reactions communicate action. Use original animated particle effects rather than static decorative backgrounds. Match target readability rather than exact rendered preview lighting. The included meshes are intentionally low-poly and modular: the runtime art direction is required to make them look like the finished game.

### Humor
Original announcers Pip Sprocket (excitable goblin) and Brann Copperbeard (unimpressed dwarf). Build a priority event commentary manager with subtitles, variety, cooldown and no repetition loops. Make whiffs, knockouts, missed shots and strange bounces funny. Do not let humor interrupt the match or undermine clear rules. Use non-graphic cartoon knockouts, stars, spinning characters and flying props rather than realistic gore. See game design for example banter; expand the pool with original lines.

### Sound design
Use original supplied or properly authorized assets only. No copyrighted music, borrowed recording or code-synthesized original soundtrack. If actual audio files are not available, implement a clean event/audio mixer and subtitles that respect silence; document the missing audio deliverables. Wire volume sliders and browser-unlock behavior. Later import rich original impacts, crowd chants, goal horns, sirens, magic and announcer voice clips.

## Architecture and workflow
Use Three.js, TypeScript, Vite and a small test framework. Keep input, game simulation/rules, animation, rendering, AI, UI, state storage and audio modular. Use a fixed 60 Hz timestep with clamped delta, render interpolation, analytic collision and swept crossing for ball/goal detection. Explicit state machine for menu, warmup, play, goal freeze, halftime, overtime, finished and pause. Save persistent progression locally with a versioned schema and recovery path. Avoid any accounts, tracking or monetization. Use relative GitHub Pages-compatible URLs with Vite base configured appropriately. Build output is static.

1. Inspect files and confirm the assets load under the project dev server. Add README setup/dev/build instructions and lock files. Build a minimal complete exhibition with supplied Ironjaw and Stonewall models, Iron Pit arena and Siegestone. First verify movement, possession, passes, shooting, tackling, score, AI, clock, goal reset, halftime, overtime and match results. No fake menu features.
2. Implement visible smooth joint motion, true toon rendering, selective outlines, expressive feedback, quality settings and proper camera. Playtest. Profile draw calls; static arenas contain hundreds of model nodes, so merge compatible decorative geometry by material in an optimized static representation (do not merge interactive animation nodes).
3. Add all teams, all arenas, specials, tutorial, commentary and accessibility. Tune hazards and disable them for fair play. Verify each roster is playable.
4. Add championship, career, unlocks, local multiplayer and save versioning. Don't over-engineer until the exhibition works.
5. Test on desktop browser with mouse/keyboard and gamepad if available; add resize, reduced motion, pause, audio-unlock and controller-disconnection tests. Run typecheck, automated tests and production build. Inspect the live game (not only compilation). List any remaining limitations honestly.
6. Push logical commits to the existing repository. Configure GitHub Actions for CI and GitHub Pages build/deploy only when the project is functioning and owner wishes to publish. Never change the arcade repository or publish a broken build. Use the expected eventual path `https://0nerror.github.io/siegeball/` once Pages deployment is enabled and verified.

## Definition of done
A real playable, self-contained arcade sports game — not placeholder geometry, an empty template, a nonfunctional interface, or a mockup. All gameplay uses the actual assets where suitable. Menus are functional. Visitors can play without downloads, sign-up, ads or servers. Original branding and artwork. Separate credits/license choices are Chris's decision; do not invent a license or use commercial copyrighted content. Before ending, give Chris the repository branch/commits, tested match flow, build status and precise remaining issues. Keep implementation decisions documented and push all project files to the existing repository.

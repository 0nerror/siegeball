# CLAUDE CODE IMPLEMENTATION BRIEF — SIEGEBALL

You are the senior game developer implementing Chris Grant / 0nerror's original free browser game **SIEGEBALL: Glory. Gold. Broken Bones.** The game is a fictional full-contact fantasy arcade sport: colorful cel-shaded 3D, ridiculous non-graphic slapstick violence, and even more humor. The sport, teams, artwork, fictional identities and arena layouts must remain original. This is not a request to recreate another game.

## Repository (mandatory)
Work in the existing repository:
**https://github.com/0nerror/siegeball**
Clone with `git clone https://github.com/0nerror/siegeball.git` if you don't already have a checkout. Do not create a duplicate project repo. Verify `git remote -v` and inspect existing content before writing. All code, tests, documentation and shipped asset files belong here. Commit logical milestones and push to the repository using the owner's configured authentication (never ask for tokens in source code). Preserve pre-existing user work. If assets aren't present in the remote, stop and ask Chris to unpack the supplied kit into the checkout; don't invent replacement race artwork or fetch assets.

First read **`docs/ILLUSTRATED-ASSETS.md`** (approved visual direction), `docs/game-design.md`, and `public/assets/illustrated/atlas.json`. The new illustrated art pack supersedes the original low-poly art. Chris expressly rejected the toy-like GLB characters. **DO NOT render the old GLB athletes or toy portraits/title artwork in the finished game.** Use the original illustrated sprites for gameplay; use the old arena and props only as structural starting points. The game is a 2.5D Three.js presentation with fully 3D gameplay simulation.

### Actual asset paths (mandatory)
All paths are repository relative. At runtime resolve using Vite's BASE_URL, not an origin-absolute path, so the GitHub Pages subpath works.
- `public/assets/illustrated/characters/{ironjaw,stonewall,silverwind,scrapheap,redhorn,graveyard}-idle.png`: 8 transparent facing poses per team.
- `public/assets/illustrated/characters/{ironjaw,stonewall,silverwind,scrapheap,redhorn,graveyard}-action.png`: 12 action slots per team (2-frame cardinal running loops, throws, tackles and stagger). Use atlas metadata, including the corrected minotaur sequence.
- `public/assets/illustrated/atlas.json`: per-frame integer cell coordinates, anchors, relative sizes, direction mappings, terrain texture rectangles and checksums.
- `public/assets/illustrated/ui/key-art.png`: approved illustrated cover image. Overlay authentic title, subtitle and real accessible controls.
- `public/assets/illustrated/ui/team-lineup.png`: approved original concept lineup and team selection art.
- `public/assets/illustrated/environment/terrain-atlas.png`: six original 512px arena surface designs.
- `public/assets/arenas/{iron-pit,great-forge,silverbough,boneyard,scrapheap-bowl,redhorn-coliseum}.glb`: **greybox 3D arena templates**. Add texture/material detail, spectator stands, custom themed decorations, effects, banners and atmospheric staging; not finished art.
- `public/assets/props/siegestone.glb`, `crowd-fan.glb`, `crate.glb`: original prototype props; enhance to fit the illustrated art direction.
- `public/assets/characters/`, old `public/assets/ui/`, old `public/assets/previews/`: retained prototype artwork; **do not use toy-style athlete models, title render or character portraits as production art**.
- `docs/ILLUSTRATED-ASSETS.md` is authoritative for visual integration, frame anchors, sampling/UV handling, camera-relative directions, art limitations and arena upgrades. Read before coding.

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
Match the approved richly illustrated comic-fantasy art, not the discarded simple 3D toy aesthetic. Implement camera-facing player planes or sprites with the supplied illustrated atlases; stable three-quarter view. Use the 8-direction idle and sparse action key poses, accurate ground anchors, alpha cutouts, direction hysteresis, two-phase running animation, procedural squash/stretch, cartoon dust/impact effects, and appropriate depth sorting for overlapping billboards. Test this in real gameplay with the provided art. Baked illustrations need SRGB color and unlit/toneMapped=false materials rather than additional toon lighting. 3D arena and props should use illustrated textures with complementary stylized geometry, selective outlines, lighting, detailed crowd/venue motifs and substantial architecture—not primitive, untextured boxes. The art guide has exact code integration guidance and known sprite limitations. The key-art image is an aesthetic reference and menu illustration, not a screenshot of the game.

### Humor
Original announcers Pip Sprocket (excitable goblin) and Brann Copperbeard (unimpressed dwarf). Build a priority event commentary manager with subtitles, variety, cooldown and no repetition loops. Make whiffs, knockouts, missed shots and strange bounces funny. Do not let humor interrupt the match or undermine clear rules. Use non-graphic cartoon knockouts, stars, spinning characters and flying props rather than realistic gore. See game design for example banter; expand the pool with original lines.

### Sound design
Use original supplied or properly authorized assets only. No copyrighted music, borrowed recording or code-synthesized original soundtrack. If actual audio files are not available, implement a clean event/audio mixer and subtitles that respect silence; document the missing audio deliverables. Wire volume sliders and browser-unlock behavior. Later import rich original impacts, crowd chants, goal horns, sirens, magic and announcer voice clips.

## Architecture and workflow
Use Three.js, TypeScript, Vite and a small test framework. Keep input, game simulation/rules, animation, rendering, AI, UI, state storage and audio modular. Use a fixed 60 Hz timestep with clamped delta, render interpolation, analytic collision and swept crossing for ball/goal detection. Explicit state machine for menu, warmup, play, goal freeze, halftime, overtime, finished and pause. Save persistent progression locally with a versioned schema and recovery path. Avoid any accounts, tracking or monetization. Use relative GitHub Pages-compatible URLs with Vite base configured appropriately. Build output is static.

1. Inspect files and confirm the assets load under the project dev server. Add README setup/dev/build instructions and lock files. Build a minimal complete exhibition with supplied illustrated Ironjaw and Stonewall sprite atlases, textured/polished Iron Pit 3D arena and Siegestone. First verify movement, possession, passes, shooting, tackling, score, AI, clock, goal reset, halftime, overtime and match results. No fake menu features.
2. Implement directional sprite key-pose animation, 3D arena art polish, selective architectural outlines, expressive feedback, quality settings and proper camera. Playtest. Profile draw calls; static arenas contain hundreds of model nodes, so merge compatible decorative geometry by material in an optimized static representation (do not merge interactive animation nodes).
3. Add all teams, all arenas, specials, tutorial, commentary and accessibility. Tune hazards and disable them for fair play. Verify each roster is playable.
4. Add championship, career, unlocks, local multiplayer and save versioning. Don't over-engineer until the exhibition works.
5. Test on desktop browser with mouse/keyboard and gamepad if available; add resize, reduced motion, pause, audio-unlock and controller-disconnection tests. Run typecheck, automated tests and production build. Inspect the live game (not only compilation). List any remaining limitations honestly.
6. Push logical commits to the existing repository. Configure GitHub Actions for CI and GitHub Pages build/deploy only when the project is functioning and owner wishes to publish. Never change the arcade repository or publish a broken build. Use the expected eventual path `https://0nerror.github.io/siegeball/` once Pages deployment is enabled and verified.

## Definition of done
A real playable, self-contained arcade sports game — not placeholder geometry, an empty template, a nonfunctional interface, or a mockup. All gameplay uses the approved illustrated sprites, with detailed 3D venue presentation. Menus are functional. Visitors can play without downloads, sign-up, ads or servers. Original branding and artwork. Separate credits/license choices are Chris's decision; do not invent a license or use commercial copyrighted content. Before ending, give Chris the repository branch/commits, tested match flow, build status and precise remaining issues. Keep implementation decisions documented and push all project files to the existing repository.

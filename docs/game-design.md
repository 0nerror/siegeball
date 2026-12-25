# SIEGEBALL
## Glory. Gold. Broken Bones.
Original browser arcade sport | Three.js | Game design and implementation brief

### Creative mandate
Build a responsive, hilarious, physical fantasy sport with a cel-shaded cartoon look. Prioritize fast matches, satisfying ball handling, readable action and comedy over realism. The tone is a medieval sporting spectacle where the crowd cheers for both a good shot and a ridiculous pratfall. Use original characters, uniforms, arena layouts, rules, branding and artwork. Do not recreate another game's specific assets or rules.

### Match rules
- Five athletes per team, two teams. All athletes are active; the user controls one and can switch. Teammate AI handles support, defense and positioning.
- A glowing magical Siegestone spawns at midfield. Carry it, pass it, lob it or launch it into the opponent's elevated fortress gate.
- Two three-minute halves, clock pauses on goals and during short repositioning. Tied matches enter sudden-death overtime.
- A normal goal is worth 2 points; a shot released beyond the clearly marked siege arc earns 3. No additional points for knockouts.
- There are no foul calls. Tackles, charges and signature moves can dislodge the stone. A temporary knockout returns a player after a short recovery; avoid permanent player loss during matches.
- After a goal, use a quick reset to keep the flow moving. Validate all goals with a swept ball/goal intersection rather than frame-dependent overlap.
- Keep field geometry readable: one open main pitch, visible scoring gates, sidewalls that permit bank passes, and a small number of thematic hazards outside the primary lanes.
- No offside rule. Protect goal camping via defenders, balanced movement and limited ability cooldowns rather than complicated rules.

### Moment-to-moment feel
Players should have immediate visual and audio feedback. Sprint, dodge, charge a heavy shot, tap to pass to an available teammate, tackle an opponent or execute a special move. Make catches intuitive through modest assist radius and sensible possession logic. Give tackles visible wind-up, contact impulse, brief stagger and recovery; never lock the user in long animations. Vertical lobs, rebounds and occasional spectacular bank shots are core elements. No lock-on camera whiplash.

Suggested starting balance, tune through playtesting:
- Carrying speed 90% of unladen speed; sprint for a short burst with regenerating stamina.
- Tap shoot for quick release, hold up to 0.65 sec for a harder and less forgiving throw.
- Tackle wind-up 0.12 sec, recovery 0.45 sec; misses are punishable.
- Knockout recovery approximately 4 sec. Cartoon stars and a safe respawn point make the state clear.
- A team Momentum meter grows from passes, interceptions, saves and goals. At full meter, the active athlete can perform a signature move; only one special can be underway per team at once. Ordinary tackling alone cannot farm momentum.

### Controls (rebindable)
Keyboard: WASD or arrows movement; Space pass; J hold/release shot; K tackle; Shift sprint; Q switch athlete; E signature move; Esc pause. Offer aim assistance using movement direction and plausible targets, with mouse aim as an optional setting.
Gamepad: left stick movement; A pass; X shot (hold/release); B tackle; right trigger sprint; left bumper switch; Y special. Add input abstraction and in-game prompts matching active controller.
Local two-player: separate gamepads or keyboard plus gamepad. Single-player AI is mandatory first. Mobile is a separate milestone, not an implied promise; offer touch controls only if tested.

### Teams
Six original race-themed teams, each with original crest, uniforms, silhouettes, roster names and commentator jokes. Each roster has five role-balanced athletes (keeper, anchor, wing, runner and striker). No race should be unbeatable; ratings are starting points rather than permanent balance.
| Team | Palette | Playstyle | Signature move | Weakness |
|---|---|---|---|---|
| Ironjaw Raiders (orcs) | moss green / red / charcoal | heavy contact | Earthshaker: telegraphed ground shockwave staggers nearby athletes | slow recovery |
| Stonewall Guard (dwarves) | brass / navy / granite | defense, blocks | Iron Fortress: short immunity to knockback | low top speed |
| Silverwind Falcons (elves) | emerald / cream / silver | passing, evasion | Windstep: brief acceleration and dodge | lower toughness |
| Scrapheap Lunatics (goblins) | lime / purple / rusty metal | trick play | Rocket Toss: charged, fast shot with comic smoke trail | low power without gadgets |
| Redhorn Stampede (minotaurs) | crimson / ivory / bronze | breakthrough attacks | Stampede: telegraphed rush, vulnerable after miss | wide turning radius |
| Graveyard Royals (undead) | violet / teal / bone | endurance | Second Death: rapid recovery from recent knockout | moderate burst speed |

### Arenas
1. Iron Pit: volcanic cliffside colosseum, orange lava glows outside pitch, periodic visible steam vents at sidelines.
2. Great Forge: dwarven underground stadium, clockwork gate decor and moving stone barriers in marked optional lanes.
3. Silverbough: living woodland amphitheater, roots and flowers, optional wind zones.
4. Boneyard: moonlit gothic courtyard with spectral fans, harmless crowd apparitions and a timed midfield mist effect.
5. Scrapheap Bowl: junkyard stadium, spring-loaded bumpers and comic machinery.
6. Redhorn Coliseum: sandstone bullring, enormous painted banners and decorative horns.
Each arena shares fair core dimensions; hazards are announced and disableable for competitive mode. First vertical slice: Iron Pit; use an optional practice arena for learning.

### Visual direction
- Bright, saturated, hand-crafted cartoon fantasy. Not realistic, not grimdark, not pixel art.
- Geometric 3D meshes with chunky proportions (overly large heads, gloves, boots, shoulders), distinctive body shapes, color-block uniforms and readable expressions.
- Three.js MeshToonMaterial with nearest-filtered two/three-tone gradient textures. Outline silhouettes through expanded inverted hulls or a performant outline pass; avoid outlines on every tiny prop.
- Art reference targets: exaggerated medieval comic-book illustrations, bold silhouettes, rich team colors, simple shapes, punchy lighting and effects. Use original visual language; don't imitate a specific proprietary game.
- Each race's base model can start with stylized procedural primitive meshes or original commissioned/generated models; maintain a shared animation interface and compatible rig or modular joint hierarchy. Idle, run, sprint, throw, pass, tackle, dodge, catch, hit, tumble, knockout, recover, celebrate.
- Camera: elevated broadcast-style three-quarter view, tracks ball and active athlete with damped movement and sensible framing. Avoid excessive shakes or tight cinematic zoom in live play.
- Effects: comic impact text (WHAM!, BONK!, BONK AGAIN!), squash/stretch, speed lines, stars orbiting helmets, flying boots, confetti, impact dust and magical orb trails. Non-graphic slapstick violence, no gore. Screen shake, flashes and camera motion can be reduced or disabled.
- HUD: score, game clock, active athlete indicator, momentum and stamina, contextual controls. Use bold readable medieval sports typography, team-color accents, no clutter obstructing play. Include team name/crest and shape cues for color-blind readability.

### Comedy system
Two original announcers: Pip Sprocket (hyperactive goblin) and Brann Copperbeard (unimpressed dwarf). Event-driven lines, priority queue, cooldowns, no repeating the last several lines, disable option and subtitles. Don't talk over every play. Include short punchlines for goals, misses, collisions, interceptions, knockouts, comebacks and overtime.
Examples:
- Pip: "That tackle had a postal address!"
- Brann: "Lovely form. Terrible personal hygiene."
- Pip: "He threw the stone into the concession stand!"
- Brann: "That's one way to order lunch."
- Pip: "The goblin is still running!"
- Brann: "Somebody tell him which way the match is going."
- Pip: "THREE POINTS! Someone check whether that was legal!"
- Brann: "Legal? What sport do you think you're watching?"
- Pip: "He's back from the dead!"
- Brann: "Contractually obligated."
- Pip: "That was an incredible save!"
- Brann: "Mostly by his face."
Use text/visual lines for the first playable; later integrate original voice recordings and sound assets supplied or generated through authorized audio tools. Do not add copyrighted recordings or placeholder music synthesized from code. Sound direction: crunchy impacts, crowd swells, swooshes, magical charge and goal horn; all independently adjustable. Provide mute, sound-volume and commentary settings. Respect browser audio activation rules.

### Game modes and progression
- Practice: learn controls, unlimited ball resets and targets.
- Exhibition: choose team, opponent, venue, difficulty, game length, hazards; instant replayability.
- Local multiplayer: two-player exhibition.
- Championship: season fixtures, standings, playoffs and trophy ceremony.
- Career: earn in-game gold, sign generated athletes, train small stat bonuses, manage depth and unlock cosmetic gear; no real-money transactions, ads, account requirements or loot-box purchases.
- Persistent local save with schema version and migration, graceful reset with confirmation. Avoid progression advantages that destroy fair exhibition balance.
- Start screen: Play, Career, Practice, Settings, Credits. Show modes as available only when implemented; no fake buttons or claimed functionality.

### Engineering implementation
- TypeScript + Vite + Three.js. Static GitHub Pages output with relative base path, no server or mandatory backend. Pin stable dependencies in lockfile; modular code, no giant main file.
- Core modules: match state machine, rules/scoring, fixed-step physics, player controller, input mapping, team/roster data, possession and ball physics, AI tactics, renderer/camera, animation, effects, HUD/audio/commentary, menus and persistence.
- Fixed 60 Hz simulation with accumulator and clamped delta; interpolate rendering. Entity state must be independent of meshes; use spatial/analytic collision checks for predictable gameplay. Ball states: free, possessed, airborne, goal/reset.
- Implement AI states: keeper, zone defense, mark, chase loose ball, support carrier, pass/finish, recover. Assign a single chaser and dynamically reassign roles; avoid every AI sprinting at the ball. Choose pass targets by distance, interception risk and progress toward goal; difficulty modifies decision delay and precision, not invisible cheating.
- Use performant shared geometry/materials, instanced crowds, pooled particles, baked shadow approximations; reasonable resolution and device pixel ratio cap, lower quality preset. Target smooth gameplay on ordinary desktop browsers.
- Keep menus accessible, support keyboard navigation, clear focus, visible pause, volume controls and reduced motion. Avoid dependencies on undeclared external services.
- Add automated tests for goal crossing, scoring arc, possession transitions, resets, period/overtime clock, momentum, AI role assignment and save migration. Manual browser tests for controls, two teams, all matches through results, graphics settings and resize.
- GitHub Actions should build and test on commits, publish the built output only after verified tests, and document hosting instructions. Use a separate repository when authorized. Do not change the existing arcade until explicitly requested.

### Delivery milestones
1. Greybox vertical slice: complete 3-minute playable exhibition with original placeholder models, ball, passing, shots, tackles, teammate AI, opponents, score, clock, reset and victory screen. Test with human input, tune feel BEFORE art.
2. Art pass: replace placeholders with modular toon athletes, arena, animation, effects and camera polish. Add two original teams and the first arena; ship a complete small game.
3. Expand six teams, six arenas, momentum moves, two-half rules, commentary and accessibility. Test all interactions.
4. Add tournament/career, local multiplayer and save migration.
5. Player-facing credits and deployable release. Confirm no borrowed protected assets, no broken buttons, no console errors, no external tracking or monetization. Provide documentation and playable build.
Do not claim a milestone is complete unless compilation and actual gameplay verification succeed. List any defects or incomplete features honestly.

### Acceptance test for first release
From the landing menu the player can select an exhibition, start a match, move, pass, shoot, tackle and defend, score at either value, win/lose or enter overtime, then rematch or return to menu. Opponents and teammates behave distinctively, the ball remains trackable, the clock is accurate, graphics and collision are consistent, and the user is never trapped in a menu or unable to recover from a knockout. The result should feel like an actual arcade game, not a technical demo.

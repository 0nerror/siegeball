# SIEGEBALL
**Glory. Gold. Broken Bones.**

![Siegeball title art](public/assets/ui/title-art.png)

An original, full-contact cartoon fantasy arcade sport by 0nerror. Five-a-side teams battle for a magical Siegestone using speed, spectacular shots and riotous tackles. Free browser game planned for Three.js.

This repository contains the starter graphical asset kit and game specification; gameplay code has not yet been implemented.

## Original asset kit

![Six original athlete models](public/assets/previews/athlete-lineup.png)

- 6 articulated GLB athletes and 6 GLB arenas.
- 3 GLB gameplay props: Siegestone, crowd fan and crate.
- 6 portraits, 6 transparent team crest PNGs, title artwork and 2 rendered previews.
- Blender source-generation scripts, integration notes and a checksummed manifest.

## Start development
1. Read [Claude implementation prompt](docs/CLAUDE-PROMPT.md).
2. Read [full game design](docs/game-design.md) and [asset integration guide](docs/ASSETS.md).
3. Load the original GLB art in `public/assets`; refer to [asset manifest](public/assets/manifest.json).
4. Implement and playtest the vertical slice before expanding.

Asset generation scripts live in `tools/`. Model assets are original and editable. See asset guide for scale, pivots, shading and limitations.

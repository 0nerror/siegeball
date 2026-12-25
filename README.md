# SIEGEBALL
**Glory. Gold. Broken Bones.**

![Siegeball approved illustrated key art](public/assets/illustrated/ui/key-art.png)

An original full-contact fantasy arcade sport by 0nerror. Five-a-side teams battle for a magical Siegestone using speed, spectacular throws, ridiculous tackles and a great deal of humor. It runs in a desktop browser with a keyboard or a gamepad.

![A match in progress](docs/images/match.webp)

## Play it locally

Needs Node 22 or newer.

```bash
npm ci
```

```bash
npm run dev
```

Then open the address it prints.

## What is in it

- **Exhibition**: any two of six teams, six venues, three skill levels, four match lengths, optional arena hazards
- **Two players** on one screen: two gamepads, or keyboard and gamepad
- **Championship**: five league rounds, semi-finals, final and a trophy ceremony
- **Career**: earn gold, sign and train athletes, manage your bench, buy cosmetic stones
- **Practice**: ten short lessons, or free play with no clock
- Commentary from Pip Sprocket and Brann Copperbeard, shown as subtitles
- Rebindable keys, reduced motion, shake and outline toggles, text size, low graphics mode

Progress is saved in the browser on your own device. No accounts, tracking, adverts or purchases.

## Controls

| | Keyboard | Gamepad |
|---|---|---|
| Move | WASD or arrows | Left stick |
| Pass (hold to lob), leap without the stone | Space | A |
| Shoot (hold to charge, release in the gold band) | J | X |
| Tackle, dodge with the stone | K | B |
| Sprint | Shift | RT |
| Switch athlete | Q | LB |
| Signature move at full momentum | E | Y |
| Pause | Esc | Start |

## Approved production artwork (v2)

![Six illustrated fantasy athletes](public/assets/illustrated/ui/team-lineup.png)

- 6 transparent eight-direction idle atlases (48 poses).
- 6 transparent twelve-slot action atlases (72 slots, sparse running and action keys).
- 1 illustrated cover image, 1 original roster concept, 1 six-material terrain atlas.
- Precise atlas sampling metadata, alpha handling and game integration instructions.

The approved direction is richly illustrated 2.5D characters in fully 3D Three.js arenas and gameplay. The original GLB athletes and toy-style portraits are legacy prototypes **not for final game visuals**. Existing GLB arenas and props are greybox structural starting points and require visual polish.

## Development

| Command | Does |
|---|---|
| `npm run typecheck` | TypeScript, strict |
| `npm test` | Unit tests: rules, AI, saves, modes, commentary, input |
| `npm run build` | Type-check and production build into `dist/` |
| `npm run preview` | Serve that build locally |
| `npm run test:browser` | Nine play-through scenarios against `dist/` in Chromium. Needs Playwright, see the top of `tests/browser/run.mjs` |

GitHub Actions runs all of these on every push. How the code is organised and why: [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md).

## Hosting

The game is published at **https://0nerror.github.io/siegeball/**. To put a new version online, open the repository's Actions tab, choose **Publish to Pages** and press **Run workflow**. It runs every test on the exact build first and publishes only if they pass. Pushing code never publishes by itself.

`dist/` uses relative paths, so it also works from any folder on any other static host.

## Known gaps

- **Audio starter pack.** Original throws, impacts and crowd recordings are now in `public/assets/audio`; the deployed build still needs to be rebuilt and tested. Horns, spell, hazard, clock and voice/music cues are not yet included; see [docs/AUDIO.md](docs/AUDIO.md).
- **No touch controls.** Phones and tablets need a gamepad.
- The atlases contain two or three running poses per direction and no dedicated catch, fall or celebration drawings. The game fills those in with squash, tilt and rotation.
- No licence has been chosen for the code or artwork. That is the owner's decision.

## Project documents

[Original brief](docs/CLAUDE-PROMPT.md), [game design](docs/game-design.md), [illustrated asset guide](docs/ILLUSTRATED-ASSETS.md), [sprite metadata](public/assets/illustrated/atlas.json), [legacy prototype geometry](docs/ASSETS.md).

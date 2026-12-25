# Audio

17 original Ogg recordings cover 16 mixer keys (physical effects and crowd), mapped in `public/assets/audio/manifest.json`. All of them decode, and all are used in matches. There are no synthesized sounds, voices or text-to-speech.

## How playback starts

Browsers keep a page silent until the player does something. The game downloads the recordings at launch, then creates and resumes its audio context **inside** the first real click, tap or key press. A crowd loop requested before its file has decoded starts as soon as it is ready. Gamepad buttons do not count as a gesture in every browser, so a pad-only player may need one click or key press.

Pausing silences everything and resuming brings it back. Leaving a match stops its loops. A rematch reuses the one crowd loop.

## Adding a recording

1. Put the file in `public/assets/audio/` (Ogg Vorbis or MP3; anything the target browsers decode).
2. List it in `public/assets/audio/manifest.json`:

```json
{
  "clips": {
    "hit.big": { "bus": "sfx", "gain": 0.9, "files": ["hit-big-1.ogg", "hit-big-2.ogg"] },
    "crowd.bed": { "bus": "crowd", "loop": true, "files": ["crowd-bed.ogg"] }
  }
}
```

No code changes are needed. Several files under one name are picked at random, and effects get a small pitch variation. Missing clips are skipped. The "no recordings" note in Settings disappears once one clip loads.

## Clips the game already asks for

| Bus | Names |
|---|---|
| sfx: stone | `stone.drop` `stone.catch` `stone.bounce` `stone.wall` `stone.clang` |
| sfx: throws | `throw.pass` `throw.lob` `throw.shot` `swoosh` |
| sfx: contact | `hit.small` `hit.big` `hit.knockout` `hit.save` |
| sfx: siege | `seal.break` `gate.open` `gate.close` `gate.reject` |
| sfx: signature moves | `special.earthshaker` `special.fortress` `special.windstep` `special.rocket` `special.stampede` `special.seconddeath` `momentum.full` |
| sfx: hazards | `hazard.<steam, barriers, wind, mist, bumpers, dustdevil>.<warn, fire>` |
| sfx: horns | `horn.goal` `horn.period` `horn.final` `clock.warning` |
| crowd | `crowd.bed` (loop) `crowd.cheer` `crowd.ooh` `crowd.roar` |

Until the siege clips exist, wards and gates play layers of the real stone and impact recordings at lower pitch. Adding a clip under the right name replaces the layers without code changes. The other missing names stay silent.

What to record next, with lengths and descriptions, is in [V2-REPORT.md](V2-REPORT.md).

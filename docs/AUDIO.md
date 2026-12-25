# Audio: what the game needs

The repository now includes 17 original generated Ogg recordings for 16 mixer keys (physical effects and crowd), mapped in `public/assets/audio/manifest.json`. Physical impacts, throws and crowd responses are covered; clang, magical abilities, horns, clock, voice and music are still missing. No third-party recordings or synthesized music were added. The sound pack has not yet been tested in the deployed game; verify audio readiness and crowd playback after a real user gesture. Subtitles carry the commentary meanwhile.

## Adding a recording

1. Put the file in `public/assets/audio/` (Ogg Vorbis or MP3; anything the target browsers decode).
2. List it in `public/assets/audio/manifest.json`:

```json
{
  "clips": {
    "hit.big": { "bus": "sfx", "gain": 0.9, "files": ["hit-big-1.ogg", "hit-big-2.ogg"] },
    "crowd.bed": { "bus": "crowd", "loop": true, "files": ["crowd-bed.ogg"] },
    "voice.goal.0.0": { "bus": "voice", "files": ["pip-goal-0.ogg"] }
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
| sfx: signature moves | `special.earthshaker` `special.fortress` `special.windstep` `special.rocket` `special.stampede` `special.seconddeath` `momentum.full` |
| sfx: hazards | `hazard.<steam, barriers, wind, mist, bumpers, dustdevil>.<warn, fire>` |
| sfx: horns | `horn.goal` `horn.period` `horn.final` `clock.warning` |
| crowd | `crowd.bed` (loop) `crowd.cheer` `crowd.ooh` `crowd.roar` |
| voice | `voice.<cue>.<line>.<beat>`, numbered from 0 in the order of `src/data/commentary.ts` |

When a voice clip plays, its subtitle stays up for the length of the recording.

The **music** bus and its slider exist, but nothing plays on it yet. Hook a licensed or commissioned track up in `src/app.ts` with `mixer.play('music.menu')`.

## Casting notes

Pip Sprocket is an excitable goblin: fast, bright, one breath from falling out of the box. Brann Copperbeard is a dwarf who would rather be mining: low, dry, never raises his voice. Every line is original to this project.

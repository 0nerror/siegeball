# Hits, falls, winning and losing in the game

ChatGPT's art from [REACTIONS-PACK.md](REACTIONS-PACK.md), drawn to [REACTIONS-BRIEF.md](REACTIONS-BRIEF.md). It replaces the old tipped-over single poses and bouncing. No drawing was changed.

![Graveyard and Redhorn](images/reactions-graveyard-redhorn.webp)
![Ironjaw and Silverwind](images/reactions-ironjaw-silverwind.webp)
![Scrapheap and Stonewall](images/reactions-scrapheap-stonewall.webp)

The face-first fall and the shock, stage 3 of the brief:

![Face-first falls and shocks](images/reactions-face-first.webp)

Catch, dodge, leap and special move, stage 5 of the brief:

![Catch, dodge, leap and special move for all six teams](images/reactions-moves.webp)

Throws and tackles toward and away from the viewer, stage 6 of the brief:

![Throws and tackles from the front and behind for all six teams](images/reactions-front-back.webp)

## What shows when

| Moment | Drawing |
|---|---|
| Hit, still standing | `stagger`, stretched over however long that player stumbles |
| Knocked out | `fall`, `knockout`, `getup` |
| Knocked out, second version | `fall2`, `knockout2`, `getup2`, face first, half the time |
| Zapped by the stone or scalded by steam | `shock` |
| Just scored, just conceded | `celebrate`, `sulk` |
| Final whistle | Winners `victory`, losers `defeat`. Two of the five do `celebrate` or `sulk` instead, so a team never moves as one |
| Catching a pass, a snatched pass or a held shot | `catch`. Hands go out just before a pass arrives |
| Dodging | `dodge`, with one afterimage per drawing |
| Leaping | `leap`: crouch, spring, full stretch, then bent knees for the landing |
| Special move | `special`. The Earthshaker's fists land as the ground shakes |
| Winding up, throwing or tackling straight up or down the screen | `windup`, `throw`, `tackle`, seen from behind or from the front. Contact is drawn on the real hit |

- **The stone stays in the drawn hands** through catches, dodges, leaps, special moves and wind-ups. `src/data/grips.ts` holds the hand position for every frame.
- **Catching on the run is cut short.** The catch is drawn standing still, so a running player only makes a quick grab. Otherwise the feet would slide.
- **Special moves glow less than before,** so the drawing can be seen. They hold their last pose for a third of a second if the player stands still.
- **Tackles up and down the screen used to show no tackle,** only a run. In three long test matches that was 100 of 375 tackles. Every one is now drawn.
- **Falls follow the physics.** A knocked-out player is really thrown into the air for about 0.7 seconds. The flying frame holds until they come down, and the landing frame plays when they land.
- **Everyone faces the viewer** to celebrate or sulk. Players on a team start at different points and run at slightly different speeds.
- **Knocked out when the whistle goes?** They get up, then join in.
- **Hit from the front or behind:** the side drawings are used, facing the way the player last turned.
- **Left:** Ironjaw and Scrapheap use their own left drawings. The other four are mirrored.
- **Memory:** empty space around each drawing is now cut away on loading, for all drawn art. That offsets the new frames for most teams.

## The results screen

![Results and trophy screens](images/results-pictures.jpg)

The large pictures, stage 4 of the brief, stand either side of the score sheet. Each team is on the side of its own score, and the winners are larger. They are fetched at the final whistle, so they are ready when the sheet appears. If one cannot be loaded, the sheet shows without it. On a narrow upright screen they stand above the sheet.

The winning picture is also on the trophy screen at the end of a championship.

## Still to draw

Nothing. All 60 pictures in the brief are drawn and in the game.

One small touch-up, if there are credits to spare: `scrapheap/knockdown-e.webp` has a thin light edge around the figure that the other sheets do not. It cannot be seen at playing size, but would show in a close-up.

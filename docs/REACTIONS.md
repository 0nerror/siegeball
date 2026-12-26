# Hits, falls, winning and losing in the game

ChatGPT's art from [REACTIONS-PACK.md](REACTIONS-PACK.md), drawn to [REACTIONS-BRIEF.md](REACTIONS-BRIEF.md). It replaces the old tipped-over single poses and bouncing. No drawing was changed.

![Graveyard and Redhorn](images/reactions-graveyard-redhorn.webp)
![Ironjaw and Silverwind](images/reactions-ironjaw-silverwind.webp)
![Scrapheap and Stonewall](images/reactions-scrapheap-stonewall.webp)

The face-first fall and the shock, stage 3 of the brief:

![Face-first falls and shocks](images/reactions-face-first.webp)

## What shows when

| Moment | Drawing |
|---|---|
| Hit, still standing | `stagger`, stretched over however long that player stumbles |
| Knocked out | `fall`, `knockout`, `getup` |
| Knocked out, second version | `fall2`, `knockout2`, `getup2`, face first, half the time |
| Zapped by the stone or scalded by steam | `shock` |
| Just scored, just conceded | `celebrate`, `sulk` |
| Final whistle | Winners `victory`, losers `defeat`. Two of the five do `celebrate` or `sulk` instead, so a team never moves as one |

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

| Stage in the brief | Left to do |
|---|---|
| 5. Catch, dodge, leap, special move | All 8 sheets |
| 6. Throws and tackles toward and away | All 12 sheets |

Nothing is broken without these: the game plays its older version of each until the art arrives. Stages 5 and 6 need a little code as well as the art.

One small touch-up, if there are credits to spare: `scrapheap/knockdown-e.webp` has a thin light edge around the figure that the other sheets do not. It cannot be seen at playing size, but would show in a close-up.

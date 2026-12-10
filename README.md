# When the Mountain Calls — The ASCII Roguelike

[![make.fun competition](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![make.fun rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Mastomy2/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890-entry/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![make.fun reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Mastomy2/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890-entry/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop browser ASCII roguelike for the [make.fun bounty](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890): one adventurer (`@`) crosses a seeded mountain pass of nine connected regions, one keyboard turn at a time. Each seed sets a single quest — recover the Sun Relic, break the Stone Curse, or drive out the Beast — a true clue points the way, the gear you find gets you past the danger, and the pass is changed when you turn back through it. Death ends the run.

## How to play

Open `game/index.html` from any static server (or run `node serve.ts` and open http://localhost:8080). No network request, no build step. `?seed=N` fixes the pass; `?shot=title|encounter|return|end&seed=N` stages a screenshot scene.

| Action | Key |
|---|---|
| Move one turn | Arrow keys / WASD / HJKL |
| Wait a turn | `.` |
| Chew mountain herbs (+8 HP) | `H` |
| Lure the Stone Warden with your torch | `T` (standing beside it) |
| Pause | `P` |
| Start / restart | Space / `R` |

## The tactical choice

The Stone Warden stands on the only gate into the quest region. An ordinary encounter, every run: fight it (12 HP, hits for 3), spend your torch to lure it off its post, or walk away and take the long way round through another region. The river needs a rope, the dark cave needs a lantern, the sheer ice needs crampons, and only a silver blade wounds the Beast — gear found earlier in the pass decides which doors are open to you.

## Layout

- `game/src/config.js` — tuning, palette, regions, quests, gear
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/gen.js` — the seeded pass: nine regions, gates, quest, clue, gear, foes
- `game/src/world.js` — turns, movement, combat, enemy AI, the changed pass
- `game/src/render.js` — canvas drawing: map, quest panel, screens
- `game/src/input.js` — keyboard input
- `game/src/shots.js` — screenshot scenes played by the real rules
- `game/src/main.js` — boot and the game loop
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`

All art is original ASCII drawn in code — no external assets, no itch.io art used.

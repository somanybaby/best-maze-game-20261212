[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/somanybaby/best-maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/somanybaby/best-maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

# Mistveil Maze — 霓雾迷宫

A complete fog-of-war maze game that plays offline in a desktop browser. You are a lantern bearer in the Mistveil: the maze hides under fog, your lantern reveals only the corridors around you, and the map in the side panel fills in as you explore. A pillar of light marks the EXIT portal — if you can find your way to it.

## How a run plays

- **Three chained mazes per run**, each larger than the last, generated fresh from a seed (recursive backtracker with a braid pass, so loops reward exploring).
- **Fog that remembers**: corridors near your lantern are fully lit, explored ones stay dimly charted, and the rest is mist with only the faintest silhouette.
- **A map that fills as you go**: the panel minimap charts every explored cell, your position, the shards you have spotted, and the exit once seen.
- **Timed and counted**: the HUD tracks time, steps, light shards and score for the whole run; finishing all three mazes earns a 1–3 star verdict.
- **Light shards** hide in dead ends (+150 each) — detours pay, if the clock allows.
- **Lantern Flare (Space)**: a pulse of light that briefly widens your sight through the mist — spend it to scout a junction, then push on before it fades (7s cooldown).
- **Three difficulties**: Wanderer 漫游 (17×13), Seeker 寻光 (23×17), Master 破雾 (29×21), each with tighter fog and its own par time.
- All art is drawn procedurally on canvas and all sound is synthesised live with WebAudio: footsteps, shard chimes, a soft pad, and the exit fanfare. No files, no network.

## Controls

| Action | Input |
| --- | --- |
| Move | Arrow keys or WASD |
| Lantern Flare | Space |
| Pick difficulty | Click a card, or press 1 / 2 / 3 |
| Pause | P or Esc |
| Restart run | R |
| Sound on/off | M |
| Play again | Enter on the victory screen |

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Everything is static files under `game/` — no build step, no network requests.

## Layout

- `game/src/config.js` — geometry, palette, difficulty table
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/maze.js` — maze generation, braid pass, BFS solver, dead ends
- `game/src/game.js` — run state: levels, fog memory, shards, timer, scoring
- `game/src/render.js` — the fogged board, minimap, HUD, title and victory screens
- `game/src/audio.js` — WebAudio steps, chimes, pad and fanfares
- `game/src/input.js` — keyboard and mouse state
- `game/src/shots.js` — the deterministic `?shot=` scenes used for the screenshots
- `main.ts` — the hand-in program: copies the game and screenshots out and writes the dossier

---

<sub>Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards</sub>

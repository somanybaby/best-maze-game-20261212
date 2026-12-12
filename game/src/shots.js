// Deterministic scenes for the maker's screenshots (?shot=<name>&seed=<n>).
// Each scene drives the real game logic — walking the solution path cell by
// cell so fog, the minimap, steps and shards all show honest mid-run state.

import { SCREEN_PLAY, SCREEN_CLEAR, SCREEN_WIN } from './game.js';
import { solveDistances, DIRS } from './maze.js';

// The solution path from start to exit, as a list of cells.
function solutionPath(game) {
  const { cols } = game.maze;
  const dist = solveDistances(game.maze, 0, 0);
  const path = [];
  let x = game.exit.x; let y = game.exit.y;
  path.push([x, y]);
  while (!(x === 0 && y === 0)) {
    const here = dist[y * cols + x];
    let moved = false;
    for (const d of DIRS) {
      if (game.maze.cells[y * cols + x] & d.wall) continue;
      const nx = x + d.dx; const ny = y + d.dy;
      if (nx < 0 || ny < 0 || nx >= game.maze.cols || ny >= game.maze.rows) continue;
      if (dist[ny * cols + nx] === here - 1) { x = nx; y = ny; path.push([x, y]); moved = true; break; }
    }
    if (!moved) break;
  }
  return path.reverse();
}

// Walk the player along cells, updating fog/shards/steps like real play.
function walkCells(game, cells) {
  for (const [x, y] of cells) {
    game.player.x = x + 0.5; game.player.y = y + 0.5;
    if (x !== game.player.cellX || y !== game.player.cellY) {
      game.player.cellX = x; game.player.cellY = y;
      game.levelSteps += 1; game.totalSteps += 1;
    }
    game.updateFog();
    for (const s of game.shards) {
      if (!s.taken && s.x === x && s.y === y) {
        s.taken = true; game.shardsFound += 1; game.totalShards += 1; game.score += 150;
      }
    }
  }
}

// The cell-by-cell path from A to B through the maze's open walls.
function pathBetween(game, ax, ay, bx, by) {
  const { cols, rows } = game.maze;
  const dist = solveDistances(game.maze, bx, by);
  const path = [];
  let x = ax; let y = ay;
  path.push([x, y]);
  while (!(x === bx && y === by)) {
    const here = dist[y * cols + x];
    if (here <= 0) break;
    let moved = false;
    for (const d of DIRS) {
      if (game.maze.cells[y * cols + x] & d.wall) continue;
      const nx = x + d.dx; const ny = y + d.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (dist[ny * cols + nx] === here - 1) { x = nx; y = ny; path.push([x, y]); moved = true; break; }
    }
    if (!moved) break;
  }
  return path;
}

export function stageShot(name, game) {
  if (name === 'play' || name === 'clear') {
    game.startRun(game.difficulty, game.seedBase);
    const path = solutionPath(game);
    if (name === 'play') {
      walkCells(game, path.slice(0, Math.floor(path.length * 0.4)));
      // Detour off the solution to the nearest shard, as a player would.
      const cur = path[Math.floor(path.length * 0.4) - 1] || [0, 0];
      let nearest = null; let nearestLen = Infinity;
      for (const s of game.shards) {
        if (s.taken) continue;
        const p = pathBetween(game, cur[0], cur[1], s.x, s.y);
        if (p.length < nearestLen) { nearestLen = p.length; nearest = p; }
      }
      if (nearest) walkCells(game, nearest);
      walkCells(game, pathBetween(game, game.player.cellX, game.player.cellY,
        path[Math.floor(path.length * 0.55)][0], path[Math.floor(path.length * 0.55)][1]));
      game.levelTime = 47.3;
      game.triggerFlare(); // the flare ring and widened light, caught mid-pulse
      game.flareT = 2.2;
      game.updateFog();
    } else {
      walkCells(game, path.slice(0, Math.floor(path.length * 0.97)));
      game.levelTime = 63.4;
      game.totalTime = 63.4; // clearLevel's bookkeeping, staged
      game.score += 186; // the time bonus in the breakdown below
      game.lastClear = { time: 63.4, steps: game.levelSteps, shards: game.shardsFound, shardTotal: game.shards.length, bonus: 186 };
      game.screen = SCREEN_CLEAR;
      game.clearTimer = 99;
    }
    game.score += 400; // one earlier maze banked, as a real run would show
    if (name === 'play') game.screen = SCREEN_PLAY;
    return game.screen;
  }
  if (name === 'end') {
    game.startRun(game.difficulty, game.seedBase);
    walkCells(game, solutionPath(game).slice(0, -1)); // a charted maze behind the verdict
    game.totalTime = 231.6;
    game.totalSteps = 486;
    game.totalShards = 11;
    game.score = 3740;
    game.finishRun();
    game.screen = SCREEN_WIN;
    return game.screen;
  }
  return game.screen; // 'start' and anything else: the title screen
}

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
    const dx = x - game.player.cellX; const dy = y - game.player.cellY;
    game.player.x = x + 0.5; game.player.y = y + 0.5;
    if (dx !== 0 || dy !== 0) {
      game.player.cellX = x; game.player.cellY = y;
      game.player.faceX = dx; game.player.faceY = dy;
      if (dx !== 0) game.player.face = Math.sign(dx);
      game.levelSteps += 1; game.totalSteps += 1;
      game.trail.push({ x, y });
      if (game.trail.length > 42) game.trail.shift();
    }
    game.updateFog();
    for (const pop of game.popups) pop.t += 0.09; // staged time passes too
    game.popups = game.popups.filter((pop) => pop.t < 0.9);
    for (const s of game.shards) {
      if (!s.taken && s.x === x && s.y === y) {
        s.taken = true; game.shardsFound += 1; game.totalShards += 1; game.score += 150;
        game.popups.push({ x: s.x + 0.5, y: s.y + 0.5, text: '+150', t: 0.3 });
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

// Detour from the current cell to the nearest untaken shard and collect it.
function detourToShard(game) {
  let nearest = null; let nearestLen = Infinity;
  for (const s of game.shards) {
    if (s.taken) continue;
    const p = pathBetween(game, game.player.cellX, game.player.cellY, s.x, s.y);
    if (p.length < nearestLen) { nearestLen = p.length; nearest = p; }
  }
  if (nearest) walkCells(game, nearest);
}

export function stageShot(name, game) {
  if (name === 'play') {
    // Maze 2 of the run: the first maze's time, steps and score are banked.
    game.startRun(game.difficulty, game.seedBase);
    game.level = 1;
    game.loadLevel(1);
    game.totalTime = 54.2;
    game.totalSteps = 91;
    game.totalShards = 2; // two shards banked from maze 1
    game.score = 586;
    const path = solutionPath(game);
    walkCells(game, path.slice(0, Math.floor(path.length * 0.4)));
    detourToShard(game);
    walkCells(game, pathBetween(game, game.player.cellX, game.player.cellY,
      path[Math.floor(path.length * 0.55)][0], path[Math.floor(path.length * 0.55)][1]));
    game.levelTime = 47.3;
    game.triggerFlare(); // widen the light first, then look for a shard in it
    game.flareT = 2.2;
    game.updateFog();
    // Head toward the nearest untaken shard and stop the moment it is
    // truly visible, so a pink ◆ glows in the light, away from the exit.
    let target = null; let targetLen = Infinity;
    for (const s of game.shards) {
      if (s.taken) continue;
      const p = pathBetween(game, game.player.cellX, game.player.cellY, s.x, s.y);
      if (p.length < targetLen) { targetLen = p.length; target = { shard: s, path: p }; }
    }
    if (target) {
      for (const cell of target.path) {
        if (game.visible[target.shard.y * game.maze.cols + target.shard.x]) break;
        walkCells(game, [cell]);
      }
    }
    game.screen = SCREEN_PLAY;
    return game.screen;
  }
  if (name === 'clear') {
    game.startRun(game.difficulty, game.seedBase);
    const path = solutionPath(game);
    walkCells(game, path.slice(0, Math.floor(path.length * 0.4)));
    detourToShard(game);
    walkCells(game, pathBetween(game, game.player.cellX, game.player.cellY, game.exit.x, game.exit.y));
    game.levelTime = 63.4;
    game.clearLevel(); // the real bookkeeping: bonus, totals, lastClear
    game.clearTimer = 99; // hold the banner for the screenshot
    return game.screen;
  }
  if (name === 'end') {
    game.startRun(game.difficulty, game.seedBase);
    game.level = 2;
    game.loadLevel(2);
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

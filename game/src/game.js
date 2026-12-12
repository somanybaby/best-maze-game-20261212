// Run state: levels, the lantern bearer, fog memory, shards, timer.
// Pure logic (no drawing) so the screenshot stager can drive it too.

import { DIFFICULTIES, LEVELS_PER_RUN } from './config.js';
import { generateMaze, solveDistances, farthestCell, deadEndCells, DIRS } from './maze.js';
import { makeRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_CLEAR = 'clear'; // between levels, brief banner
export const SCREEN_WIN = 'win';

const PLAYER_RADIUS = 0.3;
const PLAYER_SPEED = 3.4; // cells per second

export class Game {
  constructor(sound) {
    this.sound = sound;
    this.screen = SCREEN_TITLE;
    this.difficulty = DIFFICULTIES[1];
    this.seedBase = 1;
    this.best = { time: null, score: 0 };
    this.resetRun();
  }

  resetRun() {
    this.level = 0;
    this.levelTime = 0;
    this.levelSteps = 0;
    this.shardsFound = 0;
    this.totalTime = 0;
    this.totalSteps = 0;
    this.totalShards = 0;
    this.score = 0;
    this.clearTimer = 0;
    this.stars = 0;
    this.paused = false;
  }

  startRun(difficulty, seedBase) {
    this.difficulty = difficulty;
    this.seedBase = seedBase;
    this.resetRun();
    this.loadLevel(0);
    this.screen = SCREEN_PLAY;
    this.sound.startPad();
  }

  loadLevel(level) {
    this.level = level;
    const d = this.difficulty;
    const grow = level; // each chained level is a little larger
    const cols = d.cols + grow * 2;
    const rows = d.rows + grow * 2;
    const seed = this.seedBase * 1000 + level * 77 + cols * 13 + rows;
    this.maze = generateMaze(cols, rows, seed);
    const dist = solveDistances(this.maze, 0, 0);
    this.exit = farthestCell(this.maze, dist);
    this.solutionLength = this.exit.distance;
    const ends = deadEndCells(this.maze, seed ^ 0x9e3779b9)
      .filter((c) => dist[c.y * cols + c.x] >= 6 && !(c.x === this.exit.x && c.y === this.exit.y));
    const rng = makeRandom(seed ^ 0x5f3d);
    this.shards = ends.slice(0, d.shards + grow).map((c) => ({ x: c.x, y: c.y, taken: false, phase: rng() * 6.28 }));
    this.player = { x: 0.5, y: 0.5, cellX: 0, cellY: 0, face: 1, faceX: 1, faceY: 0, moving: false };
    this.explored = new Uint8Array(cols * rows);
    this.visible = new Uint8Array(cols * rows);
    this.fogDist = new Float32Array(cols * rows).fill(-1);
    this.levelTime = 0;
    this.levelSteps = 0;
    this.shardsFound = 0;
    this.flareT = 0; // seconds of lantern-flare sight boost left
    this.flareCd = 0; // seconds until the next flare is ready
    this.bumpTimer = 0;
    this.popups = []; // floating score notes {x, y, text, t}
    this.trail = []; // recent player cells, drawn as fading lantern dust
    this.paused = false;
    this.updateFog();
  }

  effectiveSight() {
    return this.difficulty.sight + (this.flareT > 0 ? 2.3 : 0);
  }

  triggerFlare() {
    if (this.screen !== SCREEN_PLAY || this.paused || this.flareCd > 0 || this.flareT > 0) return false;
    this.flareT = 2.6;
    this.flareCd = 7;
    this.updateFog();
    this.sound.flare();
    return true;
  }

  // Fog: BFS out from the player through open walls; a cell counts as
  // visible when it is reachable within the sight range AND within the
  // lantern's round glow, so fractional sight values grade the difficulties.
  updateFog() {
    const { cols, rows, cells } = this.maze;
    this.visible.fill(0);
    this.fogDist.fill(-1);
    const sight = this.effectiveSight();
    const reach = Math.ceil(sight + 0.5);
    const sx = this.player.cellX; const sy = this.player.cellY;
    const queue = [[sx, sy]];
    this.fogDist[sy * cols + sx] = 0;
    for (let head = 0; head < queue.length; head += 1) {
      const [x, y] = queue[head];
      const here = this.fogDist[y * cols + x];
      if (here >= reach) continue;
      for (const d of DIRS) {
        if (cells[y * cols + x] & d.wall) continue;
        const nx = x + d.dx; const ny = y + d.dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        if (this.fogDist[ny * cols + nx] !== -1) continue;
        this.fogDist[ny * cols + nx] = here + 1;
        queue.push([nx, ny]);
      }
    }
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const i = y * cols + x;
        if (this.fogDist[i] === -1) continue;
        const glow = Math.hypot(x - sx, y - sy); // cell-centre distance: symmetric in every direction
        if (glow <= sight + 0.45) { this.visible[i] = 1; this.explored[i] = 1; }
      }
    }
    // The exit beacon pierces the fog once its cell has been explored,
    // and always glows faintly so a lost player has a bearing to follow.
    this.exitSeen = this.explored[this.exit.y * cols + this.exit.x] === 1;
  }

  canStand(x, y) {
    const { cols, rows, cells } = this.maze;
    const corners = [
      [x - PLAYER_RADIUS, y - PLAYER_RADIUS], [x + PLAYER_RADIUS, y - PLAYER_RADIUS],
      [x - PLAYER_RADIUS, y + PLAYER_RADIUS], [x + PLAYER_RADIUS, y + PLAYER_RADIUS],
    ];
    const cx = Math.floor(x); const cy = Math.floor(y);
    for (const [px, py] of corners) {
      const ccx = Math.floor(px); const ccy = Math.floor(py);
      if (ccx < 0 || ccy < 0 || ccx >= cols || ccy >= rows) return false;
      if (ccx > cx && (cells[cy * cols + cx] & 2)) return false;
      if (ccx < cx && (cells[cy * cols + cx] & 8)) return false;
      if (ccy > cy && (cells[cy * cols + cx] & 4)) return false;
      if (ccy < cy && (cells[cy * cols + cx] & 1)) return false;
      if (ccx !== cx && ccy !== cy) {
        // A corner slipping diagonally past a wall post: the two cells
        // flanking the post must also open toward the diagonal cell.
        if (ccy > cy && (cells[cy * cols + ccx] & 4)) return false;
        if (ccy < cy && (cells[cy * cols + ccx] & 1)) return false;
        if (ccx > cx && (cells[ccy * cols + cx] & 2)) return false;
        if (ccx < cx && (cells[ccy * cols + cx] & 8)) return false;
      }
    }
    return true;
  }

  update(dt, axis) {
    if (this.screen === SCREEN_CLEAR) {
      this.clearTimer -= dt;
      if (this.clearTimer <= 0) {
        if (this.level + 1 >= LEVELS_PER_RUN) { this.finishRun(); }
        else { this.loadLevel(this.level + 1); this.screen = SCREEN_PLAY; }
      }
      return;
    }
    if (this.screen !== SCREEN_PLAY || this.paused) return;
    this.levelTime += dt;
    this.bumpTimer = Math.max(0, this.bumpTimer - dt);
    if (this.flareCd > 0) this.flareCd = Math.max(0, this.flareCd - dt);
    if (this.flareT > 0) {
      this.flareT = Math.max(0, this.flareT - dt);
      if (this.flareT === 0) this.updateFog(); // light shrinks back
    }
    for (const pop of this.popups) pop.t += dt;
    this.popups = this.popups.filter((pop) => pop.t < 0.9);
    const p = this.player;
    let mx = axis.x; let my = axis.y;
    const len = Math.hypot(mx, my);
    if (len > 0) { mx /= Math.max(1, len); my /= Math.max(1, len); }
    p.moving = len > 0;
    if (len > 0) {
      p.faceX = mx; p.faceY = my;
      if (mx !== 0) p.face = Math.sign(mx);
      let blocked = false;
      const nx = p.x + mx * PLAYER_SPEED * dt;
      if (this.canStand(nx, p.y)) p.x = nx;
      else {
        // Corner assist: if the opening is clear at the corridor centre,
        // drift toward it and slip around the corner once aligned.
        const centreY = Math.floor(p.y) + 0.5;
        let assisted = false;
        if (Math.abs(centreY - p.y) > 0.02 && this.canStand(nx, centreY)) {
          const drift = Math.sign(centreY - p.y) * Math.min(Math.abs(centreY - p.y), PLAYER_SPEED * 0.9 * dt);
          if (this.canStand(p.x, p.y + drift)) { p.y += drift; assisted = true; }
          if (this.canStand(nx, p.y)) p.x = nx;
        }
        blocked = !assisted;
      }
      const ny = p.y + my * PLAYER_SPEED * dt;
      if (this.canStand(p.x, ny)) p.y = ny;
      else {
        const centreX = Math.floor(p.x) + 0.5;
        let assisted = false;
        if (Math.abs(centreX - p.x) > 0.02 && this.canStand(centreX, ny)) {
          const drift = Math.sign(centreX - p.x) * Math.min(Math.abs(centreX - p.x), PLAYER_SPEED * 0.9 * dt);
          if (this.canStand(p.x + drift, p.y)) { p.x += drift; assisted = true; }
          if (this.canStand(p.x, ny)) p.y = ny;
        }
        blocked = blocked || !assisted;
      }
      if (blocked && !this.wasBlocked) this.bump(); // thud only on first contact
      this.wasBlocked = blocked;
    } else {
      this.wasBlocked = false;
    }
    const cellX = Math.floor(p.x); const cellY = Math.floor(p.y);
    if (cellX !== p.cellX || cellY !== p.cellY) {
      p.cellX = cellX; p.cellY = cellY;
      this.levelSteps += 1; this.totalSteps += 1;
      this.sound.step();
      this.trail.push({ x: cellX, y: cellY });
      if (this.trail.length > 42) this.trail.shift();
      this.updateFog();
    }
    for (const s of this.shards) {
      if (!s.taken && Math.hypot(p.x - (s.x + 0.5), p.y - (s.y + 0.5)) < 0.55) {
        s.taken = true; this.shardsFound += 1; this.totalShards += 1;
        this.score += 150; this.sound.shard();
        this.popups.push({ x: s.x + 0.5, y: s.y + 0.5, text: '+150', t: 0 });
      }
    }
    if (Math.hypot(p.x - (this.exit.x + 0.5), p.y - (this.exit.y + 0.5)) < 0.5) this.clearLevel();
  }

  bump() { // one soft thud per quarter second, never a buzz
    if (this.bumpTimer > 0) return;
    this.bumpTimer = 0.25;
    this.sound.bump();
  }

  clearLevel() {
    const timeBonus = Math.max(0, Math.round((this.difficulty.par * 1.6 - this.levelTime) * 4));
    this.score += 400 + timeBonus;
    this.lastClear = {
      time: this.levelTime, steps: this.levelSteps,
      shards: this.shardsFound, shardTotal: this.shards.length, bonus: timeBonus,
    };
    this.totalTime += this.levelTime;
    this.sound.levelClear();
    this.screen = SCREEN_CLEAR;
    this.clearTimer = 2.4;
  }

  finishRun() {
    this.screen = SCREEN_WIN;
    this.sound.stopPad();
    this.sound.win();
    const parTotal = this.difficulty.par * LEVELS_PER_RUN;
    this.stars = this.totalTime <= parTotal ? 3 : this.totalTime <= parTotal * 1.5 ? 2 : 1;
    if (this.best.time === null || this.totalTime < this.best.time) this.best.time = this.totalTime;
    if (this.score > this.best.score) this.best.score = this.score;
  }

  exploredShare() {
    let n = 0;
    for (const v of this.explored) n += v;
    return n / this.explored.length;
  }
}

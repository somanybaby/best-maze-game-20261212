// Maze generation: iterative recursive-backtracker over a cell grid,
// then a braid pass knocks out some dead ends so loops reward exploring.
// Walls are stored per cell as bits: 1=N, 2=E, 4=S, 8=W.

import { makeRandom, shuffle } from './random.js';

export const WALL_N = 1;
export const WALL_E = 2;
export const WALL_S = 4;
export const WALL_W = 8;

const DIRS = [
  { dx: 0, dy: -1, wall: WALL_N, opposite: WALL_S },
  { dx: 1, dy: 0, wall: WALL_E, opposite: WALL_W },
  { dx: 0, dy: 1, wall: WALL_S, opposite: WALL_N },
  { dx: -1, dy: 0, wall: WALL_W, opposite: WALL_E },
];

export function generateMaze(cols, rows, seed) {
  const next = makeRandom(seed);
  const cells = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const index = (x, y) => y * cols + x;
  const stack = [[0, 0]];
  seen[0] = 1;
  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const d of DIRS) {
      const nx = cx + d.dx; const ny = cy + d.dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[index(nx, ny)]) options.push(d);
    }
    if (options.length === 0) { stack.pop(); continue; }
    const d = options[Math.floor(next() * options.length)];
    const nx = cx + d.dx; const ny = cy + d.dy;
    cells[index(cx, cy)] &= ~d.wall;
    cells[index(nx, ny)] &= ~d.opposite;
    seen[index(nx, ny)] = 1;
    stack.push([nx, ny]);
  }
  braidMaze(cells, cols, rows, next, 0.35);
  return { cols, rows, cells };
}

// Remove a share of dead-end walls so the maze has loops to discover.
function braidMaze(cells, cols, rows, next, share) {
  const index = (x, y) => y * cols + x;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const walls = cells[index(x, y)];
      const openCount = [WALL_N, WALL_E, WALL_S, WALL_W].filter((w) => !(walls & w)).length;
      if (openCount !== 1 || next() > share) continue; // dead ends only
      const closed = DIRS.filter((d) => {
        const nx = x + d.dx; const ny = y + d.dy;
        return (walls & d.wall) && nx >= 0 && ny >= 0 && nx < cols && ny < rows;
      });
      if (closed.length === 0) continue;
      const d = closed[Math.floor(next() * closed.length)];
      cells[index(x, y)] &= ~d.wall;
      cells[index(x + d.dx, y + d.dy)] &= ~d.opposite;
    }
  }
}

export function openBetween(maze, x, y, dir) {
  return !(maze.cells[y * maze.cols + x] & dir.wall);
}
export { DIRS };

// Breadth-first distances from (sx, sy) to every reachable cell.
export function solveDistances(maze, sx, sy) {
  const { cols, rows, cells } = maze;
  const dist = new Int32Array(cols * rows).fill(-1);
  const queue = [[sx, sy]];
  dist[sy * cols + sx] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const [x, y] = queue[head];
    for (const d of DIRS) {
      if (cells[y * cols + x] & d.wall) continue;
      const nx = x + d.dx; const ny = y + d.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (dist[ny * cols + nx] !== -1) continue;
      dist[ny * cols + nx] = dist[y * cols + x] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

// The exit is the reachable cell farthest from the start corner.
export function farthestCell(maze, dist) {
  let best = 0; let bx = maze.cols - 1; let by = maze.rows - 1;
  for (let i = 0; i < dist.length; i += 1) {
    if (dist[i] > best) { best = dist[i]; bx = i % maze.cols; by = Math.floor(i / maze.cols); }
  }
  return { x: bx, y: by, distance: best };
}

// Dead ends far from the solution path make good shard hiding spots.
export function deadEndCells(maze, seed = 987654321) {
  const { cols, rows, cells } = maze;
  const ends = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const walls = cells[y * cols + x];
      const open = [WALL_N, WALL_E, WALL_S, WALL_W].filter((w) => !(walls & w)).length;
      if (open === 1) ends.push({ x, y });
    }
  }
  return shuffle(makeRandom(seed), ends);
}

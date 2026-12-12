// All drawing: the fogged maze board, the filling minimap, HUD panel,
// title and victory screens. Nothing here changes game state.

import {
  VIEW_WIDTH, VIEW_HEIGHT, BOARD_X, BOARD_Y, BOARD_W, BOARD_H,
  PANEL_X, PANEL_W, COLORS, DIFFICULTIES, LEVELS_PER_RUN,
} from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_CLEAR, SCREEN_WIN } from './game.js';

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function cellSize(maze) {
  return Math.min(BOARD_W / maze.cols, BOARD_H / maze.rows);
}
function boardOrigin(maze) {
  const cs = cellSize(maze);
  return { x: BOARD_X + (BOARD_W - cs * maze.cols) / 2, y: BOARD_Y + (BOARD_H - cs * maze.rows) / 2, cs };
}

// Clickable difficulty cards on the title screen (shared with main.js).
export function titleButtons() {
  return DIFFICULTIES.map((d, i) => ({
    difficulty: d, x: 340 + i * 208, y: 470, w: 192, h: 118,
  }));
}
export function againButton() { return { x: 430, y: 560, w: 420, h: 64 }; }

function drawBackground(ctx, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  grad.addColorStop(0, COLORS.bgGlow); grad.addColorStop(1, COLORS.bg);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = 'rgba(180,200,255,0.5)';
  for (let i = 0; i < 60; i += 1) { // deterministic starfield
    const x = (i * 173.3) % VIEW_WIDTH; const y = (i * 97.7) % VIEW_HEIGHT;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.globalAlpha = 0.25 * tw;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawExit(ctx, game, origin, t) {
  const { x: ox, y: oy, cs } = origin;
  const cx = ox + (game.exit.x + 0.5) * cs;
  const cy = oy + (game.exit.y + 0.5) * cs;
  const seen = game.visible[game.exit.y * game.maze.cols + game.exit.x] || game.exitSeen;
  // A pillar of light rises from the portal so the goal reads at a glance.
  const beam = ctx.createLinearGradient(0, cy - cs * 4.2, 0, cy);
  beam.addColorStop(0, 'rgba(94,242,200,0)');
  beam.addColorStop(1, 'rgba(94,242,200,0.35)');
  ctx.fillStyle = beam;
  ctx.fillRect(cx - cs * 0.32, cy - cs * 4.2, cs * 0.64, cs * 4.2);
  const pulse = 1 + 0.12 * Math.sin(t * 3.2);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cs * 1.15 * pulse);
  glow.addColorStop(0, 'rgba(94,242,200,0.85)');
  glow.addColorStop(1, 'rgba(94,242,200,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, cs * 1.15 * pulse, 0, 6.29); ctx.fill();
  ctx.fillStyle = COLORS.exit;
  ctx.beginPath(); ctx.arc(cx, cy, cs * 0.34 * pulse, 0, 6.29); ctx.fill();
  ctx.fillStyle = COLORS.exitCore;
  ctx.beginPath(); ctx.arc(cx, cy, cs * 0.17 * pulse, 0, 6.29); ctx.fill();
  ctx.font = `bold ${Math.max(11, cs * 0.52)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.exitCore;
  ctx.fillText(seen ? 'EXIT 出口' : 'EXIT', cx, cy - cs * 0.62);
  ctx.textAlign = 'left';
}

function drawShards(ctx, game, origin, t) {
  const { x: ox, y: oy, cs } = origin;
  for (const s of game.shards) {
    if (s.taken) continue;
    if (!game.visible[s.y * game.maze.cols + s.x]) continue;
    const cx = ox + (s.x + 0.5) * cs;
    const cy = oy + (s.y + 0.5) * cs + Math.sin(t * 2.4 + s.phase) * cs * 0.08;
    const r = cs * 0.24;
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = COLORS.shard;
    ctx.fillRect(-r / 1.4, -r / 1.4, r * 1.42, r * 1.42);
    ctx.fillStyle = COLORS.shardCore;
    ctx.fillRect(-r / 3.4, -r / 3.4, r * 0.68, r * 0.68);
    ctx.restore();
  }
}

function drawPlayer(ctx, game, origin, t) {
  const { x: ox, y: oy, cs } = origin;
  const p = game.player;
  const cx = ox + p.x * cs; const cy = oy + p.y * cs;
  const bob = p.moving ? Math.sin(t * 14) * cs * 0.05 : Math.sin(t * 2.2) * cs * 0.03;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cs * 2.1);
  glow.addColorStop(0, 'rgba(255,209,102,0.4)');
  glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, cs * 2.1, 0, 6.29); ctx.fill();
  ctx.fillStyle = COLORS.playerTrim; // cloak
  ctx.beginPath(); ctx.arc(cx, cy + bob + cs * 0.1, cs * 0.3, 0, 6.29); ctx.fill();
  ctx.fillStyle = COLORS.player; // hood / lantern bearer head
  ctx.beginPath(); ctx.arc(cx, cy + bob - cs * 0.08, cs * 0.21, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff7d6'; // the lantern itself, held toward facing
  ctx.beginPath(); ctx.arc(cx + p.face * cs * 0.3, cy + bob + cs * 0.05, cs * 0.1, 0, 6.29); ctx.fill();
}

function drawMinimap(ctx, game) {
  const { cols, rows } = game.maze;
  const mw = PANEL_W - 32; const mh = 176;
  const mx = PANEL_X + 16; const my = 386;
  ctx.fillStyle = '#0a0d24';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = COLORS.panelLine; ctx.lineWidth = 2;
  ctx.strokeRect(mx, my, mw, mh);
  const cw = mw / cols; const ch = mh / rows;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const i = y * cols + x;
      if (!game.explored[i]) continue;
      ctx.fillStyle = game.visible[i] ? '#8fa2ff' : '#3d4a8f';
      ctx.fillRect(mx + x * cw, my + y * ch, Math.max(1.6, cw - 0.4), Math.max(1.6, ch - 0.4));
    }
  }
  if (game.exitSeen) {
    ctx.fillStyle = COLORS.exit;
    ctx.fillRect(mx + game.exit.x * cw - 1, my + game.exit.y * ch - 1, cw + 2, ch + 2);
  }
  for (const s of game.shards) {
    if (s.taken || !game.explored[s.y * cols + s.x]) continue;
    ctx.fillStyle = COLORS.shard;
    ctx.fillRect(mx + s.x * cw + cw * 0.25, my + s.y * ch + ch * 0.25, Math.max(2, cw * 0.5), Math.max(2, ch * 0.5));
  }
  ctx.fillStyle = COLORS.player;
  ctx.beginPath();
  ctx.arc(mx + game.player.x * cw, my + game.player.y * ch, 4.4, 0, 6.29); ctx.fill();
  ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`MAP 地图 · explored ${Math.round(game.exploredShare() * 100)}%`, mx, my - 10);
}

function statRow(ctx, x, y, label, value, color = COLORS.text) {
  ctx.font = '600 14px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.dim; ctx.fillText(label, x, y);
  ctx.font = 'bold 26px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillStyle = color; ctx.fillText(value, x + PANEL_W - 32, y);
  ctx.textAlign = 'left';
}

function drawPanel(ctx, game) {
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(PANEL_X, BOARD_Y, PANEL_W, BOARD_H);
  ctx.strokeStyle = COLORS.panelLine; ctx.lineWidth = 2;
  ctx.strokeRect(PANEL_X, BOARD_Y, PANEL_W, BOARD_H);
  const x = PANEL_X + 16;
  ctx.font = 'bold 19px system-ui, sans-serif'; ctx.fillStyle = COLORS.text;
  ctx.fillText(`LEVEL ${game.level + 1} / ${LEVELS_PER_RUN} · ${game.difficulty.name}`, x, BOARD_Y + 36);
  statRow(ctx, x, BOARD_Y + 88, 'TIME 时间', formatTime(game.levelTime + game.totalTime));
  statRow(ctx, x, BOARD_Y + 140, 'STEPS 步数', String(game.totalSteps), COLORS.text);
  statRow(ctx, x, BOARD_Y + 192, 'SHARDS 光屑', `${game.totalShards} ◆`, COLORS.shard);
  statRow(ctx, x, BOARD_Y + 244, 'SCORE 分数', String(game.score), COLORS.player);
  drawMinimap(ctx, game);
  ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = COLORS.dim;
  const help = ['WASD / 方向键 — 移动', 'Reach the green EXIT portal', 'Collect ◆ shards for +150', 'R — restart run   M — sound'];
  help.forEach((line, i) => ctx.fillText(line, x, 592 + i * 24));
}

function drawHeader(ctx, game) {
  ctx.font = 'bold 30px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.text;
  ctx.fillText('MISTVEIL MAZE', 24, 52);
  ctx.font = '16px system-ui, sans-serif'; ctx.fillStyle = COLORS.dim;
  ctx.fillText('霓雾迷宫 — carry the lantern, find the glowing exit', 300, 52);
  if (game.screen !== SCREEN_TITLE) {
    ctx.textAlign = 'right'; ctx.fillStyle = COLORS.dim; ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(`seed ${game.seedBase} · best ${game.best.time === null ? '--:--' : formatTime(game.best.time)}`, VIEW_WIDTH - 24, 52);
    ctx.textAlign = 'left';
  }
}

function drawTitle(ctx, game, t) {
  // A fully lit demo maze fills the board so the cover shows the game.
  if (game.demoMaze) {
    const origin = boardOrigin(game.demoMaze);
    drawWalls(ctx, game.demoMaze, origin, () => 0.95);
  }
  ctx.fillStyle = 'rgba(7,8,26,0.45)';
  ctx.fillRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 74px system-ui, sans-serif';
  ctx.fillStyle = COLORS.player;
  ctx.fillText('MISTVEIL MAZE', VIEW_WIDTH / 2, 218);
  ctx.font = 'bold 34px system-ui, sans-serif'; ctx.fillStyle = COLORS.text;
  ctx.fillText('霓 雾 迷 宫', VIEW_WIDTH / 2, 272);
  ctx.font = '19px system-ui, sans-serif'; ctx.fillStyle = COLORS.dim;
  ctx.fillText('Fog hides the maze. Your lantern reveals it — and the map remembers.', VIEW_WIDTH / 2, 322);
  ctx.fillText('Reach the glowing EXIT, gather light shards, beat the clock across 3 mazes.', VIEW_WIDTH / 2, 350);
  ctx.font = '600 16px system-ui, sans-serif'; ctx.fillStyle = COLORS.text;
  ctx.fillText('CHOOSE YOUR FOG · 选择难度', VIEW_WIDTH / 2, 448);
  for (const b of titleButtons()) {
    const selected = game.difficulty === b.difficulty;
    ctx.fillStyle = selected ? '#26306b' : COLORS.panel;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = selected ? COLORS.player : COLORS.panelLine; ctx.lineWidth = selected ? 3 : 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = COLORS.text; ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(`${b.difficulty.name} ${b.difficulty.cn}`, b.x + b.w / 2, b.y + 38);
    ctx.fillStyle = COLORS.dim; ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`${b.difficulty.cols}×${b.difficulty.rows} maze · ${b.difficulty.shards} shards`, b.x + b.w / 2, b.y + 66);
    ctx.fillText(`par ${formatTime(b.difficulty.par)} · key ${DIFFICULTIES.indexOf(b.difficulty) + 1}`, b.x + b.w / 2, b.y + 90);
  }
  ctx.font = '16px system-ui, sans-serif'; ctx.fillStyle = COLORS.dim;
  ctx.fillText('Click a card or press 1 / 2 / 3 to start · WASD or arrow keys to walk', VIEW_WIDTH / 2, 640);
  ctx.textAlign = 'left';
}

function drawWin(ctx, game) {
  ctx.fillStyle = 'rgba(7,8,26,0.72)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.font = 'bold 56px system-ui, sans-serif'; ctx.fillStyle = COLORS.exit;
  ctx.fillText('THE MIST LIFTS!', VIEW_WIDTH / 2, 170);
  ctx.font = '24px system-ui, sans-serif'; ctx.fillStyle = COLORS.text;
  ctx.fillText('雾散光至 — you escaped all three mazes', VIEW_WIDTH / 2, 214);
  ctx.font = '64px system-ui, sans-serif';
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < game.stars ? COLORS.player : '#39406e';
    ctx.fillText('★', VIEW_WIDTH / 2 - 70 + i * 70, 300);
  }
  ctx.font = '22px system-ui, sans-serif'; ctx.fillStyle = COLORS.text;
  const rows = [
    `Total time 总时间   ${formatTime(game.totalTime)}`,
    `Total steps 总步数   ${game.totalSteps}`,
    `Light shards 光屑   ${game.totalShards} ◆`,
    `Final score 最终分数   ${game.score}`,
  ];
  rows.forEach((line, i) => ctx.fillText(line, VIEW_WIDTH / 2, 368 + i * 42));
  const b = againButton();
  ctx.fillStyle = '#26306b'; ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = COLORS.player; ctx.lineWidth = 3; ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = COLORS.text; ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('PLAY AGAIN 再来一局 (Enter)', VIEW_WIDTH / 2, b.y + 41);
  ctx.textAlign = 'left';
}

export function draw(ctx, game, t) {
  drawBackground(ctx, t);
  drawHeader(ctx, game);
  if (game.screen === SCREEN_TITLE) { drawTitle(ctx, game, t); return; }
  const origin = boardOrigin(game.maze);
  ctx.fillStyle = '#0a0d24';
  ctx.fillRect(BOARD_X - 6, BOARD_Y - 6, BOARD_W + 12, BOARD_H + 12);
  drawWalls(ctx, game.maze, origin, (x, y) => {
    const i = y * game.maze.cols + x;
    if (game.visible[i]) return 1;
    if (game.explored[i]) return 0.45;
    return 0.07; // the faintest silhouette inside the mist
  });
  drawExit(ctx, game, origin, t);
  drawShards(ctx, game, origin, t);
  drawPlayer(ctx, game, origin, t);
  drawPanel(ctx, game);
  if (game.screen === SCREEN_CLEAR) {
    ctx.fillStyle = 'rgba(7,8,26,0.55)';
    ctx.fillRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 46px system-ui, sans-serif'; ctx.fillStyle = COLORS.exit;
    ctx.fillText(`MAZE ${game.level + 1} CLEAR!`, BOARD_X + BOARD_W / 2, BOARD_Y + BOARD_H / 2 - 10);
    ctx.font = '20px system-ui, sans-serif'; ctx.fillStyle = COLORS.text;
    ctx.fillText(game.level + 1 >= LEVELS_PER_RUN ? 'Finishing the run…' : 'The mist thickens — next maze…', BOARD_X + BOARD_W / 2, BOARD_Y + BOARD_H / 2 + 34);
    ctx.textAlign = 'left';
  }
  if (game.screen === SCREEN_WIN) drawWin(ctx, game);
}

function drawWalls(ctx, maze, origin, alphaFor) {
  const { cols, rows, cells } = maze;
  const { x: ox, y: oy, cs } = origin;
  ctx.lineCap = 'round';
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const a = alphaFor(x, y);
      if (a <= 0) continue;
      const walls = cells[y * cols + x];
      const px = ox + x * cs; const py = oy + y * cs;
      ctx.strokeStyle = COLORS.floor;
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = (x + y) % 2 ? COLORS.floor : COLORS.floorAlt;
      ctx.fillRect(px, py, cs, cs);
      ctx.globalAlpha = a;
      ctx.lineWidth = Math.max(2, cs * 0.16);
      ctx.strokeStyle = COLORS.wallTop;
      if (walls & 1) { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + cs, py); ctx.stroke(); }
      if (walls & 4) { ctx.beginPath(); ctx.moveTo(px, py + cs); ctx.lineTo(px + cs, py + cs); ctx.stroke(); }
      if (walls & 8) { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + cs); ctx.stroke(); }
      if (walls & 2) { ctx.beginPath(); ctx.moveTo(px + cs, py); ctx.lineTo(px + cs, py + cs); ctx.stroke(); }
    }
  }
  ctx.globalAlpha = 1;
}

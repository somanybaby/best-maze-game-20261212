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
  // A pillar of light rises from the portal so the goal reads at a glance;
  // still hidden in the mist, it is only a soft distant shimmer.
  const beamH = cs * (seen ? 4.2 : 2.2);
  const beam = ctx.createLinearGradient(0, cy - beamH, 0, cy);
  beam.addColorStop(0, 'rgba(94,242,200,0)');
  beam.addColorStop(1, `rgba(94,242,200,${seen ? 0.35 : 0.16})`);
  ctx.fillStyle = beam;
  ctx.fillRect(cx - cs * 0.32, cy - beamH, cs * 0.64, beamH);
  const pulse = 1 + 0.12 * Math.sin(t * 3.2);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cs * 1.15 * pulse);
  glow.addColorStop(0, 'rgba(94,242,200,0.85)');
  glow.addColorStop(1, 'rgba(94,242,200,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, cs * 1.15 * pulse, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(94,242,200,0.55)'; // slow rune rings around the portal
  for (let ring = 0; ring < 2; ring += 1) {
    ctx.lineWidth = 2;
    ctx.beginPath();
    const start = t * (ring ? -0.7 : 0.9) + ring * 2.1;
    ctx.arc(cx, cy, cs * (0.52 + ring * 0.17), start, start + 4.2);
    ctx.stroke();
  }
  ctx.fillStyle = COLORS.exit;
  ctx.beginPath(); ctx.arc(cx, cy, cs * 0.34 * pulse, 0, 6.29); ctx.fill();
  ctx.fillStyle = COLORS.exitCore;
  ctx.beginPath(); ctx.arc(cx, cy, cs * 0.17 * pulse, 0, 6.29); ctx.fill();
  ctx.font = `bold ${Math.max(11, cs * 0.52)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.exitCore;
  const labelY = game.exit.y === 0 ? cy + cs * 1.05 : cy - cs * 0.62; // never clipped by the top wall
  const label = seen ? 'EXIT 出口' : 'EXIT';
  const halfLabel = ctx.measureText(label).width / 2 + 6;
  const labelX = Math.max(origin.x + halfLabel, Math.min(origin.x + cs * game.maze.cols - halfLabel, cx));
  ctx.fillText(label, labelX, labelY);
  ctx.textAlign = 'left';
}

function drawShards(ctx, game, origin, t) {
  const { x: ox, y: oy, cs } = origin;
  for (const s of game.shards) {
    if (s.taken) continue;
    const i = s.y * game.maze.cols + s.x;
    const seen = game.visible[i];
    if (!seen && !game.explored[i]) continue;
    const cx = ox + (s.x + 0.5) * cs;
    const cy = oy + (s.y + 0.5) * cs + Math.sin(t * 2.4 + s.phase) * cs * 0.08;
    const r = cs * 0.24;
    ctx.save();
    if (!seen) ctx.globalAlpha = 0.35; // a remembered glint in the mist
    if (seen) {
      const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, cs * 0.75);
      halo.addColorStop(0, 'rgba(255,143,171,0.5)');
      halo.addColorStop(1, 'rgba(255,143,171,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(cx, cy, cs * 0.75, 0, 6.29); ctx.fill();
    }
    ctx.translate(cx, cy); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = COLORS.shard;
    ctx.fillRect(-r / 1.4, -r / 1.4, r * 1.42, r * 1.42);
    ctx.fillStyle = COLORS.shardCore;
    ctx.fillRect(-r / 3.4, -r / 3.4, r * 0.68, r * 0.68);
    ctx.restore();
  }
}

function drawTrail(ctx, game, origin) {
  const { x: ox, y: oy, cs } = origin;
  game.trail.forEach((cell, idx) => { // fading lantern dust along the walk
    const a = (idx + 1) / game.trail.length;
    ctx.fillStyle = `rgba(255,209,102,${(a * 0.24).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(ox + (cell.x + 0.5) * cs, oy + (cell.y + 0.5) * cs, cs * 0.13 * a + 1, 0, 6.29);
    ctx.fill();
  });
  // The START pad: a small amber ring where the run began.
  ctx.strokeStyle = 'rgba(244,132,43,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ox + cs * 0.5, oy + cs * 0.5, cs * 0.3, 0, 6.29); ctx.stroke();
}

function drawPopups(ctx, game, origin) { // drawn last, above the player
  const { x: ox, y: oy, cs } = origin;
  ctx.textAlign = 'center';
  for (const pop of game.popups) {
    const rise = pop.t * cs * 0.9;
    ctx.globalAlpha = Math.max(0, 1 - pop.t / 0.9);
    ctx.font = `bold ${Math.max(12, cs * 0.55)}px system-ui, sans-serif`;
    ctx.strokeStyle = 'rgba(7,8,26,0.85)'; ctx.lineWidth = 3;
    const px = ox + pop.x * cs; const py = oy + pop.y * cs - rise;
    ctx.strokeText(pop.text, px, py);
    ctx.fillStyle = COLORS.shardCore;
    ctx.fillText(pop.text, px, py);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawPlayer(ctx, game, origin, t) {
  const { x: ox, y: oy, cs } = origin;
  const p = game.player;
  const cx = ox + p.x * cs; const cy = oy + p.y * cs;
  const bob = p.moving ? Math.sin(t * 14) * cs * 0.05 : Math.sin(t * 2.2) * cs * 0.03;
  const flicker = 1 + 0.07 * Math.sin(t * 11.3) + 0.04 * Math.sin(t * 23.7);
  const glowR = cs * (game.flareT > 0 ? 3.4 : 2.1) * flicker;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, glowR);
  glow.addColorStop(0, `rgba(255,209,102,${game.flareT > 0 ? 0.55 : 0.4})`);
  glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, glowR, 0, 6.29); ctx.fill();
  if (game.flareT > 0) { // an ignition shockwave: fast out, easing away
    const age = 2.6 - game.flareT;
    if (age < 0.8) {
      const p = age / 0.8;
      ctx.strokeStyle = `rgba(255,220,130,${((1 - p) * (1 - p) * 0.9).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, cs * (0.4 + p * 3.4), 0, 6.29); ctx.stroke();
    }
  }
  ctx.fillStyle = COLORS.playerTrim; // cloak
  ctx.beginPath(); ctx.arc(cx, cy + bob + cs * 0.1, cs * 0.3, 0, 6.29); ctx.fill();
  ctx.fillStyle = COLORS.player; // hood / lantern bearer head
  ctx.beginPath(); ctx.arc(cx, cy + bob - cs * 0.08, cs * 0.21, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff7d6'; // the lantern itself, leading toward the walk direction
  ctx.beginPath(); ctx.arc(cx + p.faceX * cs * 0.3, cy + bob + p.faceY * cs * 0.3, cs * 0.1, 0, 6.29); ctx.fill();
}

function drawMinimap(ctx, game) {
  const { cols, rows } = game.maze;
  const mw = PANEL_W - 32; const mh = 160;
  const mx = PANEL_X + 16; const my = 424;
  ctx.fillStyle = '#0a0d24';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = COLORS.panelLine; ctx.lineWidth = 2;
  ctx.strokeRect(mx, my, mw, mh);
  const cs = Math.min(mw / cols, mh / rows); // square cells, centred
  const cw = cs; const ch = cs;
  const ox = mx + (mw - cs * cols) / 2; const oy = my + (mh - cs * rows) / 2;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const i = y * cols + x;
      if (!game.explored[i]) continue;
      ctx.fillStyle = game.visible[i] ? '#8fa2ff' : '#3d4a8f';
      ctx.fillRect(ox + x * cw, oy + y * ch, Math.max(1.6, cw - 0.4), Math.max(1.6, ch - 0.4));
      const walls = game.maze.cells[i]; // chart the walls, not just the floor
      ctx.strokeStyle = '#10142f'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      if (walls & 1) { ctx.moveTo(ox + x * cw, oy + y * ch); ctx.lineTo(ox + (x + 1) * cw, oy + y * ch); }
      if (walls & 4) { ctx.moveTo(ox + x * cw, oy + (y + 1) * ch); ctx.lineTo(ox + (x + 1) * cw, oy + (y + 1) * ch); }
      if (walls & 8) { ctx.moveTo(ox + x * cw, oy + y * ch); ctx.lineTo(ox + x * cw, oy + (y + 1) * ch); }
      if (walls & 2) { ctx.moveTo(ox + (x + 1) * cw, oy + y * ch); ctx.lineTo(ox + (x + 1) * cw, oy + (y + 1) * ch); }
      ctx.stroke();
    }
  }
  ctx.fillStyle = COLORS.playerTrim; // the START pad where the run began
  ctx.fillRect(ox + cw * 0.2, oy + ch * 0.2, Math.max(2.4, cw * 0.6), Math.max(2.4, ch * 0.6));
  if (game.exitSeen) {
    ctx.fillStyle = COLORS.exit;
    ctx.fillRect(ox + game.exit.x * cw - 1, oy + game.exit.y * ch - 1, cw + 2, ch + 2);
  }
  for (const s of game.shards) {
    if (s.taken || !game.explored[s.y * cols + s.x]) continue;
    ctx.fillStyle = COLORS.shard;
    ctx.fillRect(ox + s.x * cw + cw * 0.25, oy + s.y * ch + ch * 0.25, Math.max(2, cw * 0.5), Math.max(2, ch * 0.5));
  }
  ctx.fillStyle = COLORS.player;
  ctx.beginPath();
  ctx.arc(ox + game.player.x * cw, oy + game.player.y * ch, Math.min(4.4, cs * 0.46), 0, 6.29); ctx.fill();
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
  const shownTime = (game.screen === SCREEN_CLEAR || game.screen === SCREEN_WIN) ? game.totalTime : game.totalTime + game.levelTime;
  statRow(ctx, x, BOARD_Y + 88, 'TIME 时间', formatTime(shownTime));
  statRow(ctx, x, BOARD_Y + 140, 'STEPS 步数', String(game.totalSteps), COLORS.text);
  statRow(ctx, x, BOARD_Y + 192, 'SHARDS 光屑', `${game.totalShards} ◆`, COLORS.shard);
  statRow(ctx, x, BOARD_Y + 244, 'SCORE 分数', String(game.score), COLORS.player);
  ctx.font = '600 13.5px system-ui, sans-serif'; ctx.fillStyle = COLORS.dim;
  const flare = game.flareT > 0 ? `FLARE 灯焰 ${game.flareT.toFixed(1)}s` : game.flareCd > 0 ? `FLARE 灯焰 ${Math.ceil(game.flareCd)}s…` : 'FLARE 灯焰 READY (Space)';
  ctx.fillText(`this maze 本关 ${game.shardsFound}/${game.shards.length} ◆ · par ${formatTime(game.difficulty.par)}`, x, BOARD_Y + 270);
  ctx.fillStyle = game.flareT > 0 || game.flareCd <= 0 ? COLORS.player : COLORS.dim;
  ctx.fillText(flare, x, BOARD_Y + 290);
  // Flare meter: full while lit, refilling while it cools down.
  const meter = game.flareT > 0 ? game.flareT / 2.6 : 1 - game.flareCd / 7;
  ctx.fillStyle = '#0a0d24'; ctx.fillRect(x, BOARD_Y + 300, 150, 6);
  ctx.fillStyle = game.flareT > 0 ? COLORS.player : COLORS.accent;
  ctx.fillRect(x, BOARD_Y + 300, Math.round(150 * Math.max(0, Math.min(1, meter))), 6);
  ctx.strokeStyle = COLORS.panelLine; ctx.lineWidth = 1; // divider above the map
  ctx.beginPath(); ctx.moveTo(x, BOARD_Y + 312); ctx.lineTo(x + PANEL_W - 32, BOARD_Y + 312); ctx.stroke();
  drawMinimap(ctx, game);
  ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = COLORS.dim;
  const help = ['WASD / 方向键 — 移动 · Space — 灯焰', 'Reach the green EXIT portal', 'Collect ◆ shards for +150', 'R — restart · P — pause · M — sound'];
  help.forEach((line, i) => ctx.fillText(line, x, 602 + i * 22));
}

function drawHeader(ctx, game) {
  ctx.font = 'bold 30px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.text;
  ctx.fillText('MISTVEIL MAZE', 24, 52);
  ctx.font = '16px system-ui, sans-serif'; ctx.fillStyle = COLORS.dim;
  ctx.fillText('霓雾迷宫 — carry the lantern, find the glowing exit', 300, 52);
  if (game.screen !== SCREEN_TITLE) {
    ctx.textAlign = 'right'; ctx.fillStyle = COLORS.dim; ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(`seed ${game.seedBase} · best ${game.best.time === null ? '--:--' : formatTime(game.best.time)} · sound ${game.sound.muted ? 'OFF' : 'ON'}`, VIEW_WIDTH - 24, 52);
    ctx.textAlign = 'left';
  }
}

function drawTitle(ctx, game, t) {
  // A fully lit demo maze bleeds across the whole canvas behind the title.
  if (game.demoMaze) {
    const cs = Math.min(VIEW_WIDTH / game.demoMaze.cols, VIEW_HEIGHT / game.demoMaze.rows);
    const origin = {
      x: (VIEW_WIDTH - cs * game.demoMaze.cols) / 2,
      y: (VIEW_HEIGHT - cs * game.demoMaze.rows) / 2, cs,
    };
    drawWalls(ctx, game.demoMaze, origin, () => 0.95);
    // The cover's heroes: a lantern pool in one corner, the exit far away.
    const lx = origin.x + 4.5 * cs; const ly = origin.y + 13.5 * cs;
    const lantern = ctx.createRadialGradient(lx, ly, 2, lx, ly, cs * 3.4);
    lantern.addColorStop(0, 'rgba(255,209,102,0.75)');
    lantern.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = lantern;
    ctx.beginPath(); ctx.arc(lx, ly, cs * 3.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = COLORS.player;
    ctx.beginPath(); ctx.arc(lx, ly, cs * 0.26, 0, 6.29); ctx.fill();
    if (game.demoExit) {
      const ex = origin.x + (game.demoExit.x + 0.5) * cs;
      const ey = origin.y + (game.demoExit.y + 0.5) * cs;
      const portal = ctx.createRadialGradient(ex, ey, 2, ex, ey, cs * 1.6);
      portal.addColorStop(0, 'rgba(94,242,200,0.9)');
      portal.addColorStop(1, 'rgba(94,242,200,0)');
      ctx.fillStyle = portal;
      ctx.beginPath(); ctx.arc(ex, ey, cs * 1.6, 0, 6.29); ctx.fill();
      ctx.fillStyle = COLORS.exit;
      ctx.beginPath(); ctx.arc(ex, ey, cs * 0.3, 0, 6.29); ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(7,8,26,0.45)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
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
    ctx.fillText(`${b.difficulty.cols}×${b.difficulty.rows} · ${b.difficulty.shards} ◆ · sight ${b.difficulty.sight}`, b.x + b.w / 2, b.y + 66);
    ctx.fillText(`par ${formatTime(b.difficulty.par)} · key ${DIFFICULTIES.indexOf(b.difficulty) + 1}`, b.x + b.w / 2, b.y + 90);
  }
  ctx.font = '16px system-ui, sans-serif'; ctx.fillStyle = COLORS.dim;
  ctx.fillText('Click a card or press 1 / 2 / 3 to start · WASD or arrow keys to walk', VIEW_WIDTH / 2, 640);
  ctx.textAlign = 'left';
}

function drawWin(ctx, game) {
  ctx.fillStyle = 'rgba(7,8,26,0.85)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = COLORS.panel; // a framed verdict card over the dimmed maze
  ctx.fillRect(360, 108, 560, 540);
  ctx.strokeStyle = COLORS.exit; ctx.lineWidth = 2;
  ctx.strokeRect(360, 108, 560, 540);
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
  if (game.screen === SCREEN_TITLE) { drawTitle(ctx, game, t); return; }
  drawHeader(ctx, game);
  const origin = boardOrigin(game.maze);
  ctx.fillStyle = '#0a0d24';
  ctx.fillRect(BOARD_X - 6, BOARD_Y - 6, BOARD_W + 12, BOARD_H + 12);
  ctx.save(); // clip to the exact maze rect so the exit pillar never spills
  ctx.beginPath();
  ctx.rect(origin.x, origin.y, origin.cs * game.maze.cols, origin.cs * game.maze.rows);
  ctx.clip();
  const sight = game.effectiveSight();
  drawWalls(ctx, game.maze, origin, (x, y) => {
    const i = y * game.maze.cols + x;
    if (game.visible[i]) { // lantern light falls off toward the fog's edge
      const d = game.fogDist[i];
      return d <= 0 ? 1 : Math.max(0.66, 1 - 0.3 * (d / (sight + 1)));
    }
    if (game.explored[i]) return 0.45;
    return 0.05; // the faintest silhouette inside the mist
  });
  drawTrail(ctx, game, origin);
  drawExit(ctx, game, origin, t);
  drawShards(ctx, game, origin, t);
  drawPlayer(ctx, game, origin, t);
  drawPopups(ctx, game, origin);
  ctx.restore();
  ctx.strokeStyle = COLORS.panelLine; ctx.lineWidth = 2;
  ctx.strokeRect(origin.x, origin.y, origin.cs * game.maze.cols, origin.cs * game.maze.rows);
  drawPanel(ctx, game);
  if (game.paused) {
    ctx.fillStyle = 'rgba(7,8,26,0.6)';
    ctx.fillRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px system-ui, sans-serif'; ctx.fillStyle = COLORS.text;
    ctx.fillText('PAUSED 暂停', BOARD_X + BOARD_W / 2, BOARD_Y + BOARD_H / 2);
    ctx.font = '17px system-ui, sans-serif'; ctx.fillStyle = COLORS.dim;
    ctx.fillText('P or Esc to resume', BOARD_X + BOARD_W / 2, BOARD_Y + BOARD_H / 2 + 36);
    ctx.textAlign = 'left';
  }
  if (game.screen === SCREEN_CLEAR) {
    ctx.fillStyle = 'rgba(7,8,26,0.55)';
    ctx.fillRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);
    ctx.fillStyle = COLORS.panel; // the breakdown sits on its own card
    ctx.fillRect(BOARD_X + BOARD_W / 2 - 350, BOARD_Y + BOARD_H / 2 - 108, 700, 168);
    ctx.strokeStyle = COLORS.exit; ctx.lineWidth = 2;
    ctx.strokeRect(BOARD_X + BOARD_W / 2 - 350, BOARD_Y + BOARD_H / 2 - 108, 700, 168);
    ctx.textAlign = 'center';
    ctx.font = 'bold 46px system-ui, sans-serif'; ctx.fillStyle = COLORS.exit;
    ctx.fillText(`MAZE ${game.level + 1} CLEAR!`, BOARD_X + BOARD_W / 2, BOARD_Y + BOARD_H / 2 - 52);
    ctx.font = '20px system-ui, sans-serif'; ctx.fillStyle = COLORS.text;
    if (game.lastClear) {
      const c = game.lastClear;
      ctx.fillText(`time ${formatTime(c.time)} · steps ${c.steps} · shards ${c.shards}/${c.shardTotal} ◆ · time bonus +${c.bonus}`, BOARD_X + BOARD_W / 2, BOARD_Y + BOARD_H / 2 - 8);
    }
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(game.level + 1 >= LEVELS_PER_RUN ? 'Finishing the run…' : 'The mist thickens — next maze…', BOARD_X + BOARD_W / 2, BOARD_Y + BOARD_H / 2 + 32);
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
      ctx.lineWidth = Math.max(2, cs * 0.16);
      ctx.strokeStyle = COLORS.wallTop;
      // Each shared segment is stroked once (north/west per cell, plus the
      // outer east/south border) so translucent fog never double-inks a
      // wall; a segment takes the brighter of its two cells' light, so a
      // lit corridor keeps its east/south walls against the fog.
      const aN = y > 0 ? Math.max(a, alphaFor(x, y - 1)) : a;
      const aW = x > 0 ? Math.max(a, alphaFor(x - 1, y)) : a;
      ctx.globalAlpha = aN;
      if (walls & 1) { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + cs, py); ctx.stroke(); }
      ctx.globalAlpha = aW;
      if (walls & 8) { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + cs); ctx.stroke(); }
      ctx.globalAlpha = a;
      if (x === cols - 1 && (walls & 2)) { ctx.beginPath(); ctx.moveTo(px + cs, py); ctx.lineTo(px + cs, py + cs); ctx.stroke(); }
      if (y === rows - 1 && (walls & 4)) { ctx.beginPath(); ctx.moveTo(px, py + cs); ctx.lineTo(px + cs, py + cs); ctx.stroke(); }
    }
  }
  ctx.globalAlpha = 1;
}

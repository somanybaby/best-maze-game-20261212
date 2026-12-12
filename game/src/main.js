// Mistveil Maze — entry point: wires canvas, input, sound and the loop,
// handles menus and restarts, and stages the deterministic ?shot= scenes.

import { VIEW_WIDTH, VIEW_HEIGHT, DIFFICULTIES } from './config.js';
import { Game, SCREEN_TITLE, SCREEN_PLAY, SCREEN_WIN } from './game.js';
import { SoundBank } from './audio.js';
import { Input, pointInRect } from './input.js';
import { draw, titleButtons, againButton } from './render.js';
import { stageShot } from './shots.js';
import { generateMaze } from './maze.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

const sound = new SoundBank();
const game = new Game(sound);
const input = new Input(canvas);
const params = new URLSearchParams(location.search);
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
game.seedBase = seed;
game.demoMaze = generateMaze(DIFFICULTIES[1].cols, DIFFICULTIES[1].rows, 4242);

const status = document.getElementById('status');
function announce() {
  status.textContent = `Mistveil Maze state ${game.screen} level ${game.level + 1} time ${Math.floor(game.levelTime + game.totalTime)} steps ${game.totalSteps} score ${game.score} flare ${game.flareT > 0 ? 'on' : 'off'} paused ${game.paused}`;
}

function startWith(difficulty) {
  sound.ensure();
  game.startRun(difficulty, (Math.random() * 9000 + 100) | 0);
  announce();
}

function handlePressed(codes) {
  for (const code of codes) {
    if (code === 'KeyM') { sound.ensure(); sound.toggleMute(); }
    if (game.screen === SCREEN_TITLE) {
      if (code === 'Digit1') startWith(DIFFICULTIES[0]);
      if (code === 'Digit2') startWith(DIFFICULTIES[1]);
      if (code === 'Digit3') startWith(DIFFICULTIES[2]);
      if (code === 'Enter' || code === 'Space') startWith(game.difficulty);
    } else if (game.screen === SCREEN_WIN) {
      if (code === 'Enter' || code === 'Space') { game.screen = SCREEN_TITLE; }
    } else if (game.screen === SCREEN_PLAY) {
      if (code === 'Space') { sound.ensure(); game.triggerFlare(); }
      if (code === 'KeyP' || code === 'Escape') game.paused = !game.paused;
      if (code === 'KeyR') game.startRun(game.difficulty, game.seedBase + 1);
    }
  }
}

function handleClicks(clicks) {
  for (const c of clicks) {
    sound.ensure();
    if (game.screen === SCREEN_TITLE) {
      for (const b of titleButtons()) {
        if (pointInRect(c.x, c.y, b)) { game.difficulty = b.difficulty; sound.click(); startWith(b.difficulty); }
      }
    } else if (game.screen === SCREEN_WIN && pointInRect(c.x, c.y, againButton())) {
      game.screen = SCREEN_TITLE;
    }
  }
}

const shot = params.get('shot');
if (shot) stageShot(shot, game);
announce();

let last = performance.now();
let announceTimer = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handlePressed(input.takePressed());
  handleClicks(input.takeClicks());
  if (!sound.muted && (game.screen === SCREEN_PLAY)) sound.startPad();
  if (!shot) game.update(dt, input.axis());
  draw(ctx, game, now / 1000);
  announceTimer += dt;
  if (announceTimer > 0.5) { announceTimer = 0; announce(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

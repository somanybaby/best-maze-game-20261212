// Keyboard and mouse state. Movement reads held keys each frame so the
// lantern glides; discrete presses (menu picks, pause, mute) queue events.

export class Input {
  constructor(canvas) {
    this.held = new Set();
    this.pressed = [];
    this.clicks = [];
    this.canvas = canvas;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.push(e.code);
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.held.clear());
    canvas.addEventListener('mousedown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas.width / rect.width);
      const y = (e.clientY - rect.top) * (canvas.height / rect.height);
      this.clicks.push({ x, y });
    });
  }

  axis() { // -1..1 in each axis from arrows or WASD
    let x = 0; let y = 0;
    if (this.held.has('ArrowLeft') || this.held.has('KeyA')) x -= 1;
    if (this.held.has('ArrowRight') || this.held.has('KeyD')) x += 1;
    if (this.held.has('ArrowUp') || this.held.has('KeyW')) y -= 1;
    if (this.held.has('ArrowDown') || this.held.has('KeyS')) y += 1;
    return { x, y };
  }

  takePressed() { const p = this.pressed; this.pressed = []; return p; }
  takeClicks() { const c = this.clicks; this.clicks = []; return c; }
}

export function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

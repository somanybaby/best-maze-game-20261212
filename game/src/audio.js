// All sound is synthesised live with WebAudio: no audio files.
// A soft pad hums under play, steps tick, shards chime, the exit sings.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.padNodes = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, dur, type = 'sine', vol = 0.2, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  flare() { this.tone(520, 0.5, 'sine', 0.14, 0, 1560); this.tone(780, 0.4, 'triangle', 0.08, 0.05, 2340); }
  step() { this.tone(190 + Math.random() * 60, 0.07, 'triangle', 0.08); }
  bump() { this.tone(90, 0.09, 'square', 0.07); }
  shard() { this.tone(880, 0.16, 'sine', 0.18); this.tone(1318, 0.24, 'sine', 0.14, 0.07); }
  levelClear() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.16, i * 0.09)); }
  win() { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.15, i * 0.11)); }
  click() { this.tone(660, 0.06, 'sine', 0.1); }

  startPad() {
    if (!this.ctx || this.padNodes || this.muted) return;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.035;
    gain.connect(this.master);
    const oscs = [110, 164.8, 220].map((f) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = f; o.connect(gain); o.start();
      return o;
    });
    this.padNodes = { gain, oscs };
  }

  stopPad() {
    if (!this.padNodes) return;
    this.padNodes.oscs.forEach((o) => { try { o.stop(); } catch { /* already stopped */ } });
    this.padNodes.gain.disconnect();
    this.padNodes = null;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    if (this.muted) this.stopPad();
    return this.muted;
  }
}

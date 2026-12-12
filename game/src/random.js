// Seeded randomness (mulberry32) so a seed always builds the same maze,
// which keeps the screenshot scenes deterministic.

export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInt(next, lo, hi) { // inclusive both ends
  return lo + Math.floor(next() * (hi - lo + 1));
}

export function shuffle(next, list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    const tmp = list[i]; list[i] = list[j]; list[j] = tmp;
  }
  return list;
}

export function pickWeighted(next, list) {
  return list[Math.floor(next() * list.length)];
}

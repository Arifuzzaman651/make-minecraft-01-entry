// Deterministic randomness: one seeded stream for world generation and a stable
// hash for per-block colour jitter, so a seed always builds the same islands.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Smooth 2D value noise in [0, 1], enough for rolling island tops.
export function valueNoise(x, z, seed = 0) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const fade = (t) => t * t * (3 - 2 * t);

  const sample = (ix, iz) => hash3(ix + seed * 131, 0, iz - seed * 17);
  const a = sample(xi, zi);
  const b = sample(xi + 1, zi);
  const c = sample(xi, zi + 1);
  const d = sample(xi + 1, zi + 1);
  const u = fade(xf);
  const v = fade(zf);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

export function fbm(x, z, seed = 0) {
  return valueNoise(x, z, seed) * 0.62 + valueNoise(x * 2.1, z * 2.1, seed + 5) * 0.26 +
    valueNoise(x * 4.3, z * 4.3, seed + 11) * 0.12;
}

export function pick(list, rng) {
  return list[Math.floor(rng() * list.length) % list.length];
}

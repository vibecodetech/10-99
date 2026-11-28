/**
 * Deterministic 3D gradient value noise, fractional Brownian motion (fBm),
 * ridged multifractal terrain noise, and seeded spatial hashes.
 * Used across the WGS84 sphere so terrain relief has zero seams at poles or dateline.
 */

const PERM = new Uint8Array(512);
const GRAD3: ReadonlyArray<readonly [number, number, number]> = [
  [1, 1, 0],
  [-1, 1, 0],
  [1, -1, 0],
  [-1, -1, 0],
  [1, 0, 1],
  [-1, 0, 1],
  [1, 0, -1],
  [-1, 0, -1],
  [0, 1, 1],
  [0, -1, 1],
  [0, 1, -1],
  [0, -1, -1],
];

// Deterministic permutation initialization (seed 174958 — Belize latitude anchor)
(function initPermutation(): void {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  let state = 1749588818;
  for (let i = 255; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = p[i];
    p[i] = p[j];
    p[j] = tmp;
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
})();

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + t * (b - a);
}

function grad(hash: number, x: number, y: number, z: number): number {
  const g = GRAD3[hash % 12];
  return g[0] * x + g[1] * y + g[2] * z;
}

/**
 * 3D Perlin gradient noise returning values approximately in [-1, 1].
 */
export function noise3D(x: number, y: number, z: number): number {
  const xi = Math.floor(x) & 255;
  const yi = Math.floor(y) & 255;
  const zi = Math.floor(z) & 255;

  const xf = x - Math.floor(x);
  const yf = y - Math.floor(y);
  const zf = z - Math.floor(z);

  const u = fade(xf);
  const v = fade(yf);
  const w = fade(zf);

  const aaa = PERM[PERM[PERM[xi] + yi] + zi];
  const aba = PERM[PERM[PERM[xi] + yi + 1] + zi];
  const aab = PERM[PERM[PERM[xi] + yi] + zi + 1];
  const abb = PERM[PERM[PERM[xi] + yi + 1] + zi + 1];
  const baa = PERM[PERM[PERM[xi + 1] + yi] + zi];
  const bba = PERM[PERM[PERM[xi + 1] + yi + 1] + zi];
  const bab = PERM[PERM[PERM[xi + 1] + yi] + zi + 1];
  const bbb = PERM[PERM[PERM[xi + 1] + yi + 1] + zi + 1];

  const x1 = lerp(grad(aaa, xf, yf, zf), grad(baa, xf - 1, yf, zf), u);
  const x2 = lerp(grad(aba, xf, yf - 1, zf), grad(bba, xf - 1, yf - 1, zf), u);
  const y1 = lerp(x1, x2, v);

  const x3 = lerp(grad(aab, xf, yf, zf - 1), grad(bab, xf - 1, yf, zf - 1), u);
  const x4 = lerp(
    grad(abb, xf, yf - 1, zf - 1),
    grad(bbb, xf - 1, yf - 1, zf - 1),
    u,
  );
  const y2 = lerp(x3, x4, v);

  return lerp(y1, y2, w);
}

/**
 * Multi-octave fractional Brownian motion in 3D space (returns approx [-1, 1]).
 */
export function fbm3D(
  x: number,
  y: number,
  z: number,
  octaves = 4,
  lacunarity = 2.05,
  gain = 0.5,
): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise3D(x * freq, y * freq, z * freq);
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
  }
  return sum / norm;
}

/**
 * Ridged multifractal noise for sharp alpine ridges and tectonic mountain chains.
 * Returns values in [0, 1].
 */
export function ridged3D(
  x: number,
  y: number,
  z: number,
  octaves = 4,
  lacunarity = 2.1,
  gain = 0.52,
): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1.0;
  let weight = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1.0 - Math.abs(noise3D(x * freq, y * freq, z * freq));
    const signal = n * n * weight;
    weight = Math.max(0.15, Math.min(1.0, signal * 1.6));
    sum += signal * amp;
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
  }
  return Math.max(0, Math.min(1, sum / norm));
}

/**
 * Fast deterministic hash returning [0, 1) from integer cell coordinates.
 */
export function hash2D(ix: number, iz: number, seed = 0): number {
  let h =
    Math.imul(ix, 374761393) ^
    Math.imul(iz, 668265263) ^
    Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * File: scripts/narco/civilSourceCoverage.mjs — finite source chunk membership.
 * L1 -> L2 construction; owns temporary cell sets only. No mesh generation,
 * geometric simplification, survey, IO, or runtime eviction. Depends on no
 * modules. Consumer belizeOsmExtractor.mjs and civil-source-evidence.mjs.
 * Public: sourceCoverageCells(coords, grid, geometryKind). WGS84 degree grid;
 * cells are [row,col] indices from the configured southwest grid origin.
 * Deterministic row/column order; finite segment-box intersection; never
 * join across a null ref. Area candidates conservatively cover a bounding
 * rectangle, not a claim of paved/occupied area. Geometry owners downstream
 * must use actual polygon rings. Maximum candidate budget fails explicitly.
 * Closed grid cells intentionally share exact boundary features. Clip to
 * configured national bounds; no geometry is moved or compressed.
 * Tests tests/civil-source-evidence.mjs. Knowledge world-reconstruction.md.
 * Status: staged for integration, no release version change.
 */
const MAX_CANDIDATES = 2_000_000;

/** Liang–Barsky segment/closed rectangle clipping, including touch points. */
function intersects(a, b, minLat, maxLat, minLon, maxLon) {
  const dLat = b[0] - a[0], dLon = b[1] - a[1];
  let lo = 0, hi = 1;
  for (const [p, q] of [[-dLat, a[0] - minLat], [dLat, maxLat - a[0]], [-dLon, a[1] - minLon], [dLon, maxLon - a[1]]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) lo = Math.max(lo, t);
    else hi = Math.min(hi, t);
    if (lo > hi) return false;
  }
  return true;
}

/** Return every cell touched by a line, even with no original vertex inside.
 * For areas, use conservative bbox membership until exact polygon clipping
 * at the reconstruction stage. Incomplete features retain only known runs. */
export function sourceCoverageCells(coords, grid, geometryKind = 'line') {
  const {minLat, maxLat, minLon, maxLon, size} = grid;
  if (![minLat, maxLat, minLon, maxLon, size].every(Number.isFinite) ||
      minLat > maxLat || minLon > maxLon || size <= 0) throw new RangeError('Invalid source chunk grid');
  if (!['point', 'line', 'area', 'incomplete'].includes(geometryKind)) throw new TypeError('Invalid source geometry kind');
  const rows = Math.floor((maxLat - minLat) / size), cols = Math.floor((maxLon - minLon) / size);
  if (!Number.isSafeInteger(rows) || !Number.isSafeInteger(cols)) throw new RangeError('Unsafe source grid dimensions');
  const cells = new Map();
  let candidates = 0;
  // Expand broad-phase bounds by one cell, then use exact closed-cell tests.
  // This makes grid-line/corner contact deterministic despite float rounding.
  function visit(a, b, area) {
    const lat0 = Math.min(a[0], b[0]), lat1 = Math.max(a[0], b[0]);
    const lon0 = Math.min(a[1], b[1]), lon1 = Math.max(a[1], b[1]);
    if (lat1 < minLat || lat0 > maxLat || lon1 < minLon || lon0 > maxLon) return;
    const r0 = Math.max(0, Math.floor((lat0 - minLat) / size) - 1);
    const r1 = Math.min(rows, Math.floor((lat1 - minLat) / size) + 1);
    const c0 = Math.max(0, Math.floor((lon0 - minLon) / size) - 1);
    const c1 = Math.min(cols, Math.floor((lon1 - minLon) / size) + 1);
    candidates += (r1 - r0 + 1) * (c1 - c0 + 1);
    if (candidates > MAX_CANDIDATES) throw new Error('Source chunk coverage budget exceeded');
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const aLat = minLat + r * size, bLat = Math.min(maxLat, minLat + (r + 1) * size);
      const aLon = minLon + c * size, bLon = Math.min(maxLon, minLon + (c + 1) * size);
      // Use identical boundaries on adjacent cells, with no artificial gap.
      const hit = area ? lat0 <= bLat && lat1 >= aLat && lon0 <= bLon && lon1 >= aLon
        : intersects(a, b, aLat, bLat, aLon, bLon);
      if (hit) cells.set(r + ':' + c, [r, c]);
    }
  }
  for (const p of coords) {
    if (p !== null && (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite))) throw new RangeError('Invalid coverage coordinate');
  }
  if (geometryKind === 'area') {
    if (!coords.length || coords.some(p => p === null)) throw new Error('Incomplete area coverage request');
    let a = [Infinity, Infinity], b = [-Infinity, -Infinity];
    for (const p of coords) {
      a = [Math.min(a[0], p[0]), Math.min(a[1], p[1])];
      b = [Math.max(b[0], p[0]), Math.max(b[1], p[1])];
    }
    visit(a, b, true);
  } else {
    // Isolated known points still retain evidence, including endpoints next
    // to missing refs. Only consecutive known pairs may contribute a line.
    for (let i = 0; i < coords.length; i++) {
      const p = coords[i];
      if (p === null) continue;
      const next = coords[i + 1];
      visit(p, next ?? p, false);
    }
  }
  return [...cells.values()].sort(([ar, ac], [br, bc]) => ar - br || ac - bc);
}

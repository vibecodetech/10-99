/**
 * NARCO System B — Shared Low-Level Mesh Buffer Builders (UV-Aware)
 *
 * Purpose:
 *   Provides fast, allocation-light geometry primitive emitters (quads,
 *   oriented boxes, circular disks, curb rings, cylinders, tapered towers,
 *   and colored boxes) with verified counter-clockwise outward normals and
 *   world-scale UV coordinates for Layer 2 chunk mesh merging.
 * Responsibilities:
 *   - Append vertex positions, normals, UVs, and optional vertex colors into
 *     flat numeric arrays with verified FrontSide CCW winding (`u × v`).
 *   - Convert flat buffers into GPU `THREE.BufferGeometry` instances cleanly.
 * Dependencies:
 *   - `three`.
 * Invariants:
 *   - Right-handed counter-clockwise triangle winding (`FrontSide` outward).
 *   - Horizontal quads ordered `(leftA, rightA, rightB, leftB)` ALWAYS yield
 *     exact `+Y` upward normals visible from above.
 *   - Pure geometry helpers; zero scene or network dependencies.
 * Limitations:
 *   - Non-indexed triangle buffers optimized for single-draw-call merged chunks.
 */

import * as THREE from 'three';

export interface PosNormUvBuf {
  pos: number[];
  norm: number[];
  uv: number[];
}

export interface PosNormUvColBuf extends PosNormUvBuf {
  col: number[];
}

export function createPosNormUvBuf(): PosNormUvBuf {
  return {pos: [], norm: [], uv: []};
}

export function createPosNormUvColBuf(): PosNormUvColBuf {
  return {pos: [], norm: [], uv: [], col: []};
}

export function toBufferGeometry(buf: PosNormUvBuf): THREE.BufferGeometry | null {
  if (buf.pos.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
  geo.computeBoundingSphere();
  return geo;
}

export function toColoredBufferGeometry(
  buf: PosNormUvColBuf
): THREE.BufferGeometry | null {
  if (buf.pos.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Emits a 2-triangle counter-clockwise quad `(a, b, c)` + `(a, c, d)` with
 * exact outward normal `(b - a) × (d - a)`.
 * Horizontal road/water quads ordered `leftA -> rightA -> rightB -> leftB`
 * produce exact `+Y` upward normals.
 */
export function pushQuadUV(
  buf: PosNormUvBuf,
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  cx: number, cy: number, cz: number,
  dx: number, dy: number, dz: number,
  u0 = 0, v0 = 0, u1 = 1, v1 = 1
): void {
  const ux = bx - ax;
  const uy = by - ay;
  const uz = bz - az;
  const vx = dx - ax;
  const vy = dy - ay;
  const vz = dz - az;
  // Cross(u, v) = (b - a) × (d - a) matches CCW winding (a, b, c) + (a, c, d)
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len;
  ny /= len;
  nz /= len;

  buf.pos.push(
    ax, ay, az, bx, by, bz, cx, cy, cz,
    ax, ay, az, cx, cy, cz, dx, dy, dz
  );
  for (let i = 0; i < 6; i++) buf.norm.push(nx, ny, nz);
  buf.uv.push(
    u0, v0, u1, v0, u1, v1,
    u0, v0, u1, v1, u0, v1
  );
}

/**
 * Emits a colored counter-clockwise quad `(a, b, c)` + `(a, c, d)`.
 */
export function pushColoredQuadUV(
  buf: PosNormUvColBuf,
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  cx: number, cy: number, cz: number,
  dx: number, dy: number, dz: number,
  r: number, g: number, b: number,
  u0 = 0, v0 = 0, u1 = 1, v1 = 1
): void {
  pushQuadUV(buf, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, u0, v0, u1, v1);
  for (let i = 0; i < 6; i++) buf.col.push(r, g, b);
}

/**
 * Emits a horizontal circular fan disk centered at `(cx, y, cz)` with radius `r`,
 * optionally domed by `domeRise` at the center. Strictly `+Y` CCW from above.
 */
export function pushDisk(
  buf: PosNormUvBuf,
  cx: number,
  y: number,
  cz: number,
  radius: number,
  segments = 16,
  uvScale = 0.14,
  domeRise = 0
): void {
  const cy = y + domeRise;
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const x0 = cx + Math.cos(a0) * radius;
    const z0 = cz + Math.sin(a0) * radius;
    const x1 = cx + Math.cos(a1) * radius;
    const z1 = cz + Math.sin(a1) * radius;

    // Counter-clockwise from above (+Y normal)
    buf.pos.push(cx, cy, cz, x1, y, z1, x0, y, z0);
    buf.norm.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    buf.uv.push(
      0.5, 0.5,
      0.5 + Math.cos(a1) * radius * uvScale, 0.5 + Math.sin(a1) * radius * uvScale,
      0.5 + Math.cos(a0) * radius * uvScale, 0.5 + Math.sin(a0) * radius * uvScale
    );
  }
}

/**
 * Emits a raised cylindrical curb ring (top cap +Y, outer wall outward, inner
 * wall inward) around `(cx, baseY, cz)` between `innerR` and `outerR`.
 */
export function pushRingBand(
  buf: PosNormUvBuf,
  cx: number,
  baseY: number,
  cz: number,
  innerR: number,
  outerR: number,
  height: number,
  segments = 24
): void {
  const topY = baseY + height;
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    const ix0 = cx + c0 * innerR;
    const iz0 = cz + s0 * innerR;
    const ix1 = cx + c1 * innerR;
    const iz1 = cz + s1 * innerR;
    const ox0 = cx + c0 * outerR;
    const oz0 = cz + s0 * outerR;
    const ox1 = cx + c1 * outerR;
    const oz1 = cz + s1 * outerR;

    const v0 = (i / segments) * outerR * 0.5;
    const v1 = ((i + 1) / segments) * outerR * 0.5;

    // Top ring face (+Y normal)
    pushQuadUV(buf, ix1, topY, iz1, ox1, topY, oz1, ox0, topY, oz0, ix0, topY, iz0, 0, v0, 1, v1);
    // Outer vertical curb face (radially outward)
    pushQuadUV(buf, ox0, baseY, oz0, ox0, topY, oz0, ox1, topY, oz1, ox1, baseY, oz1, 0, v0, 0.5, v1);
    // Inner vertical curb face (radially inward)
    pushQuadUV(buf, ix1, baseY, iz1, ix1, topY, iz1, ix0, topY, iz0, ix0, baseY, iz0, 0, v0, 0.5, v1);
  }
}

/**
 * Emits a vertical cylindrical column standing from `baseY` to `baseY + height`.
 */
export function pushCylinderPillar(
  buf: PosNormUvBuf,
  cx: number,
  baseY: number,
  cz: number,
  radius: number,
  height: number,
  segments = 10
): void {
  pushTaperedCylinder(buf, cx, baseY, cz, radius, radius, height, segments, true);
}

/**
 * Emits a vertical tapered frustum/cylinder (e.g., lighthouses, bollards, domes).
 */
export function pushTaperedCylinder(
  buf: PosNormUvBuf,
  cx: number,
  baseY: number,
  cz: number,
  bottomR: number,
  topR: number,
  height: number,
  segments = 14,
  capTop = true
): void {
  const topY = baseY + height;
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    pushQuadUV(
      buf,
      cx + c0 * bottomR, baseY, cz + s0 * bottomR,
      cx + c0 * topR, topY, cz + s0 * topR,
      cx + c1 * topR, topY, cz + s1 * topR,
      cx + c1 * bottomR, baseY, cz + s1 * bottomR,
      i / segments, 0, (i + 1) / segments, height * 0.35
    );
  }
  if (capTop && topR > 0.01) {
    pushDisk(buf, cx, topY, cz, topR, segments, 0.4, 0);
  }
}

/**
 * Emits a colored tapered cylinder (for painted landmarks such as lighthouses).
 */
export function pushColoredTaperedCylinder(
  buf: PosNormUvColBuf,
  cx: number,
  baseY: number,
  cz: number,
  bottomR: number,
  topR: number,
  height: number,
  r: number, g: number, b: number,
  segments = 16,
  capTop = true
): void {
  const startVerts = buf.pos.length / 3;
  pushTaperedCylinder(buf, cx, baseY, cz, bottomR, topR, height, segments, capTop);
  const added = buf.pos.length / 3 - startVerts;
  for (let i = 0; i < added; i++) buf.col.push(r, g, b);
}

/**
 * Emits an oriented 3D rectangular prism centered at `(cx, cy, cz)` aligned
 * with forward unit vector `(dx, dz)`.
 */
export function pushBox(
  buf: PosNormUvBuf,
  cx: number,
  cy: number,
  cz: number,
  dx: number,
  dz: number,
  width: number,
  height: number,
  length: number
): void {
  const nx = -dz;
  const nz = dx;
  const hw = width * 0.5;
  const hh = height * 0.5;
  const hl = length * 0.5;

  const p = (sw: number, sh: number, sl: number): [number, number, number] => [
    cx + nx * hw * sw + dx * hl * sl,
    cy + hh * sh,
    cz + nz * hw * sw + dz * hl * sl,
  ];
  const fbl = p(-1, -1, -1);
  const fbr = p(1, -1, -1);
  const ftl = p(-1, 1, -1);
  const ftr = p(1, 1, -1);
  const bbl = p(-1, -1, 1);
  const bbr = p(1, -1, 1);
  const btl = p(-1, 1, 1);
  const btr = p(1, 1, 1);

  const uvL = Math.max(0.2, length * 0.25);
  const uvH = Math.max(0.2, height * 0.25);
  const uvW = Math.max(0.2, width * 0.25);

  // Top (+Y)
  pushQuadUV(buf, ftl[0], ftl[1], ftl[2], ftr[0], ftr[1], ftr[2], btr[0], btr[1], btr[2], btl[0], btl[1], btl[2], 0, 0, uvW, uvL);
  // Left (-n)
  pushQuadUV(buf, fbl[0], fbl[1], fbl[2], ftl[0], ftl[1], ftl[2], btl[0], btl[1], btl[2], bbl[0], bbl[1], bbl[2], 0, 0, uvH, uvL);
  // Right (+n)
  pushQuadUV(buf, bbr[0], bbr[1], bbr[2], btr[0], btr[1], btr[2], ftr[0], ftr[1], ftr[2], fbr[0], fbr[1], fbr[2], 0, 0, uvH, uvL);
  // Front (-d)
  pushQuadUV(buf, fbr[0], fbr[1], fbr[2], ftr[0], ftr[1], ftr[2], ftl[0], ftl[1], ftl[2], fbl[0], fbl[1], fbl[2], 0, 0, uvH, uvW);
  // Back (+d)
  pushQuadUV(buf, bbl[0], bbl[1], bbl[2], btl[0], btl[1], btl[2], btr[0], btr[1], btr[2], bbr[0], bbr[1], bbr[2], 0, 0, uvH, uvW);
}

/**
 * Emits a vertex-colored oriented 3D rectangular prism.
 */
export function pushColoredBox(
  buf: PosNormUvColBuf,
  cx: number, cy: number, cz: number,
  dx: number, dz: number,
  width: number, height: number, length: number,
  r: number, g: number, b: number
): void {
  const startVerts = buf.pos.length / 3;
  pushBox(buf, cx, cy, cz, dx, dz, width, height, length);
  const added = buf.pos.length / 3 - startVerts;
  for (let i = 0; i < added; i++) buf.col.push(r, g, b);
}

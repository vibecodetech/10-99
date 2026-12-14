/**
 * File: src/planet/meshPrimitiveBuffers.ts — renderer-independent mesh primitives.
 * Purpose: append physical vertices, normals, UVs and optional RGB into caller arrays.
 * Responsibilities: numeric quad, disk, ring, cylinder and oriented box primitives;
 * buffer allocation. Non-responsibilities: GPU geometry, materials, collision,
 * terrain, lifecycle or IO. L3 construction; caller owns all arrays.
 * Depends on: src/planet/meshQuadBuffer.ts. Consumers: chunkGeometryUtils.ts
 * (compatibility exports), buildingEntryApproach.ts, buildingFoundationSkirt.ts
 * (buffer type), numeric geometry tests listed in the R40 knowledge entry.
 * Public: PosNormUvBuf, PosNormUvColBuf, createPosNormUvBuf,
 * createPosNormUvColBuf, pushQuadUV, pushColoredQuadUV, pushDisk, pushRingBand,
 * pushCylinderPillar, pushTaperedCylinder, pushColoredTaperedCylinder, pushBox,
 * pushColoredBox. Local metres; unit vectors and dimensionless UV/RGB.
 * Invariants: legacy positions, UVs and winding retained; sloped fan normals
 * follow their actual triangle planes (R207);
 * CCW outward normals; deterministic append only; no source/scene state.
 * Invalid dimensions remain the responsibility of validated callers; degenerate
 * quad triangles use zero normals and degenerate fans retain +Y. See r208-map.md.
 * Tests: tests/building-entry-vertical-access.ts, building-entry-contact-coverage.ts,
 * building-entry-plan-contract.ts, building-entry-side-contact.ts, building-foundation-skirt.ts.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/consolidated-repair-working.md;
 * R206: scalar oriented-box corners preserve the legacy five open-bottom faces,
 * exact operation order and append contract; no closure or corner arrays.
 * Tests: tests/mesh-box-buffer-parity.ts; KB r206-mesh-box-audit.md.
 * R207: correct sloped disk face normals without altering geometry positions.
 * Tests: tests/mesh-disk-normal-parity.ts; KB r207-disk-normal-audit.md.
 * CHANGELOG.md. Integrated R208; full hosted geometry and GPU validation pending.
 */
import {pushQuadUV,type PosNormUvBuf} from './meshQuadBuffer.ts';
export {pushQuadUV,type PosNormUvBuf} from './meshQuadBuffer.ts';

export interface PosNormUvColBuf extends PosNormUvBuf {
  col: number[];
}

export function createPosNormUvBuf(): PosNormUvBuf {
  return {pos: [], norm: [], uv: []};
}

export function createPosNormUvColBuf(): PosNormUvColBuf {
  return {pos: [], norm: [], uv: [], col: []};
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
 * optionally domed by `domeRise` at the center. CCW from above; flat disks
 * retain +Y normals, sloped triangles use their actual outward unit normals.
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

    // Counter-clockwise from above. Use the actual emitted coordinates, not
    // an idealized cone, so rounding and the finite chord are represented.
    buf.pos.push(cx, cy, cz, x1, y, z1, x0, y, z0);
    let nx = 0, ny = 1, nz = 0;
    if (cy !== y) {
      const ux = x1 - cx, uy = y - cy, uz = z1 - cz;
      const vx = x0 - cx, vz = z0 - cz;
      const tx = uy * vz - uz * uy;
      const ty = uz * vx - ux * vz;
      const tz = ux * uy - uy * vx;
      const len = Math.hypot(tx, ty, tz);
      // Preserve the historical upward normal for degenerate fans; callers
      // remain responsible for valid finite source dimensions.
      if (len > 0 && Number.isFinite(len)) {
        nx = tx / len; ny = ty / len; nz = tz / len;
      }
    }
    buf.norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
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
 * Emits the five exposed faces (no bottom) of an oriented rectangular prism
 * centered at `(cx, cy, cz)` aligned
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

  // Opposite-height vertices share the same horizontal coordinates. Keep
  // the original arithmetic order (including signed zero) without eight
  // temporary corner arrays or a per-box closure.
  const flx = cx + nx * hw * -1 + dx * hl * -1;
  const flz = cz + nz * hw * -1 + dz * hl * -1;
  const frx = cx + nx * hw * 1 + dx * hl * -1;
  const frz = cz + nz * hw * 1 + dz * hl * -1;
  const blx = cx + nx * hw * -1 + dx * hl * 1;
  const blz = cz + nz * hw * -1 + dz * hl * 1;
  const brx = cx + nx * hw * 1 + dx * hl * 1;
  const brz = cz + nz * hw * 1 + dz * hl * 1;
  const bottom = cy + hh * -1;
  const top = cy + hh * 1;

  const uvL = Math.max(0.2, length * 0.25);
  const uvH = Math.max(0.2, height * 0.25);
  const uvW = Math.max(0.2, width * 0.25);

  // Top (+Y)
  pushQuadUV(buf, flx, top, flz, frx, top, frz, brx, top, brz, blx, top, blz, 0, 0, uvW, uvL);
  // Left (-n)
  pushQuadUV(buf, flx, bottom, flz, flx, top, flz, blx, top, blz, blx, bottom, blz, 0, 0, uvH, uvL);
  // Right (+n)
  pushQuadUV(buf, brx, bottom, brz, brx, top, brz, frx, top, frz, frx, bottom, frz, 0, 0, uvH, uvL);
  // Front (-d)
  pushQuadUV(buf, frx, bottom, frz, frx, top, frz, flx, top, flz, flx, bottom, flz, 0, 0, uvH, uvW);
  // Back (+d)
  pushQuadUV(buf, blx, bottom, blz, blx, top, blz, brx, top, brz, brx, bottom, brz, 0, 0, uvH, uvW);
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

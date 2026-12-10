/**
 * File: src/planet/buildingTriangleBuffer.ts — numeric colored triangle append.
 * L3 physical facade buffer primitive. Caller owns arrays; no terrain, source,
 * geometry conversion, roof triangulation, collider state or IO.
 * Depends on src/planet/meshPrimitiveBuffers.ts (buffer type only).
 * Consumers: chunkBuildingSurfaces.ts (compatibility export, wall quads),
 * buildingFoundationSkirt.ts (finite dry foundation triangles).
 * Public pushColoredTri; local east/up/south metres, unit normals, UV/RGB.
 * Preserve prior winding and per-vertex attributes exactly. Deterministic append;
 * degenerate input keeps prior zero-normal behavior; callers validate geometry.
 * Tests: tests/building-foundation-skirt.ts, building-entry-vertical-access.ts.
 * Knowledge consolidated-repair-working.md; CHANGELOG.md. R40 extraction,
 * full native renderer validation pending.
 */
import type {PosNormUvColBuf} from './meshPrimitiveBuffers.ts';

/** Append one triangle with its computed normal and per-vertex attributes. */
export function pushColoredTri(
  buf: PosNormUvColBuf,
  ax: number, ay: number, az: number, au: number, av: number, acr: number, acg: number, acb: number,
  bx: number, by: number, bz: number, bu: number, bv: number, bcr: number, bcg: number, bcb: number,
  cx: number, cy: number, cz: number, cu: number, cv: number, ccr: number, ccg: number, ccb: number
): void {
  const ux = bx - ax;
  const uy = by - ay;
  const uz = bz - az;
  const vx = cx - ax;
  const vy = cy - ay;
  const vz = cz - az;
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len;
  ny /= len;
  nz /= len;
  buf.pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  buf.norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  buf.uv.push(au, av, bu, bv, cu, cv);
  buf.col.push(acr, acg, acb, bcr, bcg, bcb, ccr, ccg, ccb);
}


/**
 * File: src/planet/meshQuadBuffer.ts — renderer-independent quad append.
 * L3 numeric buffer construction; caller owns arrays. Depends on no runtime
 * modules. Consumers meshPrimitiveBuffers.ts (R40 numeric primitives),
 * chunkGeometryUtils.ts (compatibility export),
 * roundaboutApproachTop.ts and dividerAreaLayerMesh.ts. Public pushQuadUV and
 * PosNormUvBuf. Local metres and dimensionless UVs, deterministic, no IO.
 * Preserve existing winding and diagonal. No GPU allocation or collision.
 * Degenerate quads retain legacy zero normal behavior; callers validate faces.
 * Tests native-crossing-passage.ts and road-surface-parity.ts; knowledge
 * consolidated-repair-working.md. Numeric primitive deployed in R37; R40 header update.
 */
export interface PosNormUvBuf {pos:number[];norm:number[];uv:number[];}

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

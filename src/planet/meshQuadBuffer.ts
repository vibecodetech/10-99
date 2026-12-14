/**
 * File: src/planet/meshQuadBuffer.ts — renderer-independent quad append.
 * L3 numeric buffer construction; caller owns arrays. Depends on no runtime
 * modules. Consumers meshPrimitiveBuffers.ts (R40 numeric primitives),
 * chunkGeometryUtils.ts (compatibility export),
 * roundaboutApproachTop.ts and dividerAreaLayerMesh.ts. Public pushQuadUV and
 * PosNormUvBuf. Local metres and dimensionless UVs, deterministic, no IO.
 * Preserve existing winding and diagonal. No GPU allocation or collision.
 * Finite inputs required. Each collapsed triangle has its own zero normal.
 * Tests native-crossing-passage.ts and road-surface-parity.ts; knowledge
 * r208-release-audit.md, CHANGELOG.md, tests/mesh-quad-normal-parity.ts.
 * Implemented R208. Full import and consumer inventory in r208-map.md.
 */
export interface PosNormUvBuf {pos:number[];norm:number[];uv:number[];}

/**
 * Emits a 2-triangle counter-clockwise quad `(a, b, c)` + `(a, c, d)` with
 * separate unit normals. A shared A–C diagonal does not imply coplanarity.
 */
export function pushQuadUV(
  buf: PosNormUvBuf,
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  cx: number, cy: number, cz: number,
  dx: number, dy: number, dz: number,
  u0 = 0, v0 = 0, u1 = 1, v1 = 1
): void {
  // The two triangles share A–C in opposite winding positions. Using B–A
  // crossed with D–A loses C entirely and can erase a valid cone panel.
  const bx0 = bx - ax, by0 = by - ay, bz0 = bz - az;
  const cx0 = cx - ax, cy0 = cy - ay, cz0 = cz - az;
  const dx0 = dx - ax, dy0 = dy - ay, dz0 = dz - az;
  const x = by0 * cz0 - bz0 * cy0;
  const y = bz0 * cx0 - bx0 * cz0;
  const z = bx0 * cy0 - by0 * cx0;
  const u = cy0 * dz0 - cz0 * dy0;
  const v = cz0 * dx0 - cx0 * dz0;
  const w = cx0 * dy0 - cy0 * dx0;

  // Equal area vectors are common on rectangular panels. Reuse the length
  // only on exact equality. A zero-area face contributes a zero vector.
  const first = Math.hypot(x,y,z) || 1;
  const second = x === u && y === v && z === w ? first : Math.hypot(u,v,w) || 1;
  const nx = x / first, ny = y / first, nz = z / first;
  const mx = u / second, my = v / second, mz = w / second;

  // Keep the existing triangle order and texture diagonal for all consumers.
  buf.pos.push(
    ax, ay, az, bx, by, bz, cx, cy, cz,
    ax, ay, az, cx, cy, cz, dx, dy, dz
  );
  buf.norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz,
                mx, my, mz, mx, my, mz, mx, my, mz);
  buf.uv.push(
    u0, v0, u1, v0, u1, v1,
    u0, v0, u1, v1, u0, v1
  );
}

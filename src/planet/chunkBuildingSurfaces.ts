/**
 * File: src/planet/chunkBuildingSurfaces.ts
 * Purpose: emit facade triangle buffers and polygon-constrained flat roofs.
 * Responsibilities: wall/window winding, UV/color attributes, flat roof triangulation.
 * Non-responsibilities: semantic building selection, footprint reconciliation or collision.
 * Layer: L3 construction; caller owns geometry buffers.
 * Depends on: three, src/planet/chunkGeometryUtils.ts (buffer types).
 * Consumer: src/planet/chunkBuildingBuilder.ts. Public: pushColoredTri,
 * pushWallQuad, pushWindowQuad, emitConstrainedFlatRoof.
 * Units: local east/up/south metres, normalized UV/RGB. Deterministic, no IO.
 * Invariant: flat roofs remain within input polygon, with upward-facing triangles.
 * Failure: invalid/degenerate polygon throws instead of creating an outside roof.
 * Tests: tests/albert-frontage-repair.ts, tests/albert-street-evidence.ts.
 * Knowledge: Belize City research.md; CHANGELOG.md. Status: CI pending.
 */
import {ShapeUtils,Vector2} from 'three';
import type {PosNormUvBuf,PosNormUvColBuf} from './chunkGeometryUtils.ts';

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

/** Emit two consistently wound wall triangles with vertical ambient shading. */
export function pushWallQuad(
  buf: PosNormUvColBuf,
  ax: number, az: number,
  bx: number, bz: number,
  y0: number, y1: number,
  u0: number, u1: number,
  v0: number, v1: number,
  r: number, g: number, b: number,
  bottomAo: number,
  topAo: number
): void {
  const rb = r * bottomAo;
  const gb = g * bottomAo;
  const bb = b * bottomAo;
  const rt = r * topAo;
  const gt = g * topAo;
  const bt = b * topAo;
  pushColoredTri(
    buf,
    ax, y0, az, u0, v0, rb, gb, bb,
    bx, y0, bz, u1, v0, rb, gb, bb,
    bx, y1, bz, u1, v1, rt, gt, bt
  );
  pushColoredTri(
    buf,
    ax, y0, az, u0, v0, rb, gb, bb,
    bx, y1, bz, u1, v1, rt, gt, bt,
    ax, y1, az, u0, v1, rt, gt, bt
  );
}

/** Emit two window triangles on the caller's outward-facing plane. */
export function pushWindowQuad(
  buf: PosNormUvBuf,
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  cx: number, cy: number, cz: number,
  dx: number, dy: number, dz: number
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
  buf.pos.push(
    ax, ay, az, bx, by, bz, cx, cy, cz,
    ax, ay, az, cx, cy, cz, dx, dy, dz
  );
  for (let i = 0; i < 6; i++) buf.norm.push(nx, ny, nz);
  buf.uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
}

/** Triangulate a simple concave or convex footprint rather than using a fan
 * around an unchecked centroid. Orient each triangle upward independently. */
export function emitConstrainedFlatRoof(buf:PosNormUvColBuf,ring:readonly {e:number;s:number}[],y:number,rgb:readonly [number,number,number]):void{
 const triangles=ShapeUtils.triangulateShape(ring.map(p=>new Vector2(p.e,p.s)),[]);
 if(triangles.length===0)throw Error('Cannot triangulate corrected flat roof');
 for(const [i,j,k] of triangles){
   const a=ring[i];let b=ring[j],c=ring[k];
   // For local east/up/south, negative signed XZ area yields upward normal.
   if((b.e-a.e)*(c.s-a.s)-(b.s-a.s)*(c.e-a.e)>0)[b,c]=[c,b];
   const [r,g,v]=rgb;
   pushColoredTri(buf,a.e,y,a.s,a.e*.32,a.s*.32,r,g,v,
     b.e,y,b.s,b.e*.32,b.s*.32,r,g,v,c.e,y,c.s,c.e*.32,c.s*.32,r,g,v);
 }
}

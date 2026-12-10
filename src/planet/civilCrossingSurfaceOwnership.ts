/**
 * File: src/planet/civilCrossingSurfaceOwnership.ts — visible paint ownership.
 * L3 pure finite overlap resolution. Depends on finitePolygonDifference.ts,
 * civilFootprintGeometry.ts and civilCrossingProjection.ts (types only).
 * Consumer civilCrossingProjection.ts; tests/civil-physical-footprints.ts.
 * Public paintPlaneHeight, visibleCrossingPieces. Local metres, no IO,
 * collision, source mutation, survey, buffer or persistent state.
 * For overlapping actual pavement triangles, select the upper accepted
 * affine plane at each point. Coplanar ties use stable input order within
 * one stripe; no extra paint triangles on a lower duplicate surface.
 * Exact height ordering; no nontransitive fuzzy tie band or physical gap closure.
 * Bounded work and output; cross-source crossing conflicts remain separate.
 * Knowledge world-reconstruction.md. Status staged, uncommitted.
 */
import {subtractConvexPolygon} from './finitePolygonDifference.ts';
import {civilArea,type CivilXZ} from './civilFootprintGeometry.ts';
import type {CivilRoadTriangle} from './civilCrossingProjection.ts';
type Candidate={ring:readonly CivilXZ[];plane:CivilRoadTriangle};
const EPS=1e-9;
const cross=(a:CivilXZ,b:CivilXZ,p:CivilXZ)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);

/** Use exactly the actual road triangle's affine plane, including slopes. */
export function paintPlaneHeight(t:CivilRoadTriangle,p:CivilXZ):number{
 const [a,b,c]=t,det=cross(a,b,c);
 if(Math.abs(det)<=EPS)throw Error('Degenerate crossing paint plane');
 return a.y+cross(a,p,c)/det*(b.y-a.y)+cross(a,b,p)/det*(c.y-a.y);
}

/** Clip a convex candidate to the region where the other plane wins.
 * Tie precedence is encoded in the signed affine threshold, not in a
 * whole-triangle height approximation. */
function higher(other:Candidate,own:Candidate,otherEarlier:boolean):CivilXZ[]{
 const delta=(p:CivilXZ)=>paintPlaneHeight(other.plane,p)-paintPlaneHeight(own.plane,p);
 // A fuzzy tie band is nontransitive across three close planes. The same
 // exact scalar comparison on both candidates keeps ownership consistent.
 const wins=(d:number)=>d>0||d===0&&otherEarlier;
 const out:CivilXZ[]=[];
 let a=other.ring[other.ring.length-1],da=delta(a);
 for(const b of other.ring){
  const db=delta(b);
  if(wins(da)!==wins(db)){const t=da/(da-db);out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});}
  if(wins(db))out.push(b);
  a=b;da=db;
 }
 return Math.abs(civilArea(out))>EPS?out:[];
}

/** Resolve positive-area overlaps before triangulating paint, so adjacent
 * road owners with duplicate tops do not double the marking material. */
export function visibleCrossingPieces(candidates:readonly Candidate[],charge:(n:number)=>void):Candidate[]{
 const out:Candidate[]=[];
 for(let i=0;i<candidates.length;i++){
  const own=candidates[i];let pieces:CivilXZ[][]=[[...own.ring]];
  for(let j=0;j<candidates.length&&pieces.length;j++){
   if(i===j)continue;
   const other=candidates[j];charge(other.ring.length);
   const clip=higher(other,own,j<i);if(!clip.length)continue;
   pieces=pieces.flatMap(p=>{charge(p.length*clip.length);return subtractConvexPolygon(p,clip);});
   if(pieces.length>2048)throw Error('Crossing paint overlap output budget exceeded');
  }
  for(const ring of pieces)out.push({ring,plane:own.plane});
  if(out.length>12000)throw Error('Crossing paint visible output budget exceeded');
 }
 return out;
}

/**
 * File: src/planet/civilPavementClip.ts — finite ground pavement subtraction.
 * L3 pure geometry; transient spatial index and residual triangles only.
 * Depends on finiteBoundsIndex.ts, finitePolygonDifference.ts,
 * medianPolygonBudget.ts, roadSurfaceTriangles.ts and roundaboutApproachTop.ts.
 * Consumers chunkRoadBuilder.ts and medianRoadFootprint.ts.
 * Public createPavementExclusionIndex, clipPavementTop, PavementExclusionIndex.
 * Local east/up/south metres; deterministic, no IO or source mutation.
 * Preserve original plane and diagonal. Null means no positive-area cut;
 * [] means fully occupied. Ground occupancy is conservative, not a survey.
 * R230 optional per-face deck blockers from deckGradeClip.ts preserve distinct grades.
 * Tests tests/deck-grade-clip.ts. See r230-audit.md and CHANGELOG.md. Work bounded with
 * explicit errors; no partial fallback. Tests building-corridor-clearance.ts.
 * Knowledge core-dependencies.md, recording-audit-register.md; v0.1.109 candidate.
 */
import {FiniteBoundsIndex} from './finiteBoundsIndex.ts';
import {boundedResidualFaces,MedianPolygonBudget,polygonBounds,type BoundedPolygon} from './medianPolygonBudget.ts';
import {signedPolygonArea,type XZ} from './finitePolygonDifference.ts';
import type {ApproachTriangle} from './roundaboutApproachTop.ts';
import type {RoadSurfaceQuad,RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';
export type PavementExclusionIndex=ReturnType<typeof createPavementExclusionIndex>;
export function createPavementExclusionIndex(polygons:readonly BoundedPolygon[]){
 const index=new FiniteBoundsIndex(polygons.map(p=>({...p.bounds,polygon:p})));
 return (ring:readonly XZ[])=>index.query(polygonBounds(ring)).map(p=>p.polygon);
}
const cross=(a:XZ,b:XZ,c:XZ)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
/** Clip actual residual triangles, including prior ring clips, rather than
 * removing a whole road interval or modifying the source width. */
export function clipPavementTop(q:RoadSurfaceQuad,prior:readonly ApproachTriangle[]|null,index:PavementExclusionIndex,deck?:(face:ApproachTriangle)=>BoundedPolygon[]):ApproachTriangle[]|null{
 const blockers=index(q);
 if(!blockers.length&&!deck)return prior===null?null:[...prior];
 const out:ApproachTriangle[]=[],budget=new MedianPolygonBudget();
 let changed=false;
 for(const tri of prior??[[q[0],q[1],q[2]],[q[0],q[2],q[3]]] as const){
  const [a,b,c]=tri,det=cross(a,b,c),area=Math.abs(det)/2;
  if(area<=1e-9)continue;
  // Restrict grade-aware deck subtraction to this exact approach plane.
  const obstacles=deck?[...blockers,...deck(tri)]:blockers;
  // Preserve the original winding and avoid splitting unaffected faces.
  if(!obstacles.length){out.push(tri);continue;}
  const pieces=boundedResidualFaces(tri,obstacles,budget);
  if(area-pieces.reduce((sum,p)=>sum+Math.abs(signedPolygonArea(p)),0)>1e-9)changed=true;
  // Recover the original triangle plane at every new boundary vertex.
  const at=(p:XZ):P=>({...p,y:a.y+cross(a,p,c)/det*(b.y-a.y)+cross(a,b,p)/det*(c.y-a.y)});
  for(const ring of pieces)for(let i=1;i+1<ring.length;i++){
   const t=[ring[0],ring[i],ring[i+1]] as const;
   const area=signedPolygonArea(t);if(Math.abs(area)<=1e-9)continue;
   const [u,v,w]=area<0?t:[t[0],t[2],t[1]];
   out.push([at(u),at(v),at(w)]);
  }
 }
 return changed?out:prior===null?null:[...prior];
}

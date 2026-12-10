/**
 * File: src/planet/dividerTurfPlan.ts — finish residuals of welded dividers.
 * L3 pure topology; owns transient turf faces and perimeter, never concrete,
 * rendering, collision registration, source edits, IO or persistent state.
 * Depends on dividerTurfBandOwnership.ts, dividerGradeWeld.ts,
 * dividerAreaComponents.ts, polygonResidualBoundary.ts, finitePolygonDifference.ts,
 * medianPolygonBudget.ts, dividerAreaPlan.ts and roadSurfaceTriangles.ts (types).
 * Consumer dividerAreaPlan.ts. Public planDividerTurf. Local east/up/south metres.
 * Preserve 5cm turf lift and existing centroid fan height field. Inset only
 * bands that own this locally welded surface; do not invent ground or survey.
 * Deterministic; caller-owned bounded polygon budget; failures propagate.
 * Tests divider-turf-band-ownership.ts, divider-area-reconstruction.ts;
 * knowledge core-dependencies.md, recording-audit-register.md; candidate.
 */
import {planDividerTurfBands} from './dividerTurfBandOwnership.ts';
import {faceCenter,faceHeightAt} from './dividerGradeWeld.ts';
import {dividerAreaComponents} from './dividerAreaComponents.ts';
import {residualBoundaryEdges} from './polygonResidualBoundary.ts';
import {signedPolygonArea,type XZ} from './finitePolygonDifference.ts';
import {boundedResidualFaces,polygonBounds,type MedianPolygonBudget} from './medianPolygonBudget.ts';
import type {DividerFace} from './dividerAreaPlan.ts';
import type {RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';
type Edge=readonly[P,P];
/** Keep the original welded concrete plane/centroid fan and positive-area
 * residuals. Source height is used only to detect a nonplanar welded face. */
export function planDividerTurf(group:readonly DividerFace[],edges:readonly Edge[],sourceHeight:(f:DividerFace,p:XZ)=>number,budget:MedianPolygonBudget):{faces:DividerFace[];edges:Edge[]}{
 const bands=planDividerTurfBands(group,edges,budget),grass:DividerFace[]=[];
 for(const f of group){
  const clips=bands.get(f)!;
  // If welding introduced a crease, split on the actual emitted triangles.
  const planar=f.ring.every(p=>Math.abs(p.y-sourceHeight(f,p))<=1e-7);
  const center=faceCenter(f.ring);
  const pieces=planar?[f.ring]:f.ring.map((p,i)=>[center,p,f.ring[(i+1)%f.ring.length]]);
  for(const piece of pieces)for(const ring of boundedResidualFaces(piece,clips,budget)){
   const points=(signedPolygonArea(ring)<0?ring:[...ring].reverse()).map(p=>({...p,y:faceHeightAt(f,p)+.05}));
   grass.push({...polygonBounds(points),ring:points,source:f.source,index:f.index});
  }
 }
 // Retain the original grade-aware component grouping and perimeter sweep.
 const groups=dividerAreaComponents(grass,budget,faceHeightAt);
 return {faces:grass,edges:groups.flatMap(g=>residualBoundaryEdges(g.map(f=>f.ring)))};
}

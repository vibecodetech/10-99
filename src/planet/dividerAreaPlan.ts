/**
 * File: src/planet/dividerAreaPlan.ts — replacement physical divider area planner.
 * L3 pure local-metre topology; owns transient convex faces, not source data,
 * rendering or persistence. Depends on corridor types,
 * dividerReservationBounds.ts, medianRoadFootprint.ts, medianFootprintIndex.ts, roundaboutCurvePlan.ts,
 * finitePolygonDifference.ts, medianPolygonBudget.ts, finiteBoundsIndex.ts.
 * Consumers dividerAreaMesh.ts and divider-area-reconstruction.ts.
 * Public planDividerAreas, DividerFace, DividerAreaPlan. WGS84 metadata retained.
 * Build uncapped finite envelopes, subtract real compatible road/core polygons,
 * union overlapping same-grade faces, then inset turf from the complete exterior.
 * roadSidewalkConstruction.ts supplies exact ordinary sidewalk tops; clip
 * their finite same-grade overlap before union and finish selection.
 * nativeCrossingPassage.ts supplies physical mapped pedestrian residuals via FootprintContext.
 * No arbitrary bridging of uncovered land or genuine crossings. Deterministic
 * stable order; exact bounded spatial queries. Typed budget overflow explicitly
 * reported and fails the plan rather than reverting to independently rounded strips.
 * v0.1.102 consumes independent facing road-edge cells; finite water and
 * measured pavement obstacles, exact outer ring chords, actual contact grade
 * and zero extra reserve at defining pavement boundaries. Dependencies
 * dividerFaceContact.ts and dividerPhysicalExclusions.ts (caller contract).
 * v0.1.112 removes synthetic transverse road reserve from production area;
 * exact pavement triangles delimit the reservation. Core clipping is finite
 * and local-grade compatible, not a whole-cell endpoint grade rejection.
 * dividerGradeWeld.ts reconciles actual contact grades before finishing;
 * turf inherits the welded concrete field, not an independent source plane.
 * v0.1.104 removes per-cell medianTurfSpan from production. Actual concrete
 * components select landscape once, then inset only the exposed perimeter.
 * dividerAreaComponents.ts owns material/grade connectivity. No empty face
 * enters the spatial union. No survey, cross-chunk union or arbitrary fill.
 * Tests divider-area-reconstruction.ts; knowledge recording-audit-register.md,
 * core-dependencies.md; CHANGELOG v0.1.101-alpha. Candidate.
 */
import type {MedianStripSpec,ResolvedRoadCorridor,RoundaboutEnvelope} from './chunkCorridorTypes.ts';
import {dividerEnvelope} from './dividerReservationBounds.ts';
import {dividerAreaComponents,landscapedComponents} from './dividerAreaComponents.ts';
import {medianRoadOverlap,roadTopFootprints,type FootprintContext} from './medianRoadFootprint.ts';
import {MedianFootprintIndex} from './medianFootprintIndex.ts';
import {ownsRoundaboutCore} from './roundaboutCurvePlan.ts';
import {signedPolygonArea,type XZ} from './finitePolygonDifference.ts';
import {boundedResidualFaces,MedianPolygonBudget,polygonBounds,type BoundedPolygon} from './medianPolygonBudget.ts';
import {FiniteBoundsIndex,type FiniteBounds} from './finiteBoundsIndex.ts';
import {residualBoundaryEdges} from './polygonResidualBoundary.ts';
import {dividerContactPoints} from './dividerFaceContact.ts';
import {clipDividerCoreGrade} from './dividerCoreExclusion.ts';
import {compatibleReservationGrade,weldDividerFaces,faceCenter,faceHeightAt} from './dividerGradeWeld.ts';
import type {RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';

export type DividerFace=FiniteBounds&{ring:P[];source:MedianStripSpec;index:number};
export type DividerAreaPlan={concrete:DividerFace[];turf:DividerFace[];concreteEdges:readonly (readonly[P,P])[];turfEdges:readonly (readonly[P,P])[]};
const polygon=(ring:readonly XZ[]):BoundedPolygon=>({ring,bounds:polygonBounds(ring)});
const EPS=1e-8;
/** Grade in the original finite owner frame; do not use a flat island plane. */
function elevation(m:MedianStripSpec,p:XZ):number{
 const dx=m.bx-m.ax,dz=m.bz-m.az,len=Math.hypot(dx,dz);
 const nx=m.taper?.nx??-dz/len,nz=m.taper?.nz??dx/len;
 const det=dx*nz-dz*nx;
 if(Math.abs(det)<EPS)throw Error('Degenerate divider owner frame '+m.roadId);
 const t=((p.x-m.ax)*nz-(p.z-m.az)*nx)/det;
 return m.yStart+(m.yEnd-m.yStart)*t+.10;
}
function face(ring:readonly XZ[],source:MedianStripSpec,index:number,raise=0):DividerFace{
 const points=(signedPolygonArea(ring)<0?ring:[...ring].reverse()).map(p=>({...p,y:elevation(source,p)+raise}));
 return {...polygonBounds(points),ring:points,source,index};
}
const sourceHeight=(f:DividerFace,p:XZ)=>elevation(f.source,p);
function compatible(a:DividerFace,b:DividerFace):boolean{
 // A rotated shared station has overlapping AABBs even outside the
 // physical contact. Compare grade only on actual convex contact witnesses.
 const contact=dividerContactPoints(a.ring,b.ring);
 return compatibleReservationGrade(a,b,contact,sourceHeight);
}
/** Remove positive-area duplicate ownership from uncapped convex faces.
 * Prior clipped raw faces collectively own exactly their union, regardless
 * of how many source IDs or independently inferred spans describe it. */
function union(input:DividerFace[],budget:MedianPolygonBudget,raise=0):DividerFace[]{
 const index=new FiniteBoundsIndex(input),out:DividerFace[]=[];
 for(const f of input){
  const clips=index.query(f).filter(q=>q.index<f.index&&compatible(f,q)).map(q=>polygon(q.ring));
  for(const ring of boundedResidualFaces(f.ring,clips,budget))out.push(face(ring,f.source,f.index,raise));
 }
 return out;
}
/** Cancel only edges within each physically connected grade layer. */
const groupsFor=(faces:DividerFace[],budget:MedianPolygonBudget)=>dividerAreaComponents(faces,budget,sourceHeight,
 (a,b,contact)=>compatibleReservationGrade(a,b,contact,sourceHeight));
const componentEdges=(groups:readonly DividerFace[][]):(readonly[P,P])[]=>
 groups.flatMap(g=>residualBoundaryEdges(g.map(f=>f.ring)));
/** An exterior edge owns a conservative 21cm curb band. A square end
 * covers corner joins; no transverse band is added at an internal station. */
function curbBand(edge:readonly[P,P]):XZ[]{
 const [a,b]=edge,dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),w=.21;
 if(len<EPS)return [];
 const ux=dx/len,uz=dz/len,nx=-uz*w,nz=ux*w;
 return [{x:a.x-ux*w+nx,z:a.z-uz*w+nz},{x:b.x+ux*w+nx,z:b.z+uz*w+nz},
 {x:b.x+ux*w-nx,z:b.z+uz*w-nz},{x:a.x-ux*w-nx,z:a.z-uz*w-nz}];
}
/** Full area first; finishes only after road exclusions and geometric union.
 * The global per-chunk work/vertex budget prevents unbounded polygon growth. */
export function planDividerAreas(candidates:readonly MedianStripSpec[],roads:readonly ResolvedRoadCorridor[],context:FootprintContext,roundabouts:readonly RoundaboutEnvelope[]=[],exclusions:readonly BoundedPolygon[]=[]):DividerAreaPlan{
 const budget=new MedianPolygonBudget(8_000_000,120_000);
 // Native crossing residuals own the same grade-compatible finite area as their rendered path.
 const roadIndex=new MedianFootprintIndex([...roads.flatMap(r=>roadTopFootprints(r,context)),...context.pedestrianPassages??[]]);
 const sidewalkIndex=new MedianFootprintIndex(context.sidewalkTops??[]);
 const physicalIndex=new FiniteBoundsIndex(exclusions.map(p=>({...p.bounds,polygon:p})));
 const concreteRaw:DividerFace[]=[];
 for(const m of candidates){
  const outline=dividerEnvelope(m);if(outline.length<3)continue;
  const bounds=polygonBounds(outline),pad=.25;
  const dx=m.bx-m.ax,dz=m.bz-m.az,len=Math.hypot(dx,dz),nx=m.taper?.nx??-dz/len,nz=m.taper?.nz??dx/len;
  const physical=physicalIndex.query(bounds);budget.charge(physical.length);
  const obstacles:BoundedPolygon[]=physical.map(p=>p.polygon);
  // Every grade-compatible road is considered, including the owner road;
  // unlike the old path no full-width longitudinal cut is substituted.
  const near=roadIndex.query({minX:bounds.minX-pad,maxX:bounds.maxX+pad,minZ:bounds.minZ-pad,maxZ:bounds.maxZ+pad});budget.charge(near.length);
  for(const r of near){
   // Every actual pavement polygon is authoritative, including adjacent
   // source subdivisions and crossing roads. The old 20cm transverse
   // reserve cut artificial strips through continuous islands.
   const overlap=medianRoadOverlap(m,r,0,0);
   if(overlap){const ring=overlap.map(v=>({x:m.ax+dx*v.t+nx*v.l,z:m.az+dz*v.t+nz*v.l}));if(Math.abs(signedPolygonArea(ring))>EPS)obstacles.push(polygon(ring));}
  }
  // Raised sidewalk tops are separate from the road datum. Clip only
  // their finite area at compatible median-top grade, without a buffer.
  const walks=sidewalkIndex.query(bounds);budget.charge(walks.length);
  for(const walk of walks){
   const overlap=medianRoadOverlap(m,walk,0,0,.10);
   if(overlap){const ring=overlap.map(v=>({x:m.ax+dx*v.t+nx*v.l,z:m.az+dz*v.t+nz*v.l}));if(Math.abs(signedPolygonArea(ring))>EPS)obstacles.push(polygon(ring));}
  }
  for(const rb of roundabouts){
   if(!ownsRoundaboutCore(rb.curve))continue;
   // Use the actual emitted outer ring chords, not a larger circumscribed disk.
   const radius=rb.outerRadiusM;
   if(bounds.minX>rb.info.cx+radius||bounds.maxX<rb.info.cx-radius||bounds.minZ>rb.info.cz+radius||bounds.maxZ<rb.info.cz-radius)continue;
   const n=rb.curve.segments,r=radius;
   const ring=Array.from({length:n},(_,i)=>{const a=i*2*Math.PI/n;return{x:rb.info.cx+r*Math.cos(a),z:rb.info.cz+r*Math.sin(a)};});
   // Clip the obstacle at the actual locally compatible grade, not at
   // either distant source-cell endpoint. Measured and inferred cores use
   // the same geometry rule; genuinely separate levels remain intact.
   const compatible=clipDividerCoreGrade(ring,p=>elevation(m,p)-.22-rb.ringLocalY);
   if(Math.abs(signedPolygonArea(compatible))>EPS)obstacles.push(polygon(compatible));
  }
  for(const ring of boundedResidualFaces(outline,obstacles,budget))concreteRaw.push(face(ring,m,concreteRaw.length));
 }
 const raw=union(concreteRaw,budget);
 // Establish one continuous height at actual shared interfaces before
 // perimeter extraction. A near-grade related station is not an island end.
 const components=groupsFor(raw,budget).map(g=>weldDividerFaces(g,sourceHeight,budget));
 const concrete=components.flat(),landscaped=landscapedComponents(components);
 const concreteEdges=componentEdges(components),turf:DividerFace[]=[],turfEdges:(readonly[P,P])[]=[];
 for(const group of landscaped){
  // Inset only this component's exterior. Other grade layers cannot
  // accidentally cut a curb through it, nor can differing source planes
  // suppress their own exterior band.
  const bands=componentEdges([group]).flatMap(edge=>{const ring=curbBand(edge);return ring.length?[{...polygonBounds(ring),ring}]:[];});
  const bandIndex=new FiniteBoundsIndex(bands),grass:DividerFace[]=[];
  for(const f of group){
   const clips=bandIndex.query(f).map(b=>polygon(b.ring));
   // If welding introduced a crease, split by the exact concrete centroid
   // triangles before insetting. Planar cells retain their original face.
   const planar=f.ring.every(p=>Math.abs(p.y-sourceHeight(f,p))<=1e-7);
   const center=faceCenter(f.ring);
   const pieces=planar?[f.ring]:f.ring.map((p,i)=>[center,p,f.ring[(i+1)%f.ring.length]]);
   for(const piece of pieces)for(const ring of boundedResidualFaces(piece,clips,budget)){
    const points=(signedPolygonArea(ring)<0?ring:[...ring].reverse()).map(p=>({...p,y:faceHeightAt(f,p)+.05}));
    grass.push({...polygonBounds(points),ring:points,source:f.source,index:f.index});
   }
  }
  // The component shares the already reconciled height field. Group by
  // actual physical contact to preserve holes and genuine turf neck cuts.
  const grassGroups=dividerAreaComponents(grass,budget,faceHeightAt);
  turf.push(...grass);
  turfEdges.push(...componentEdges(grassGroups));
 }
 return {concrete,turf,concreteEdges,turfEdges};
}

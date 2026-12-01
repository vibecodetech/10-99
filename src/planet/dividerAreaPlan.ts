/**
 * File: src/planet/dividerAreaPlan.ts — replacement physical divider area planner.
 * L3 pure local-metre topology; owns transient convex faces, not source data,
 * rendering or persistence. Depends on corridor types, medianTaperProfile.ts,
 * medianRoadFootprint.ts, medianFootprintIndex.ts, roundaboutCurvePlan.ts,
 * finitePolygonDifference.ts, medianPolygonBudget.ts, finiteBoundsIndex.ts.
 * Consumers dividerAreaMesh.ts and divider-area-reconstruction.ts.
 * Public planDividerAreas, DividerFace, DividerAreaPlan. WGS84 metadata retained.
 * Build uncapped finite envelopes, subtract real compatible road/core polygons,
 * union overlapping same-grade faces, then inset turf from the complete exterior.
 * No arbitrary bridging of uncovered land or genuine crossings. Deterministic
 * stable order; exact bounded spatial queries. Typed budget overflow explicitly
 * reported and fails the plan rather than reverting to independently rounded strips.
 * v0.1.102 consumes independent facing road-edge cells; finite water and
 * measured pavement obstacles, exact outer ring chords, actual contact grade
 * and zero extra reserve at defining pavement boundaries. Dependencies
 * dividerFaceContact.ts and dividerPhysicalExclusions.ts (caller contract).
 * v0.1.104 removes per-cell medianTurfSpan from production. Actual concrete
 * components select landscape once, then inset only the exposed perimeter.
 * dividerAreaComponents.ts owns material/grade connectivity. No empty face
 * enters the spatial union. No survey, cross-chunk union or arbitrary fill.
 * Tests divider-area-reconstruction.ts; knowledge recording-audit-register.md,
 * core-dependencies.md; CHANGELOG v0.1.101-alpha. Candidate.
 */
import type {MedianStripSpec,ResolvedRoadCorridor,RoundaboutEnvelope} from './chunkCorridorTypes.ts';
import {medianWidthAt} from './medianTaperProfile.ts';
import {dividerAreaComponents,landscapedComponents} from './dividerAreaComponents.ts';
import {medianRoadOverlap,roadTopFootprints,type FootprintContext} from './medianRoadFootprint.ts';
import {MedianFootprintIndex} from './medianFootprintIndex.ts';
import {ownsRoundaboutCore} from './roundaboutCurvePlan.ts';
import {signedPolygonArea,type XZ} from './finitePolygonDifference.ts';
import {boundedResidualFaces,MedianPolygonBudget,polygonBounds,type BoundedPolygon} from './medianPolygonBudget.ts';
import {FiniteBoundsIndex,type FiniteBounds} from './finiteBoundsIndex.ts';
import {residualBoundaryEdges} from './polygonResidualBoundary.ts';
import {dividerContactPoints} from './dividerFaceContact.ts';
import type {RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';

export type DividerFace=FiniteBounds&{ring:P[];source:MedianStripSpec;index:number};
export type DividerAreaPlan={concrete:DividerFace[];turf:DividerFace[];concreteEdges:readonly (readonly[P,P])[];turfEdges:readonly (readonly[P,P])[]};
const polygon=(ring:readonly XZ[]):BoundedPolygon=>({ring,bounds:polygonBounds(ring)});
const EPS=1e-8;
/** The raw finite section has straight ends: these are construction stations,
 * not finished physical island ends. No old cap emitter participates. */
function envelope(m:MedianStripSpec):P[]{
 const dx=m.bx-m.ax,dz=m.bz-m.az,len=Math.hypot(dx,dz);
 // The inference gate is not a material-span gate: threshold clipping can
 // legitimately leave less than 5cm of turf before the perimeter inset.
 if(len<=EPS)return [];
 const nx=m.taper?.nx??-dz/len,nz=m.taper?.nz??dx/len;
 const p=(end:boolean,side:number):P=>{
  const t=end?1:0,w=medianWidthAt(m,t)/2;
  return {x:(end?m.bx:m.ax)+side*nx*w,z:(end?m.bz:m.az)+side*nz*w,y:(end?m.yEnd:m.yStart)+.10};
 };
 // Clockwise in east/south coordinates produces upward top triangles.
 const ring=[p(false,-1),p(false,1),p(true,1),p(true,-1)];
 return signedPolygonArea(ring)<0?ring:ring.reverse();
}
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
function compatible(a:DividerFace,b:DividerFace):boolean{
 // A rotated shared station has overlapping AABBs even outside the
 // physical contact. Compare grade only on actual convex contact witnesses.
 const contact=dividerContactPoints(a.ring,b.ring);
 return contact.length>0&&contact.every(p=>Math.abs(elevation(a.source,p)-elevation(b.source,p))<=.03);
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
const groupsFor=(faces:DividerFace[],budget:MedianPolygonBudget)=>dividerAreaComponents(faces,budget,(f,p)=>elevation(f.source,p));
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
 const roadIndex=new MedianFootprintIndex(roads.flatMap(r=>roadTopFootprints(r,context)));
 const physicalIndex=new FiniteBoundsIndex(exclusions.map(p=>({...p.bounds,polygon:p})));
 const concreteRaw:DividerFace[]=[];
 for(const m of candidates){
  const outline=envelope(m);if(outline.length<3)continue;
  const bounds=polygonBounds(outline),pad=.25;
  const dx=m.bx-m.ax,dz=m.bz-m.az,len=Math.hypot(dx,dz),nx=m.taper?.nx??-dz/len,nz=m.taper?.nz??dx/len;
  const physical=physicalIndex.query(bounds);budget.charge(physical.length);
  const obstacles:BoundedPolygon[]=physical.map(p=>p.polygon);
  // Every grade-compatible road is considered, including the owner road;
  // unlike the old path no full-width longitudinal cut is substituted.
  const near=roadIndex.query({minX:bounds.minX-pad,maxX:bounds.maxX+pad,minZ:bounds.minZ-pad,maxZ:bounds.maxZ+pad});budget.charge(near.length);
  for(const r of near){
   // Defining pavement edges are exact physical boundaries; a transverse
   // reserve must not erode the divider beside its own carriageways.
   const defining=r.roadId!==undefined&&m.dividerBoundaryOwners?.includes(r.roadId);
   const overlap=medianRoadOverlap(m,r,0,defining?0:.2);
   if(overlap){const ring=overlap.map(v=>({x:m.ax+dx*v.t+nx*v.l,z:m.az+dz*v.t+nz*v.l}));if(Math.abs(signedPolygonArea(ring))>EPS)obstacles.push(polygon(ring));}
  }
  for(const rb of roundabouts){
   if(!ownsRoundaboutCore(rb.curve)||(!rb.curve.measured&&[m.yStart,m.yEnd].some(y=>Math.abs(y-.12-rb.ringLocalY)>.35)))continue;
   // Use the actual emitted outer ring chords, not a larger circumscribed disk.
   const radius=rb.outerRadiusM;
   if(bounds.minX>rb.info.cx+radius||bounds.maxX<rb.info.cx-radius||bounds.minZ>rb.info.cz+radius||bounds.maxZ<rb.info.cz-radius)continue;
   const n=rb.curve.segments,r=radius;
   obstacles.push(polygon(Array.from({length:n},(_,i)=>{const a=i*2*Math.PI/n;return{x:rb.info.cx+r*Math.cos(a),z:rb.info.cz+r*Math.sin(a)};})));
  }
  for(const ring of boundedResidualFaces(outline,obstacles,budget))concreteRaw.push(face(ring,m,concreteRaw.length));
 }
 const concrete=union(concreteRaw,budget),components=groupsFor(concrete,budget);
 // Classify the surviving physical component, not each original width cell.
 // The old per-cell turf slicing produced internal finish boundaries.
 const landscaped=landscapedComponents(components),grass=landscaped.flat();
 const concreteEdges=componentEdges(components),grassEdges=componentEdges(landscaped);
 // Inset the union perimeter, not each source strip. This also preserves
 // genuine disconnected concrete/grass components and holes cut by roads.
 const bands=grassEdges.flatMap(edge=>{const ring=curbBand(edge);return ring.length?[{...polygonBounds(ring),ring,edge}]:[];});
 const bandIndex=new FiniteBoundsIndex(bands),turf:DividerFace[]=[];
 for(const f of grass){
  const clips=bandIndex.query(f).filter(b=>b.edge.every(p=>Math.abs(p.y-elevation(f.source,p))<=.06)).map(b=>polygon(b.ring));
  for(const ring of boundedResidualFaces(f.ring,clips,budget))turf.push(face(ring,f.source,f.index,.05));
 }
 return {concrete,turf,concreteEdges,turfEdges:componentEdges(groupsFor(turf,budget))};
}

/**
 * File: src/planet/medianRoadFootprint.ts — finite road-top collision with inferred median profiles.
 * L3 pure metric topology; no meshes, source mutation, terrain or IO.
 * Depends on chunkCorridorTypes.ts, roadBoundaryPlan.ts, northFrontLanding.ts,
 * roadSurfaceTriangles.ts (types), medianTaperProfile.ts.
 * Consumer medianVehicleOpenings.ts; nativeCrossingPassage.ts provides shared pedestrian residuals for dividerAreaPlan.ts; topology supplies actual junction/landing context.
 * v0.1.83 roundaboutApproachTop.ts supplies the same residual approach triangles.
 * v0.1.97 assembled ring footprints emit once from the authoritative owner.
 * v0.1.96 use the same owned-core query as chunkRoadBuilder.ts, including
 * compact paved sectors and explicit closed rings; no zone-only mismatch.
 * Ordinary sidewalk reservations compare against the median top (+.10m),
 * while existing vehicle and native passage calls keep the legacy reference.
 * Public roadTopFootprints, medianRoadOverlap, medianRoadCut, FootprintContext, RoadTopFootprint.
 * v0.1.88 retain the actual clipped parameter polygon and road identity;
 * medianPairedEdgeFit.ts uses this to distinguish side encroachment.
 * v0.1.90 medianPolygonPlan.ts may extend the obstacle query chart to cover
 * final joined vertices; zero margin preserves legacy overlap behavior.
 * v0.1.102 accepts an exact zero-width terminal tip when the other end is
 * positive; production defining edge owners request zero transverse reserve.
 * Local east/up/south metres; station fraction and lateral metres for clipping.
 * v0.1.109 civilPavementClip.ts shares ground building exclusion with road mesh.
 * v0.1.106 shared roadEndpointOverhang is also consumed by dividerRoadEdges.ts.
 * v0.1.105 roadSharedSection keeps actual through-road endpoint slack in
 * parity with the live builder without exempting the third vehicle branch.
 * Road triangles match ordinary builder cross-sections/diagonal/end extensions,
 * or circular ring chords. No whole-road ID or angle exemption. Median uses
 * its finite unrounded variable-width envelope before final caps and joins.
 * Grade compatibility uses provisional 0.35m about owner road datum (median
 * reference minus 0.12m); same-level transverse reserve 0.2m, parallel zero
 * reserve to preserve verified narrow gaps. Reserve is bounded by expanded
 * road triangle AABB. No surveyed grades or post-join polygon union.
 * Deterministic; degenerate triangles ignored, nonfinite geometry explicit error.
 * Short anchored divider cells retain obstacle clipping below 5cm;
 * the actual finite area, not inference seed length, governs subtraction.
 * Tests median-road-footprints.ts, divider-short-overlap.ts and existing median regressions.
 * Knowledge world-reconstruction.md/core-dependencies.md; CHANGELOG v0.1.80.
 * Candidate; Cloudflare/owner validation pending.
 */
import {ownsRoundaboutCore} from './roundaboutCurvePlan.ts';
import {clipPavementTop,type PavementExclusionIndex} from './civilPavementClip.ts';
import {clipApproachTop} from './roundaboutApproachTop.ts';
import type {MedianStripSpec,ResolvedRoadCorridor,JunctionNodeInfo,RoundaboutEnvelope} from './chunkCorridorTypes.ts';
import {createRoadBoundaryPlan} from './roadBoundaryPlan.ts';
import type {LandingSections} from './northFrontLanding.ts';
import type {RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';
import {medianWidthAt} from './medianTaperProfile.ts';
export type FootprintContext={junctions:ReadonlyMap<string,JunctionNodeInfo>;landings:LandingSections;roundabouts?:readonly RoundaboutEnvelope[];groundExclusions?:PavementExclusionIndex;metric?:{metersPerLat:number;metersPerLon:number};pedestrianPassages?:readonly RoadTopFootprint[];sidewalkTops?:readonly RoadTopFootprint[]};
type Tri=readonly[P,P,P];
export type RoadTopFootprint={roadId?:string;tri:Tri;ux:number;uz:number;minX:number;maxX:number;minZ:number;maxZ:number};
type Param={t:number;l:number};
const EMPTY:FootprintContext={junctions:new Map(),landings:new Map()};
const cross=(a:P,b:P,c:P)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
const EPS=1e-9;
/** Use the exact road mesh triangle diagonal and horizontal endpoint slack. */
export function roadTopFootprints(r:ResolvedRoadCorridor,c:FootprintContext=EMPTY):RoadTopFootprint[]{
 if(r.isFootway||r.road.bridge)return [];
 const out:RoadTopFootprint[]=[];
 const append=(q:readonly[P,P,P,P],ux:number,uz:number,clipCore=false)=>{
  const core=clipCore?clipApproachTop(q,c.roundabouts??[]):null;
  const residual=!r.roundabout&&c.groundExclusions?clipPavementTop(q,core,c.groundExclusions):core;
  for(const tri of residual??[[q[0],q[1],q[2]],[q[0],q[2],q[3]]] as const){
   if(!tri.every(p=>[p.x,p.y,p.z].every(Number.isFinite)))throw Error('Nonfinite road footprint '+r.road.id);
   if(Math.abs(cross(...tri))<=EPS)continue;
   out.push({roadId:r.road.id,tri,ux,uz,minX:Math.min(...tri.map(p=>p.x)),maxX:Math.max(...tri.map(p=>p.x)),
    minZ:Math.min(...tri.map(p=>p.z)),maxZ:Math.max(...tri.map(p=>p.z))});
  }
 };
 const ring=r.roundabout,plan=ring?.curve;
 // Match the builder: non-owner source members cannot duplicate the core.
 if(ring?.sourceRoadIds&&ring.roadId!==r.road.id)return out;
 if(ring&&plan?.circular){
  // The emitted circular carriageway is annular, not its archived chord ribbon.
  const p=(radius:number,a:number):P=>({x:ring.info.cx+radius*Math.cos(a),z:ring.info.cz+radius*Math.sin(a),y:ring.ringLocalY});
  for(let i=0;i<plan.segments;i++){
   const a=i*2*Math.PI/plan.segments,b=(i+1)*2*Math.PI/plan.segments,mid=(a+b)/2;
   append([p(plan.innerRadiusM,b),p(plan.outerRadiusM,b),p(plan.outerRadiusM,a),p(plan.innerRadiusM,a)],-Math.sin(mid),Math.cos(mid));
  }
  return out;
 }
 const pts=r.pts,n=pts.length;
 const clipOwnedCore=Boolean(c.roundabouts?.some(rb=>ownsRoundaboutCore(rb.curve)));
 if(n<2)return out;
 const boundary=createRoadBoundaryPlan(r,c.junctions,c.landings);
 for(let i=0;i+1<n;i++){
  const span=boundary.span(i);if(!span)continue;
  // Exact same finite quad as the rendered ordinary pavement.
  append(span.quad,span.ux,span.uz,!r.roundabout&&clipOwnedCore);
 }
 return out;
}
/** Convex half-plane clipping in the median's owner-frame parameter chart.
 * Each test is affine; interpolate at the exact zero rather than sampling. */
function clip(poly:readonly Param[],distance:(p:Param)=>number):Param[]{
 if(!poly.length)return [];
 const out:Param[]=[];
 let a=poly[poly.length-1],da=distance(a);
 for(const b of poly){
  const db=distance(b);
  if((da>=0)!==(db>=0)){
   const u=da/(da-db);out.push({t:a.t+(b.t-a.t)*u,l:a.l+(b.l-a.l)*u});
  }
  if(db>=0)out.push(b);
  a=b;da=db;
 }
 return out;
}
/** Return the actual grade-compatible overlap in the finite owner frame. */
export function medianRoadOverlap(m:MedianStripSpec,road:RoadTopFootprint,queryMarginM=0,transverseReserveM=.2,gradeReferenceOffsetM=-.12):Param[]|null{
 const dx=m.bx-m.ax,dz=m.bz-m.az,len=Math.hypot(dx,dz);
 // Match the finite divider envelope degeneracy gate. A valid short
 // reservation fragment must still exclude its actual road overlap.
 if(len<=1e-8)return null;
 const nx=m.taper?.nx??-dz/len,nz=m.taper?.nz??dx/len;
 const h0=medianWidthAt(m,0)/2,h1=medianWidthAt(m,1)/2;
 if(![dx,dz,nx,nz,h0,h1,m.yStart,m.yEnd].every(Number.isFinite)||h0<0||h1<0||Math.max(h0,h1)<=EPS)throw Error('Invalid median footprint '+m.roadId);
 const world=(p:Param):P=>({x:m.ax+dx*p.t+nx*p.l,z:m.az+dz*p.t+nz*p.l,y:m.yStart+(m.yEnd-m.yStart)*p.t+gradeReferenceOffsetM});
 if(!Number.isFinite(gradeReferenceOffsetM)||!Number.isFinite(queryMarginM)||queryMarginM<0||!Number.isFinite(transverseReserveM)||transverseReserveM<0)throw RangeError('Invalid median obstacle query margin');
 // A padded chart bounds only the obstacle query, not actual divider area.
 const ext=queryMarginM/len,h=Math.max(h0,h1)+queryMarginM;
 let poly:Param[]=queryMarginM>0?[{t:-ext,l:-h},{t:1+ext,l:-h},{t:1+ext,l:h},{t:-ext,l:h}]:[{t:0,l:-h0},{t:1,l:-h1},{t:1,l:h1},{t:0,l:h0}];
 // Preserve narrow lane clearance for parallel roads. Unlike the old
 // blanket angle skip, a genuine positive-area overlap still cuts.
 const parallel=Math.abs((dx*road.ux+dz*road.uz)/len)>=.92,pad=parallel?0:transverseReserveM;
 const [a,b,c]=road.tri,det=cross(a,b,c),sign=Math.sign(det);
 for(const [u,v] of [[a,b],[b,c],[c,a]] as const){
  const edge=Math.hypot(v.x-u.x,v.z-u.z);
  poly=clip(poly,p=>sign*cross(u,v,world(p))+pad*edge);
  if(!poly.length)return null;
 }
 // Bound the transverse construction reserve at acute triangle corners.
 for(const f of [(p:P)=>p.x-road.minX+pad,(p:P)=>road.maxX+pad-p.x,
  (p:P)=>p.z-road.minZ+pad,(p:P)=>road.maxZ+pad-p.z]){
  poly=clip(poly,p=>f(world(p)));if(!poly.length)return null;
 }
 // The road plane and the median reference grade are affine in (t,l).
 // Clip to their compatible band rather than dropping a whole sloping way.
 const delta=(p:Param)=>{
  const w=world(p),u=cross(a,w,c)/det,v=cross(a,b,w)/det;
  return a.y+u*(b.y-a.y)+v*(c.y-a.y)-w.y;
 };
 poly=clip(poly,p=>.35-delta(p));
 poly=clip(poly,p=>.35+delta(p));
 if(poly.length<3)return null;
 const area=poly.reduce((sum,p,i)=>{const q=poly[(i+1)%poly.length];return sum+p.t*q.l-q.t*p.l;},0)/2;
 if(Math.abs(area)*len<=EPS)return null;
 return poly;
}
/** Legacy full cross-section cut for true openings or unresolved conflicts. */
export function medianRoadCut(m:MedianStripSpec,road:RoadTopFootprint):[number,number]|null{
 const poly=medianRoadOverlap(m,road);if(!poly)return null;
 const lo=Math.max(0,Math.min(...poly.map(p=>p.t))),hi=Math.min(1,Math.max(...poly.map(p=>p.t)));
 return hi-lo>EPS?[lo,hi]:null;
}

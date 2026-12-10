/**
 * File: src/planet/drainPavementCoverage.ts — conservative full-width pavement
 * containment for provisional drainage slabs, after pedestrian interval cuts.
 * L3 pure local metre geometry. Owns temporary coverage candidates only.
 * Depends on chunkCorridorTypes.ts, roadMiterSection.ts, northFrontLanding.ts,
 * roadCrossingIntervals.ts, roadSurfaceAppearance.ts, albertStreetEvidence.ts.
 * Consumer drainCoverPlan.ts; drainCoverHalfWidth also used by chunkDrainCoverGeometry.ts.
 * Public drainCoverHalfWidth, drainPavementCandidates, DrainPavementContext.
 * Contract: straight finite road/path/eligible sidewalk sections only; both
 * slab edges (including 0.24m bearing each side) must be inside one actual
 * ribbon at each admitted longitudinal station. No positive-width reserve
 * expands pavement; union of full-section intervals can cover several ways.
 * Road/path grade is linear in the local station; choose the lower transverse
 * pavement grade minus 0.015m. Reject special landings, uncertain mitered
 * sections, unpaved roads, circular approaches and sidewalk junction trims.
 * Conservative false negatives possible, including combined transverse
 * coverage by two adjacent ribbons. No survey, source changes, IO or mesh.
 * Tests drain-cover-continuity.ts; world-reconstruction.md/core-dependencies.md;
 * CHANGELOG v0.1.79. Candidate; exact Cloudflare validation pending.
 */
import type {ResolvedRoadCorridor,ResolvedWaterwaySegment,JunctionNodeInfo} from './chunkCorridorTypes.ts';
import {roadMiterSection} from './roadMiterSection.ts';
import {NORTH_FRONT_BEFORE,NORTH_FRONT_AFTER,type LandingSections} from './northFrontLanding.ts';
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';
import {roadSurfaceFinish} from './roadSurfaceAppearance.ts';
import {isAlbertContinuousApron} from '../world/albertStreetEvidence.ts';
export type DrainPavementContext={junctions:ReadonlyMap<string,JunctionNodeInfo>;landings:LandingSections};
export type DrainPavementCandidate={span:[number,number];distance:number;level:(t:number)=>{y:number;asl:number}};
export const drainCoverHalfWidth=(halfW:number):number=>halfW+.24;
const EMPTY:DrainPavementContext={junctions:new Map(),landings:new Map()};
const EPS=1e-8;
type Ribbon={start:number;end:number;left:number;right:number;step:number};

/** Intersect a finite longitudinal interval with a projected containment band.
 * A boundary-only point cannot establish positive-area slab coverage. */
function clip(span:[number,number],value:number,slope:number,lo:number,hi:number):boolean{
 if(hi<lo-EPS)return false;
 if(Math.abs(slope)<EPS)return value>=lo-EPS&&value<=hi+EPS;
 const a=(lo-value)/slope,b=(hi-value)/slope;
 span[0]=Math.max(span[0],Math.min(a,b));span[1]=Math.min(span[1],Math.max(a,b));
 return span[1]-span[0]>EPS;
}

/** The existing builder uses straight cross-sections for these admitted
 * spans. Exact miter geometry can be narrower or wider than a chord model;
 * refuse it rather than claiming coverage from an approximate rectangle. */
function straight(road:ResolvedRoadCorridor,i:number,nx:number,nz:number,c:DrainPavementContext):boolean{
 return [i,i+1].every(j=>{
  const s=roadMiterSection(road.pts,j,road.road.id,c.junctions,c.landings);
  const h=road.medianLaneProfile?.halfWidths[i]??road.halfW;
  return Math.abs((s.halfW??road.medianLaneProfile?.halfWidths[j]??road.halfW)-h)<EPS&&Math.abs(s.nx-nx)<EPS&&Math.abs(s.nz-nz)<EPS&&Math.abs(s.scale-1)<EPS;
 });
}

/** Enumerate only ribbon intervals that the production builder can emit.
 * Ordinary sidewalk endpoints at junctions may receive additional corner
 * trims, so do not infer enclosure from those uncertain intervals. */
function ribbons(road:ResolvedRoadCorridor,i:number,len:number,c:DrainPavementContext):Ribbon[]{
 const h=road.medianLaneProfile?.halfWidths[i]??road.halfW,result:Ribbon[]=[];
 const append=(spans:readonly (readonly[number,number])[],left:number,right:number,step:number,minLength:number)=>{
  for(const [a,b] of spans)if((b-a)*len>=minLength)result.push({start:a*len,end:b*len,left,right,step});
 };
 if(road.isFootway){
  append(pedestrianOpenSpans(road.footwayVehicleCuts?.[i]??[]),-h,h,0,0);
  return result;
 }
 // Road mesh is continuous through ordinary junctions; ignore the 12cm
 // endpoint overhang for conservative containment.
 append([[0,1]],-h,h,0,0);
 if([road.pts[i],road.pts[i+1]].some(p=>(c.junctions.get(p.key)?.count??1)>=2||c.junctions.get(p.key)?.continuation||c.landings.has(p.key)))return result;
 const width=road.isMajor?1.55:1.15;
 if(road.leftEdgeMode[i]==='sidewalk')append(pedestrianOpenSpans(road.leftSidewalkBreaks[i]),-h-width,-h,.16,.05);
 if(road.rightEdgeMode[i]==='sidewalk')append(pedestrianOpenSpans(road.rightSidewalkBreaks[i]),h,h+width,.16,.05);
 return result;
}

export function drainPavementCandidates(w:ResolvedWaterwaySegment,roads:readonly ResolvedRoadCorridor[],c:DrainPavementContext=EMPTY):DrainPavementCandidate[]{
 const out:DrainPavementCandidate[]=[],h=drainCoverHalfWidth(w.halfW);
 if(![w.a.e,w.a.s,w.b.e,w.b.s,w.len,w.nx,w.nz,h].every(Number.isFinite)||h<=0||w.len<.05)return out;
 const dx=w.b.e-w.a.e,dz=w.b.s-w.a.s;
 for(const road of roads){
  if(road.roundabout||road.road.bridge||road.road.highway==='steps'||roadSurfaceFinish(road.road)==='unpaved'||
     isAlbertContinuousApron(road.road)||[NORTH_FRONT_BEFORE,NORTH_FRONT_AFTER].includes(road.road.id))continue;
  for(let i=0;i+1<road.pts.length;i++){
   const a=road.pts[i],b=road.pts[i+1],len=Math.hypot(b.e-a.e,b.s-a.s);
   if(len<.05||road.segInRoundaboutZone[i]||road.halfW<=0)continue;
   // Cheap finite bounds before miter calculations, including the complete
   // possible sidewalk and slab bearing rather than midpoint-only search.
   const pad=Math.max(road.halfW,road.medianLaneProfile?.halfWidths[i]??0,road.medianLaneProfile?.halfWidths[i+1]??0)+1.55+h;
   if(Math.max(w.a.e,w.b.e)+pad<Math.min(a.e,b.e)||Math.min(w.a.e,w.b.e)-pad>Math.max(a.e,b.e)||
      Math.max(w.a.s,w.b.s)+pad<Math.min(a.s,b.s)||Math.min(w.a.s,w.b.s)-pad>Math.max(a.s,b.s))continue;
   const ux=(b.e-a.e)/len,uz=(b.s-a.s)/len,nx=-uz,nz=ux;
   if(!straight(road,i,nx,nz,c))continue;
   // Each pavement band is eroded by both projections of the slab half-width:
   // a complete lateral slab section, not merely a touching centerline,
   // must fit inside its finite longitudinal AND lateral bounds.
   const x=w.a.e-a.e,z=w.a.s-a.s,along=x*ux+z*uz,across=x*nx+z*nz;
   const alongSlope=dx*ux+dz*uz,acrossSlope=dx*nx+dz*nz;
   const alongPad=h*Math.abs(w.nx*ux+w.nz*uz),acrossPad=h*Math.abs(w.nx*nx+w.nz*nz);
   for(const r of ribbons(road,i,len,c)){
    const span:[number,number]=[0,1];
    if(!clip(span,along,alongSlope,r.start+alongPad,r.end-alongPad)||
       !clip(span,across,acrossSlope,r.left+acrossPad,r.right-acrossPad))continue;
    const level=(t:number)=>{
     const u=(along+alongSlope*t)/len,dy=b.y-a.y,da=b.rawElev-a.rawElev;
     const offset=road.layerY+r.step-.015;
     // Choose the lower cross-section edge grade so the cover never rises
     // above its supporting pavement solely due to transverse road slope.
     return {y:a.y+dy*u+offset-Math.abs(dy)*alongPad/len,
      asl:a.rawElev+da*u+offset-Math.abs(da)*alongPad/len};
    };
    const mid=(span[0]+span[1])/2;
    out.push({span,distance:Math.abs(across+acrossSlope*mid-(r.left+r.right)/2),level});
   }
  }
 }
 return out;
}

/**
 * File: src/planet/medianVehicleOpenings.ts — finite median/vehicle crossing cuts.
 * L3 topology; no meshes, terrain alteration, fabricated roads or persistence.
 * Depends on chunkCorridorTypes.ts types, roadCrossingIntervals.ts.
 * Consumer chunkCorridorTopology.ts; tests street-frontage-median.ts.
 * Public cutMedianVehicleOpenings; local metres, WGS84 endpoints, ASL.
 * Preserve original median grade and width on remaining spans; remove sections
 * across actual transverse same-level resolved nonbridge vehicle rectangles.
 * Exclude median owner and near-parallel carriageways. Exact visual/physical
 * top follows downstream emitter. No guarantee of surveyed island geometry.
 * Deterministic spatial grid, no IO. Knowledge recording-audit-register.md;
 * v0.1.63 retain source station identity only at unchanged endpoints.
 * v0.1.67 medianSpanLengthPolicy.ts retains source-provenanced short candidates;
 * v0.1.68 medianTaperProfile.ts preserves clipped endpoint widths and original lateral frame.
 * tests short-median-continuity.ts, narrow-median-taper.ts; CHANGELOG v0.1.68-alpha. Candidate.
 */
import type {MedianStripSpec,ResolvedRoadCorridor} from './chunkCorridorTypes.ts';
import {sliceMedianTaper} from './medianTaperProfile.ts';
import {canRetainMedianCandidate} from './medianSpanLengthPolicy.ts';
import {footwayVehicleCut,pedestrianOpenSpans} from './roadCrossingIntervals.ts';
type Segment={ax:number;az:number;bx:number;bz:number;len:number;halfW:number;roadId:string};
const CELL=24;
export function cutMedianVehicleOpenings(medians:readonly MedianStripSpec[],roads:readonly ResolvedRoadCorridor[]):MedianStripSpec[]{
 const grid=new Map<string,Segment[]>();
 // Use the resolved vehicle centreline and width, never a pedestrian path or
 // bridge (bridge ways are not in ordinary road corridors).
 for(const r of roads){
  if(r.isFootway||r.road.bridge)continue;
  for(let i=1;i<r.pts.length;i++){
   const a=r.pts[i-1],b=r.pts[i],len=Math.hypot(b.e-a.e,b.s-a.s);
   if(len<.05)continue;
   const s={ax:a.e,az:a.s,bx:b.e,bz:b.s,len,halfW:r.halfW,roadId:r.road.id},pad=r.halfW+.2;
   for(let x=Math.floor((Math.min(s.ax,s.bx)-pad)/CELL);x<=Math.floor((Math.max(s.ax,s.bx)+pad)/CELL);x++)
   for(let z=Math.floor((Math.min(s.az,s.bz)-pad)/CELL);z<=Math.floor((Math.max(s.az,s.bz)+pad)/CELL);z++){
    const key=x+'_'+z,list=grid.get(key)??[];list.push(s);grid.set(key,list);
   }
  }
 }
 const result:MedianStripSpec[]=[];
 for(const m of medians){
  const len=Math.hypot(m.bx-m.ax,m.bz-m.az);
  if(len<.05)continue;
  const segment={ax:m.ax,az:m.az,bx:m.bx,bz:m.bz,len,halfW:m.widthM/2};
  const pad=m.widthM/2+.2,seen=new Set<Segment>(),cuts:[number,number][]=[];
  for(let x=Math.floor((Math.min(m.ax,m.bx)-pad)/CELL);x<=Math.floor((Math.max(m.ax,m.bx)+pad)/CELL);x++)
  for(let z=Math.floor((Math.min(m.az,m.bz)-pad)/CELL);z<=Math.floor((Math.max(m.az,m.bz)+pad)/CELL);z++)
  for(const s of grid.get(x+'_'+z)??[]){
   if(seen.has(s)||s.roadId===m.roadId)continue;seen.add(s);
   const parallel=Math.abs(((m.bx-m.ax)*(s.bx-s.ax)+(m.bz-m.az)*(s.bz-s.az))/(len*s.len));
   if(parallel>=.92)continue;
   const cut=footwayVehicleCut(segment,s,m.taper);
   if(cut)cuts.push(cut);
  }
  if(!cuts.length){result.push(m);continue;}
  // Both concrete and grass emitters consume these same cut spans; retain the
  // original longitudinal elevations, no unsupported phantom median collider.
  const at=(a:number,b:number,t:number)=>a+(b-a)*t;
  for(const [a,b] of pedestrianOpenSpans(cuts)){
   // Only surviving source endpoints qualify short remnants for the join pass.
   if(!canRetainMedianCandidate((b-a)*len,Boolean((a===0&&m.startStation)||(b===1&&m.endStation))))continue;
   result.push({...m,...sliceMedianTaper(m,a,b),startStation:a===0?m.startStation:undefined,endStation:b===1?m.endStation:undefined,ax:at(m.ax,m.bx,a),az:at(m.az,m.bz,a),bx:at(m.ax,m.bx,b),bz:at(m.az,m.bz,b),
    lat1:at(m.lat1,m.lat2,a),lon1:at(m.lon1,m.lon2,a),lat2:at(m.lat1,m.lat2,b),lon2:at(m.lon1,m.lon2,b),
    yStart:at(m.yStart,m.yEnd,a),yEnd:at(m.yStart,m.yEnd,b),aslStart:at(m.aslStart,m.aslEnd,a),aslEnd:at(m.aslStart,m.aslEnd,b)});
  }
 }
 return result;
}

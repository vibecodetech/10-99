/**
 * File: src/planet/measuredCorridorPavements.ts — local measured pavement topology.
 * L3 derives finite polygons from owner evidence and archived roads. No mesh,
 * terrain mutation, cadastral ownership or network. Consumers chunkCorridorTopology.ts,
 * measuredPavementGeometry.ts, corridorPropClearance.ts, chunkResidencyPlan.ts.
 * Depends on princessMargaretMeasuredEvidence.ts, princessMargaretCorridorEvidence.ts,
 * chunkCorridorTypes.ts. Local east/south/up metres and WGS84 degrees.
 * Depends also on reconciledCivilWayEvidence.ts for exact native station correspondence.
 * Public resolveMeasuredPavements, suppressMeasuredMedians, cutMeasuredPedestrianSpans,
 * pointInMeasuredPavement. Deterministic. Preserve actual wet intervals,
 * do not alter raw centerlines; finite scope and approximate georegistration.
 * Tests measured-princess-margaret.ts; recording-audit-register.md;
 * v0.1.54 conservative segment bounds and merged contiguous pedestrian cut samples.
 * Widened median profiles use canonical road/sidewalk cross-sections for the
 * existing sampled measured-pavement cut; ordinary spans retain legacy behavior.
 * CHANGELOG v0.1.52–0.1.54. v0.1.53 corrects Local chart coordinate fields
 * after exact Cloudflare typecheck failure. Candidate, survey and owner acceptance open.
 * v0.1.63 measured median cuts discard station provenance on new endpoints.
 * v0.1.67 medianSpanLengthPolicy.ts and short-median-continuity.ts preserve qualifying short remnants.
 * v0.1.68 medianTaperProfile.ts interpolates finite clipped widths; tests narrow-median-taper.ts.
 */
import {sliceMedianTaper} from './medianTaperProfile.ts';
import {createRoadBoundaryPlan} from './roadBoundaryPlan.ts';
import {sidewalkOuterPoint} from './roadSidewalkBoundary.ts';
import type {JunctionNodeInfo} from './chunkCorridorTypes.ts';
import type {LandingSections} from './northFrontLanding.ts';
import {canRetainMedianCandidate} from './medianSpanLengthPolicy.ts';
import {PM_MEASURED,PM_PAIR} from '../world/princessMargaretMeasuredEvidence.ts';
import {reconciledCivilStation} from '../world/reconciledCivilWayEvidence.ts';
import {princessMargaretDividedCarriageway} from '../world/princessMargaretCorridorEvidence.ts';
import {pointToSegmentDist2D,type ResolvedRoadCorridor,type MedianStripSpec,type ResolvedChunkCorridor} from './chunkCorridorTypes.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
export type PavementPoint={x:number;y:number;z:number};
export type MeasuredPavement={id:string;name:string;ring:PavementPoint[]};
type Local=ResolvedChunkCorridor['toLocalRaw'];
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
function atLat(r:ResolvedRoadCorridor,lat:number){
 for(let i=1;i<r.pts.length;i++){
  const a=r.pts[i-1],b=r.pts[i];
  if(lat<Math.min(a.lat,b.lat)-1e-10||lat>Math.max(a.lat,b.lat)+1e-10||Math.abs(a.lat-b.lat)<1e-10)continue;
  const t=Math.max(0,Math.min(1,(lat-a.lat)/(b.lat-a.lat)));
  return {x:mix(a.e,b.e,t),z:mix(a.s,b.s,t),y:mix(a.y,b.y,t)+r.layerY};
 }
 return null;
}
/** Shared geometric evidence activates only on the archived paired ways. */
export function resolveMeasuredPavements(chunk:NarcoChunkData,roads:ResolvedRoadCorridor[],local:Local,my:number,mx:number):MeasuredPavement[]{
 const east=roads.find(r=>r.road.id==='w_25977641'),west=roads.find(r=>r.road.id==='w_376125506');
 if(!east||!west||!princessMargaretDividedCarriageway(east.road)||!princessMargaretDividedCarriageway(west.road))return [];
 const out:MeasuredPavement[]=[];
 // Use every resolved centerline vertex between real channel ends, plus
 // measured station and taper stations. Only the station has measured width.
 for(const [n,[lo,hi]] of PM_MEASURED.dryIntervals.entries()){
  const station=PM_MEASURED.sectionLat;
  const lats=[...new Set([lo,hi,...[...east.pts,...west.pts].map(p=>p.lat).filter(v=>v>lo&&v<hi),
    ...[station-.00010,station,station+.00010].filter(v=>v>lo&&v<hi)])].sort((a,b)=>a-b);
  const rows:{w:PavementPoint;e:PavementPoint}[]=[];
  for(const lat of lats){
   const w=atLat(west,lat),e=atLat(east,lat);if(!w||!e)continue;
   // Dry gap spans the two centre lines, overlapping the existing ribbons
   // below their surface. Taper the measured full width to ordinary geometry.
   const factor=Math.max(0,1-Math.abs(lat-station)/.00010);
   const middle=(w.x+e.x)/2,half=PM_MEASURED.totalWidthM/2;
   rows.push({w:{...w,x:mix(w.x,middle-half,factor),y:w.y-.012},
    e:{...e,x:mix(e.x,middle+half,factor),y:e.y-.012}});
  }
  for(let i=1;i<rows.length;i++){
   const a=rows[i-1],b=rows[i];
   out.push({id:'pm-dry-'+n+'-'+i,name:'Princess Margaret measured paved corridor',ring:[a.w,a.e,b.e,b.w]});
  }
 }
 // Measured Saint Joseph approach at the junction, not the whole street.
 // Use its local centreline and an evidence-width quad for the first 12 m
 // east of the shared junction; taper to the existing ribbon at 24 m.
 const side=roads.find(r=>r.road.id==='w_113653030');
 if(side){
  const station=reconciledCivilStation(side.road,[17.505975,-88.196173]);
  const origin=station?side.pts.find(p=>p.lat===station[0]&&p.lon===station[1]):undefined;
  const next=side.pts.filter(p=>p.e>(origin?.e??Infinity)).sort((a,b)=>a.e-b.e)[0];
  if(origin&&next){
   const dx=next.e-origin.e,dz=next.s-origin.s,len=Math.hypot(dx,dz);
   if(len>.1){
    const ux=dx/len,uz=dz/len,nx=-uz,nz=ux;
    const row=(d:number,half:number)=>{
     const x=origin.e+ux*d,z=origin.s+uz*d;
     const g=local(origin.lat-uz*d/my,origin.lon+ux*d/mx);
     const y=d===0?origin.y+side.layerY-.015:Math.max(.32,g.rawElev)-g.curveDrop+side.layerY-.015;
     return [{x:x-nx*half,y,z:z-nz*half},{x:x+nx*half,y,z:z+nz*half}];
    };
    const a=row(0,PM_MEASURED.saintJosephWidthM/2),b=row(12,PM_MEASURED.saintJosephWidthM/2),c=row(24,side.halfW);
    out.push({id:'st-joseph-approach-0',name:'Saint Joseph measured approach',ring:[a[0],a[1],b[1],b[0]]},
     {id:'st-joseph-approach-1',name:'Saint Joseph measured approach',ring:[b[0],b[1],c[1],c[0]]});
   }
  }
 }
 // Digitize the actual concave paved apron, not a rectangular parking lot.
 // Source location is a provisional registration at the lower service entry.
 const service=chunk.roads.find(r=>r.id==='w_295699817');
 const apronStation=service?reconciledCivilStation(service,PM_MEASURED.apronAnchor):null;
 if(apronStation){
  const anchor=local(...apronStation),scale=PM_MEASURED.apronPixelScaleM;
  const ring=PM_MEASURED.apronPixels.map(([px,py])=>{
   // The resolved chart returns east/south, not CorridorVertex e/s.
   const x=anchor.east+east.halfW+(px-832)*scale,z=anchor.south+(py-596)*scale;
   // Drape vertices to the nearest existing resolved vehicle support;
   // preserve its longitudinal grade rather than flat sea-level pavement.
   let best=Infinity,y=anchor.elev+east.layerY;
   for(const r of roads)if(!r.isFootway)for(let i=1;i<r.pts.length;i++){
    const a=r.pts[i-1],b=r.pts[i],q=pointToSegmentDist2D(x,z,a.e,a.s,b.e,b.s);
    if(q.dist<best){best=q.dist;y=mix(a.y,b.y,q.t)+r.layerY;}
   }
   return {x,y:y-.015,z};
  });
  out.push({id:'ssb-apron',name:'Social Security Board measured paved access',ring});
 }
 return out;
}
/** Suppress only inferred green strips on the observed dry reaches, retaining
 * original portions outside those intervals. Water geometry is not modified. */
export function suppressMeasuredMedians(medians:MedianStripSpec[]):MedianStripSpec[]{
 const result:MedianStripSpec[]=[];
 for(const m of medians){
  if(!PM_PAIR.has(m.roadId)||m.roadName!=='Princess Margaret Drive Median'){result.push(m);continue;}
  let spans:[[number,number]]|[number,number][]=[[0,1]];
  const d=m.lat2-m.lat1;
  if(Math.abs(d)<1e-12){if(!PM_MEASURED.dryIntervals.some(([lo,hi])=>m.lat1>=lo&&m.lat1<=hi))result.push(m);continue;}
  for(const [lo,hi] of PM_MEASURED.dryIntervals){
   const a=Math.min((lo-m.lat1)/d,(hi-m.lat1)/d),b=Math.max((lo-m.lat1)/d,(hi-m.lat1)/d);
   spans=spans.flatMap(([x,y])=>b<=x||a>=y?[[x,y]]: [[x,Math.max(x,a)],[Math.min(y,b),y]].filter(([u,v])=>v>u) as [number,number][]);
  }
  // Preserve only source-provenanced short remnants for final seam validation.
  for(const [a,b] of spans)if(canRetainMedianCandidate((b-a)*Math.hypot(m.bx-m.ax,m.bz-m.az),Boolean((a===0&&m.startStation)||(b===1&&m.endStation))))result.push({...m,...sliceMedianTaper(m,a,b),
   // A clipped edge is not the original shared source station.
   startStation:a===0?m.startStation:undefined,endStation:b===1?m.endStation:undefined,
   ax:mix(m.ax,m.bx,a),az:mix(m.az,m.bz,a),bx:mix(m.ax,m.bx,b),bz:mix(m.az,m.bz,b),
   lat1:mix(m.lat1,m.lat2,a),lon1:mix(m.lon1,m.lon2,a),lat2:mix(m.lat1,m.lat2,b),lon2:mix(m.lon1,m.lon2,b),
   yStart:mix(m.yStart,m.yEnd,a),yEnd:mix(m.yStart,m.yEnd,b),aslStart:mix(m.aslStart,m.aslEnd,a),aslEnd:mix(m.aslStart,m.aslEnd,b)});
 }
 return result;
}
export function pointInMeasuredPavement(p:MeasuredPavement,x:number,z:number,radius=0):boolean{
 let inside=false;
 for(let i=0,j=p.ring.length-1;i<p.ring.length;j=i++){
  const a=p.ring[i],b=p.ring[j];
  if(pointToSegmentDist2D(x,z,a.x,a.z,b.x,b.z).dist<=radius+.001)return true;
  if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)inside=!inside;
 }
 return inside;
}
/** Cut raised pedestrian geometry on the measured pavement, at <=0.25m
 * resolution. Only finite overlaps are removed; no whole-way deletion. */
export function cutMeasuredPedestrianSpans(roads:ResolvedRoadCorridor[],pavements:MeasuredPavement[],junctions:ReadonlyMap<string,JunctionNodeInfo>=new Map(),landings:LandingSections=new Map()){
 if(!pavements.length)return;
 // Reject remote road segments before expensive sub-metre polygon sampling.
 // Conservative bounds include full sidewalk/footway width and tolerance.
 const bounds=pavements.map(p=>({p,minX:Math.min(...p.ring.map(v=>v.x)),maxX:Math.max(...p.ring.map(v=>v.x)),minZ:Math.min(...p.ring.map(v=>v.z)),maxZ:Math.max(...p.ring.map(v=>v.z))}));
 for(const r of roads){
  const profile=r.medianLaneProfile?.halfWidths;
  const plan=profile?.some(h=>Math.abs(h-r.halfW)>1e-7)?createRoadBoundaryPlan(r,junctions,landings):undefined;
  for(let i=1;i<r.pts.length;i++){
  const a=r.pts[i-1],b=r.pts[i],len=Math.hypot(b.e-a.e,b.s-a.s);if(len<.05)continue;
  const changed=!!plan&&[i-1,i].some(j=>Math.abs((profile?.[j]??r.halfW)-r.halfW)>1e-7);
  const sections=changed?plan!.sections:undefined;
  const pad=sections?Math.max(...[i-1,i].map(j=>((sections[j].halfW??r.halfW)+1.56)*sections[j].scale)):r.halfW+1.56;
  const candidates=bounds.filter(q=>q.maxX>=Math.min(a.e,b.e)-pad&&q.minX<=Math.max(a.e,b.e)+pad&&q.maxZ>=Math.min(a.s,b.s)-pad&&q.minZ<=Math.max(a.s,b.s)+pad);
  if(!candidates.length)continue;
  const nx=-(b.s-a.s)/len,nz=(b.e-a.e)/len,k=i-1;
  const n=Math.ceil(len/.25);
  const cut=(offset:number,half:number,output:[number,number][],left?:boolean)=>{
   // The widened sidewalk follows the real mitered section, not a constant
   // offset from the old centreline. Keep the legacy sampling for other spans.
   const edges=sections&&left!==undefined?[i-1,i].map(j=>{const s=sections[j],inner=left?s.left:s.right,outer=sidewalkOuterPoint(s,left,half*2);return {x:(inner.x+outer.x)/2,z:(inner.z+outer.z)/2,radius:Math.hypot(inner.x-outer.x,inner.z-outer.z)/2};}):undefined;
   // Merge adjacent hit cells as they are found; exact same sample union,
   // fewer interval objects and less downstream sorting/serialization work.
   let start=-1;
   for(let j=0;j<n;j++){
    const t=(j+.5)/n,x=edges?mix(edges[0].x,edges[1].x,t):mix(a.e,b.e,t)+nx*offset,z=edges?mix(edges[0].z,edges[1].z,t):mix(a.s,b.s,t)+nz*offset;
    const radius=edges?Math.max(edges[0].radius,edges[1].radius):half;
    const hit=candidates.some(q=>pointInMeasuredPavement(q.p,x,z,radius));
    if(hit&&start<0)start=j;
    if(!hit&&start>=0){output.push([start/n,j/n]);start=-1;}
   }
   if(start>=0)output.push([start/n,1]);
  };
  if(r.isFootway){if(r.footwayVehicleCuts)cut(0,r.halfW,r.footwayVehicleCuts[k]);continue;}
  const sw=r.isMajor?1.55:1.15;
  if(r.leftEdgeMode[k]==='sidewalk')cut(-(r.halfW+sw/2),sw/2,r.leftSidewalkBreaks[k],true);
  if(r.rightEdgeMode[k]==='sidewalk')cut(r.halfW+sw/2,sw/2,r.rightSidewalkBreaks[k],false);
  }
 }
}

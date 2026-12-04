/**
 * File: src/planet/buildingFoundationPlan.ts — finite dry foundation contact plan.
 * Purpose: close the exposed part of a slab perimeter without dropping an
 * entire section merely because its other end meets terrain.
 * Responsibilities: preserve the aperture, sample bounded dry grade, split
 * mixed/curved/invalid spans, and plan positive-height finite skirt faces.
 * Non-responsibilities: structural bearing design, terrain edits, water fill,
 * excavation, source surveying, mesh/collider writes or player state.
 * Layer L3 pure read-only planning; caller owns shell/terrain and emitted data.
 * Depends on buildingAperture.ts and ../constants.ts; consumed by
 * buildingFoundationSkirt.ts. Public planDryFoundation, FoundationPlan.
 * Units local east/up/south metres, WGS84 degrees, ASL. Deterministic, no IO.
 * Invariants: preserve .12m aperture margins, .05m burial allowance, 1.2m
 * maximum exposed gap; never bridge sampled wet/invalid/excessive terrain.
 * Initial stations <=.75m apart; midpoint test and bounded local subdivision
 * to .0625m. Coalesce only continuous nearly collinear faces, within .005m
 * and 3m run, retaining every internal endpoint witness. Probe budget
 * exhaustion returns explicit unresolved plan, no writes.
 * Limits: bounded samples cannot prove unsampled terrain or actual foundation
 * structure. Mixed dry spans taper beneath grounded terrain; no DEM mutation.
 * Tests tests/building-foundation-continuity.ts, building-foundation-skirt.ts,
 * building-entry-vertical-access.ts. Knowledge consolidated-repair-working.md;
 * CHANGELOG.md. R41 candidate; full native/browser validation pending.
 */
import {doorInterval,type InteriorPoint,type InteriorShell} from './buildingAperture.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';

const SPACING=.75,MIN_SPAN=.0625,MAX_PROBES=8192,MAX_INITIAL_SPANS=2048;
const MAX_GAP=1.2,EXPOSED=.025,BURY=.05,MIN_FACE=.005;
const MAX_FACE_RUN=3,MERGE_TOLERANCE=.005;
export type FoundationEndpoint={point:InteriorPoint;bottomY:number;lat:number;lon:number;curve:number};
export type FoundationSegment={a:FoundationEndpoint;b:FoundationEndpoint};
export type FoundationPlan={topY:number;segments:readonly FoundationSegment[];grounded:number;unresolved:number;sampleCount:number;budgetLimited:boolean};
type Station={point:InteriorPoint;lat:number;lon:number;curve:number;ground:number|null};
type Span={a:InteriorPoint;b:InteriorPoint;len:number;start:number;end:number;count:number};

/** Preflight the aperture and every span before sampling or emitting geometry. */
function foundationSpans(ring:readonly InteriorPoint[],s:InteriorShell):Span[]|null{
 if(ring.length<3||!Number.isInteger(s.entryEdge)||s.entryEdge<0||s.entryEdge>=ring.length||
    ![s.floorY,s.lat,s.lon,s.my,s.mx].every(Number.isFinite)||s.my<=0||s.mx<=0||
    ring.some(p=>![p.e,p.s].every(Number.isFinite)))throw Error('Invalid foundation frame');
 const spans:Span[]=[];
 let initial=0;
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],len=Math.hypot(b.e-a.e,b.s-a.s);
  if(!Number.isFinite(len))throw Error('Invalid foundation edge');
  // Use exactly the same opening interval and preserved historical jamb margin.
  const d=i===s.entryEdge?doorInterval(len,s.doorWidth,s.doorCenterM):null;
  if(i===s.entryEdge&&!d)throw Error('Invalid foundation door aperture');
  if(len<=1e-6)continue;
  const ranges=d?[[0,Math.max(0,d.start-.12)],[Math.min(len,d.end+.12),len]]:[[0,len]];
  for(const [start,end] of ranges){
   if(end-start<=1e-6)continue;
   const count=Math.ceil((end-start)/SPACING);
   initial+=count;
   // Do not silently coarsen large buildings or allocate unbounded samples.
   if(initial>MAX_INITIAL_SPANS)return null;
   spans.push({a,b,len,start,end,count});
  }
 }
 return spans;
}

/** Plan a dry finite skirt with continuous mesh/barrier endpoints. A grounded
 * end does not invalidate a dry exposed section; taper it just below slab top.
 * If a midpoint exposes a hole or unsupported terrain, refine locally instead
 * of bridging it or discarding the entire original section. */
export function planDryFoundation(ring:readonly InteriorPoint[],s:InteriorShell,
 sample:(lat:number,lon:number)=>number):FoundationPlan{
 const topY=s.floorY-.15,spans=foundationSpans(ring,s);
 const segments:FoundationSegment[]=[];
 let grounded=0,unresolved=0,sampleCount=0,budgetLimited=false;
 if(!spans)return {topY,segments,grounded,unresolved:1,sampleCount,budgetLimited:true};
 // A dry sample above the slab underside is a grounded endpoint, not a
 // rejection. Excessive exposed height and wet/nonfinite samples are invalid.
 const valid=(p:Station)=>p.ground!==null&&topY-p.ground<=MAX_GAP;
 const exposed=(p:Station)=>p.ground!==null&&topY-p.ground>EXPOSED;
 const endpoint=(p:Station):FoundationEndpoint=>({point:p.point,lat:p.lat,lon:p.lon,curve:p.curve,
  bottomY:Math.min(topY-MIN_FACE,p.ground!-BURY)});
 for(const span of spans){
  // Dense contact probes need not multiply flat wall draw geometry. Merge
  // adjacent accepted faces only along this original wall span. Preserve all
  // intervening endpoints within 5mm of the new chord and never bridge a gap.
  let group:FoundationEndpoint[]=[];
  const append=(a:FoundationEndpoint,b:FoundationEndpoint)=>{
   const first=group[0],previous=group.at(-1);
   if(first&&previous?.point===a.point){
    const run=Math.hypot(b.point.e-first.point.e,b.point.s-first.point.s);
    if(run<=MAX_FACE_RUN&&group.every(p=>{
     const t=Math.hypot(p.point.e-first.point.e,p.point.s-first.point.s)/run;
     return Math.abs(first.bottomY+(b.bottomY-first.bottomY)*t-p.bottomY)<=MERGE_TOLERANCE;
    })){
     group.push(b);segments[segments.length-1]={a:first,b};return;
    }
   }
   group=[a,b];segments.push({a,b});
  };
  const cache=new Map<number,Station>();
  const at=(station:number):Station=>{
   const prior=cache.get(station);if(prior)return prior;
   const point={e:span.a.e+(span.b.e-span.a.e)*station/span.len,s:span.a.s+(span.b.s-span.a.s)*station/span.len};
   const lat=s.lat-point.s/s.my,lon=s.lon+point.e/s.mx,curve=(point.e*point.e+point.s*point.s)/(2*WGS84_MEAN_RADIUS);
   // Explicit global per-shell budget: incomplete coverage cannot certify a plan.
   let ground:number|null=null;
   if(sampleCount>=MAX_PROBES)budgetLimited=true;
   else{
    sampleCount++;
    const asl=sample(lat,lon);
    if(Number.isFinite(asl)&&asl>=0&&Number.isFinite(asl-curve))ground=asl-curve;
   }
   const p={point,lat,lon,curve,ground};cache.set(station,p);return p;
  };
  const solve=(start:number,end:number):void=>{
   if(budgetLimited)return;
   const mid=(start+end)/2,p=at(start),q=at(end),m=at(mid);
   if(budgetLimited)return;
   const pv=valid(p),qv=valid(q),mv=valid(m);
   // Entirely unsupported sampled intervals remain explicitly unresolved.
   if(!pv&&!qv&&!mv){unresolved++;return;}
   if(pv&&qv&&mv){
    const pe=exposed(p),qe=exposed(q),me=exposed(m);
    if(!pe&&!qe&&!me){grounded++;return;}
    const a=endpoint(p),b=endpoint(q);
    // Keep a midpoint burial reserve of .025m wherever terrain is exposed.
    // Both grounded ends with an exposed interior need a real split.
    const midpointBottom=(a.bottomY+b.bottomY)/2;
    if(!(!pe&&!qe&&me)&&midpointBottom<=Math.min(topY,m.ground!-.025)+1e-9){
     append(a,b);return;
    }
   }
   // Mixed wet/invalid/too-high samples and low dry midpoints require a
   // finer finite check. Unresolved residuals are never filled speculatively.
   if(end-start<=MIN_SPAN){unresolved++;return;}
   solve(start,mid);solve(mid,end);
  };
  for(let i=0;i<span.count&&!budgetLimited;i++){
   solve(span.start+(span.end-span.start)*i/span.count,span.start+(span.end-span.start)*(i+1)/span.count);
  }
  if(budgetLimited)break;
 }
 return {topY,segments:budgetLimited?[]:segments,grounded:budgetLimited?0:grounded,
  unresolved:budgetLimited?unresolved+1:unresolved,sampleCount,budgetLimited};
}

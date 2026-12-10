/**
 * L3 local provisional width reconciliation for uniquely paired straight ground passages with full
 * longitudinal evidence on every adjustable passage. Consumed by roadBuildingWidthFit.ts before mesh.
 * Depends on the finite spatial index and immutable source geometry. No IO,
 * source mutation, measured-width adjustment, junction or median creation.
 * Metres; only already corroborated unmeasured narrow estimates are mutable.
 * Protected resolved source widths can constrain a unique provisional peer
 * even when the protected road extends beyond both or either of its ends;
 * they are never changed, and their width is not subject to the provisional floor.
 * Strictly collinear monotone source subdivisions use their unchanged endpoint chord.
 * Parallel source chords separated longitudinally by more than 1m cannot
 * create competing station evidence; close ends and uncertain geometry still block.
 * Raw grade/structure and contradictory travel tags are protected; raw dimensions
 * never authorize an adjustable fit. Ambiguous, curved, connected or infeasible
 * arrangements remain unresolved.
 * A nominal straight ribbon fit is not survey or emitted mesh certification.
 */
import {FiniteBoundsIndex,type FiniteBounds} from './finiteBoundsIndex.ts';
import {permitsGroundCorridorEvidence,permitsProvisionalGroundFit,broadSourceDirection} from './roadProvisionalWidthEvidence.ts';
import {hasRoundaboutIdentity} from './roundaboutCurvePlan.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
type P={x:number;z:number};
type Entry=FiniteBounds&{r:NarcoRoad;axis?:readonly [P,P];width?:number;adjustable?:boolean;eligible:boolean;classified?:boolean};
export type StraightWidthDecision={roadId:string;originalWidthM:number;widthM:number;reason:'paired-straight-width-fit'|'unresolved-paired-minimum-width'};
const norm=(v:string|undefined)=>(v??'').trim().toLowerCase().replace(/\s+/g,' ');
const same=(a:NarcoRoad,b:NarcoRoad)=>a.highway===b.highway&&((!!norm(a.name)&&norm(a.name)===norm(b.name))||(!!norm(a.ref)&&norm(a.ref)===norm(b.ref)));
// A protected width may carry raw dimensions, but must not be a grade-separated peer.
const reverse=(r:NarcoRoad)=>broadSourceDirection(r)??0;
const cross=(a:P,b:P)=>a.x*b.z-a.z*b.x;
const dot=(a:P,b:P)=>a.x*b.x+a.z*b.z;
const sub=(a:P,b:P)=>({x:a.x-b.x,z:a.z-b.z});
/** Treat a straight source subdivision as the same finite chord. Only
 * projection roundoff is tolerated: do not flatten real bends, repeats,
 * short discarded edges, overshoots or backtracking. The original vertices
 * remain in the source and in all shared-node checks. */
function straightChord(pts:readonly P[]):readonly [P,P]|undefined{
 const start=pts[0],end=pts.at(-1)!;
 const d=sub(end,start),len=Math.hypot(d.x,d.z);
 if(!Number.isFinite(len)||len<.05)return undefined;
 const u={x:d.x/len,z:d.z/len};
 let previous=0;
 for(let i=1;i<pts.length;i++){
  const delta=sub(pts[i],start),station=i===pts.length-1?len:dot(delta,u);
  if(Math.abs(cross(u,delta))>1e-7||station-previous<.05||station>len)return undefined;
  previous=station;
 }
 return [start,end];
}
// Use the same numerical station tolerance for both adjustable-coverage paths.
const STATION_EPS=1e-6;
const covers=(s:number[],len:number)=>s[0]<=STATION_EPS&&s[1]>=len-STATION_EPS;
/** Exclude only demonstrably disjoint straight, unconnected parallel peers.
 * A 1m longitudinal guard conservatively retains terminal proximity. This
 * is a station-evidence filter, not a third-party pavement clearance proof.
 * Curves, skew, ambiguous identity incidence and protected junctions stay
 * in the candidate set. Do not discard solely from a lateral distance. */
function stationDisjoint(a:Entry,b:Entry):boolean{
 if(!a.eligible||!b.eligible||!a.axis||!b.axis)return false;
 const da=sub(a.axis[1],a.axis[0]),db=sub(b.axis[1],b.axis[0]);
 const la=Math.hypot(da.x,da.z),lb=Math.hypot(db.x,db.z);
 const ua={x:da.x/la,z:da.z/la},ub={x:db.x/lb,z:db.z/lb};
 if(Math.abs(cross(ua,ub))>1e-9)return false;
 const separate=(x:Entry,y:Entry,u:P,len:number)=>{
  const [s,t]=y.axis!.map(p=>dot(sub(p,x.axis![0]),u));
  return Math.max(s,t)<-1-STATION_EPS||Math.min(s,t)>len+1+STATION_EPS;
 };
 // Require agreement in both finite source frames, independent of direction.
 return separate(a,b,ua,la)&&separate(b,a,ub,lb);
}
/** Return immutable width overrides and explicit infeasibility diagnostics.
 * All named ground roads of the same identity can block a unique pair,
 * including measured, curved and two-way sources. */
export function fitPairedStraightWidths(roads:readonly NarcoRoad[],paired:ReadonlySet<string>,lat:number,lon:number,my:number,mx:number,min:number,resolve:(r:NarcoRoad)=>{widthM:number;basis:string},key:(lat:number,lon:number)=>string){
 const widths=new Map<string,number>(),decisions:StraightWidthDecision[]=[];
 if(!paired.size)return {widths,decisions};
 if(![lat,lon,my,mx,min].every(Number.isFinite)||my<=0||mx<=0||min<=0)throw Error('Invalid paired width fit metric');
 // Shared nodes are protected because a uniform width change at a junction
 // would require the adjacent pavement and miter ownership to be reconciled.
 const nodes=new Map<string,number>(),ids=new Map<string,number>();
 for(const r of roads){
  ids.set(r.id,(ids.get(r.id)??0)+1);
  for(const k of new Set(r.coords.map(([a,b])=>key(a,b))))nodes.set(k,(nodes.get(k)??0)+1);
 }
 const entries:Entry[]=[];
 for(const r of roads){
  if(r.bridge||hasRoundaboutIdentity(r)||r.sourceTags?.junction==='roundabout'||(!norm(r.name)&&!norm(r.ref))||r.coords.length<2)continue;
  const pts=r.coords.map(([a,b])=>({x:(b-lon)*mx,z:(lat-a)*my}));
  if(pts.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.z)))continue;
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(const p of pts){minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z);}
  const axis=straightChord(pts);
  const eligible=ids.get(r.id)===1&&axis!==undefined&&
    permitsGroundCorridorEvidence(r)&&broadSourceDirection(r)!==null&&r.coords.every(([a,b])=>nodes.get(key(a,b))===1);
  entries.push({r,axis,minX,maxX,minZ,maxZ,eligible});
 }
 // Resolve provisional candidates and their unique neighbours lazily. Unrelated
 // protected roads do not incur additional dimension resolution.
 const classify=(e:Entry):void=>{
  if(e.classified)return;
  e.classified=true;
  if(!e.eligible)return;
  const r=e.r,d=resolve(r);
  if(paired.has(r.id)&&permitsProvisionalGroundFit(r)&&!r.widthEvidence&&r.lanes===undefined&&d.basis==='legacy-estimate'&&d.widthM===r.width&&d.widthM>=min&&d.widthM<=4.5){
   e.width=d.widthM;e.adjustable=true;
  }else if(['osm_width','osm_lanes_estimate','local-reconstruction'].includes(d.basis)&&Number.isFinite(d.widthM)&&d.widthM>0){
   // A resolved protected dimension is evidence, not a fit variable.
   e.width=d.widthM;e.adjustable=false;
  }
 };
 const index=new FiniteBoundsIndex(entries),peers=new Map<Entry,Entry|undefined>();
 let work=0;
 const peer=(a:Entry):Entry|undefined=>{
  if(peers.has(a))return peers.get(a);
  const near=index.query({minX:a.minX-18,maxX:a.maxX+18,minZ:a.minZ-18,maxZ:a.maxZ+18});
  work+=near.length;if(work>2_000_000)throw Error('Paired straight width fit budget exceeded');
  const matches=near.filter(b=>a!==b&&same(a.r,b.r)&&!stationDisjoint(a,b));
  if(matches.length===1)classify(matches[0]);
  const match=matches.length===1&&matches[0].width!==undefined?matches[0]:undefined;
  peers.set(a,match);return match;
 };
 // Fixed peers are queried only when a provisional road actually needs them.
 for(const a of entries)if(paired.has(a.r.id)){classify(a);if(a.adjustable){const b=peer(a);if(b)peer(b);}}
 // Stable diagnostic and allocation order even when the source array changes.
 for(const [a,b] of [...peers].sort(([x],[y])=>x.r.id<y.r.id?-1:x.r.id>y.r.id?1:0)){
  if(!b||peers.get(b)!==a||a.r.id>=b.r.id||(!a.adjustable&&!b.adjustable))continue;
  const da=sub(a.axis![1],a.axis![0]),db=sub(b.axis![1],b.axis![0]);
  const la=Math.hypot(da.x,da.z),lb=Math.hypot(db.x,db.z);
  if(la<6||lb<6||la>180||lb>180)continue;
  const ua={x:da.x/la,z:da.z/la},ub={x:db.x/lb,z:db.z/lb};
  // Only effectively parallel axes; tilted or curved passages need a
  // station-varying boundary solver instead of a whole-road shrink.
  if(Math.abs(cross(ua,ub))>1e-9||dot(ua,ub)*reverse(a.r)*reverse(b.r)>-.999999999)continue;
  const stations=(x:Entry,y:Entry,u:P)=>y.axis!.map(p=>dot(sub(p,x.axis![0]),u)).sort((i,j)=>i-j);
  const ab=stations(a,b,ua),ba=stations(b,a,ub);
  const coextensive=covers(ab,la)&&covers(ba,lb);
  // A longer protected peer can support every station of a shorter
  // adjustable road without changing any unsupported portion of the peer.
  // The reverse is not valid: never shrink a partly supported provisional
  // road. A micrometre tolerance covers local projection roundoff only.
  const contained=Boolean(a.adjustable&&!b.adjustable&&covers(ab,la)||b.adjustable&&!a.adjustable&&covers(ba,lb));
  if(!coextensive&&!contained)continue;
  const side=(x:Entry,y:Entry,u:P)=>y.axis!.map(p=>cross(u,sub(p,x.axis![0])));
  const sa=side(a,b,ua),sb=side(b,a,ub);
  if(sa[0]*sa[1]<=0||sb[0]*sb[1]<=0)continue;
  const sep=Math.min(...sa.map(Math.abs),...sb.map(Math.abs));
  if(sep<3||sep>18)continue;
  const wa=a.width!,wb=b.width!;
  // One micrometre guard for floating point, tiny admitted angle and
  // sub-micrometre source collinearity tolerance;
  // no fabricated median dimension. Centimetre rounding only reduces widths.
  const limit=2*(sep-.000001);
  if(wa+wb<=limit)continue;
  const floorA=a.adjustable?min:wa,floorB=b.adjustable?min:wb;
  if(limit<floorA+floorB){
   for(const e of [a,b])if(e.adjustable)decisions.push({roadId:e.r.id,originalWidthM:e.width!,widthM:e.width!,reason:'unresolved-paired-minimum-width'});
   continue;
  }
  const capA=wa-floorA,capB=wb-floorB,excess=wa+wb-limit;
  const down=(v:number)=>Math.max(min,Math.floor(v*100)/100);
  const fa=a.adjustable?down(wa-excess*capA/(capA+capB)):wa;
  const fb=b.adjustable?down(wb-excess*capB/(capA+capB)):wb;
  if(fa+fb>limit+1e-10||fa>wa||fb>wb)throw Error('Invalid paired straight width allocation');
  for(const [e,w] of [[a,fa],[b,fb]] as const){
   if(!e.adjustable)continue;
   widths.set(e.r.id,w);decisions.push({roadId:e.r.id,originalWidthM:e.width!,widthM:w,reason:'paired-straight-width-fit'});
  }
 }
 return {widths,decisions};
}

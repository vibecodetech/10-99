/**
 * File: src/planet/pairedCarriagewayDimensions.ts — pre-mesh width evidence.
 * L3 pure local metric source analysis; owns transient segment index and
 * corroborated single-carriageway IDs, not source ways or final mesh.
 * Depends on finiteBoundsIndex.ts, roundaboutCurvePlan.ts, worldRegistryTypes.ts.
 * Consumer chunkCorridorTopology.ts -> roadBuildingWidthFit.ts/roadDimensionPolicy.ts.
 * Public inferNarrowCarriageways. WGS84 input, east/south metres.
 * v0.1.111 tests minimum corroborated length across connected equal-width
 * source subdivisions rather than imposing a minimum on each isolated ID.
 * Deterministic, no IO, movement or modification of archive records.
 * A legacy single-passage estimate must have a finite, substantial, distinct
 * opposing same-identity parallel source before avoiding two-way class expansion.
 * Explicit two-way, bridge, roundabout, coincident, crossing and ambiguous
 * identity cases do not qualify. Width is provisional, not surveyed.
 * No assumed uniform median width or restriction of explicit wider lanes.
 * Bounded index and comparison budget; explicit error on budget exhaustion.
 * Tests road-width-defaults.ts (synthetic and archived corridor).
 * Knowledge recording-audit-register.md/core-dependencies.md; v0.1.110 candidate.
 */
import {FiniteBoundsIndex,type FiniteBounds} from './finiteBoundsIndex.ts';
import {hasRoundaboutIdentity} from './roundaboutCurvePlan.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
type P={x:number;z:number};
type Segment=FiniteBounds&{road:NarcoRoad;a:P;b:P;ux:number;uz:number;len:number;station:number};
const norm=(v:string|undefined)=>(v??'').trim().toLowerCase().replace(/\s+/g,' ');
const classes=new Set(['motorway','trunk','primary','secondary','tertiary']);
const twoWay=(r:NarcoRoad)=>['no','false','0'].includes(norm(r.oneway));
const narrow=(r:NarcoRoad)=>!r.widthEvidence&&r.lanes===undefined&&Number.isFinite(r.width)&&r.width>=3&&r.width<=4.5;
const same=(a:NarcoRoad,b:NarcoRoad)=>a.highway===b.highway&&(
 Boolean(norm(a.name))&&norm(a.name)===norm(b.name)||Boolean(norm(a.ref))&&norm(a.ref)===norm(b.ref));
/** Union finite station overlaps, so duplicate neighbors do not inflate evidence. */
function length(intervals:[number,number][]):number{
 let total=0,end=-Infinity;
 for(const [a,b] of intervals.sort((u,v)=>u[0]-v[0])){
  total+=Math.max(0,b-Math.max(a,end));end=Math.max(end,b);
 }
 return total;
}
/** Only legacy single-passage estimates get this context. Wider estimates,
 * explicit dimensions and measured overlays retain existing precedence. */
export function inferNarrowCarriageways(roads:readonly NarcoRoad[],lat:number,lon:number,my:number,mx:number):ReadonlySet<string>{
 if(![lat,lon,my,mx].every(Number.isFinite)||my<=0||mx<=0)throw Error('Invalid carriageway metric');
 const segments:Segment[]=[],lengths=new Map<string,number>();
 for(const r of roads){
  if(!classes.has(r.highway)||r.bridge||twoWay(r)||hasRoundaboutIdentity(r)||(!norm(r.name)&&!norm(r.ref)))continue;
  let station=0;
  const pts=r.coords.map(([a,b])=>({x:(b-lon)*mx,z:(lat-a)*my}));
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
   if(!Number.isFinite(len))throw Error('Invalid carriageway source '+r.id);
   if(len<.05)continue;
   segments.push({road:r,a,b,ux:dx/len,uz:dz/len,len,station,minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minZ:Math.min(a.z,b.z),maxZ:Math.max(a.z,b.z)});
   station+=len;
  }
  lengths.set(r.id,station);
 }
 const index=new FiniteBoundsIndex(segments),evidence=new Map<string,[number,number][]>();
 let work=0;
 for(const a of segments){
  if(!narrow(a.road))continue;
  const near=index.query({minX:a.minX-18,maxX:a.maxX+18,minZ:a.minZ-18,maxZ:a.maxZ+18});
  work+=near.length;if(work>2_000_000)throw Error('Carriageway width evidence budget exceeded');
  for(const b of near){
   if(a.road.id===b.road.id||!same(a.road,b.road))continue;
   // Direction is the actual source travel orientation, including reversed tags.
   const sign=(a.road.oneway==='-1'?-1:1)*(b.road.oneway==='-1'?-1:1);
   if(sign*(a.ux*b.ux+a.uz*b.uz)>-.94)continue;
   const along=(p:P)=>(p.x-a.a.x)*a.ux+(p.z-a.a.z)*a.uz;
   const lateral=(p:P)=>-(p.x-a.a.x)*a.uz+(p.z-a.a.z)*a.ux;
   const u=along(b.a),v=along(b.b),lo=Math.max(0,Math.min(u,v)),hi=Math.min(a.len,Math.max(u,v));
   if(hi-lo<.05||Math.abs(v-u)<.05)continue;
   // Check separation at both finite overlap endpoints; a crossing or
   // coincident duplicate cannot certify a distinct parallel passage.
   const at=(s:number)=>lateral(b.a)+(lateral(b.b)-lateral(b.a))*(s-u)/(v-u);
   const l=at(lo),h=at(hi);
   if(l*h<=0||Math.min(Math.abs(l),Math.abs(h))<3||Math.max(Math.abs(l),Math.abs(h))>18)continue;
   const spans=evidence.get(a.road.id)??[];spans.push([a.station+lo,a.station+hi]);evidence.set(a.road.id,spans);
  }
 }
 // Retain direct evidence on every qualifying finite member, including
 // short members. Require 6m of actual corroborated length over a connected
 // same-width chain, not an arbitrary minimum per database way.
 const supported=new Map<string,number>();
 for(const [id,spans] of evidence){
  const total=lengths.get(id)!,covered=length(spans);
  if(covered>=.6*total&&covered>=.05)supported.set(id,covered);
 }
 const members=roads.filter(r=>supported.has(r.id));
 const parent=new Map(members.map(r=>[r.id,r.id]));
 const root=(id:string):string=>{
  let x=id;
  while(parent.get(x)!==x){const next=parent.get(parent.get(x)!)!;parent.set(x,next);x=next;}
  return x;
 };
 // All eligible source endpoints participate in ambiguity detection,
 // including unsupported neighbors. Never propagate through a fork.
 type End={r:NarcoRoad;end:boolean;ux:number;uz:number};
 const ends=new Map<string,End[]>();
 for(const r of roads){
  if(!lengths.has(r.id)||r.coords.length<2)continue;
  for(const end of [false,true]){
   const i=end?r.coords.length-1:0,j=end?i-1:1,a=r.coords[i],b=r.coords[j];
   const dx=(b[1]-a[1])*mx,dz=(a[0]-b[0])*my,len=Math.hypot(dx,dz);
   if(len<.05)continue;
   const key=a.join(','),list=ends.get(key)??[];
   list.push({r,end,ux:dx/len,uz:dz/len});ends.set(key,list);
  }
 }
 for(const list of ends.values())for(const a of list){
  if(!supported.has(a.r.id))continue;
  const sameIdentity=list.filter(b=>same(a.r,b.r));
  if(sameIdentity.length!==2)continue;
  const b=sameIdentity.find(b=>b.r.id!==a.r.id);
  if(!b||!supported.has(b.r.id)||a.r.width!==b.r.width||a.ux*b.ux+a.uz*b.uz>-.75)continue;
  const travelEnd=(e:End)=>e.r.oneway==='-1'?!e.end:e.end;
  if(travelEnd(a)===travelEnd(b))continue;
  parent.set(root(a.r.id),root(b.r.id));
 }
 const totals=new Map<string,number>();
 for(const r of members){const k=root(r.id);totals.set(k,(totals.get(k)??0)+supported.get(r.id)!);}
 return new Set(members.filter(r=>totals.get(root(r.id))!>=6).map(r=>r.id));
}

/**
 * File: src/planet/roundaboutSourceAssembly.ts — closed multi-way ring ownership.
 * L3 pure topology; no source edits, mesh, IO, or persistent state.
 * Depends on corridor types, worldRegistryTypes.ts, roundaboutCurvePlan.ts
 * and chunkRoundaboutBuilder.ts types. Consumer chunkCorridorTopology.ts.
 * Public assembleRoundaboutSources; local east/south metres and WGS84.
 * Only explicitly identified, same-name/finish/width/grade directed ways
 * with unique exact source endpoint connections form a complete cycle.
 * Fit a circle to the complete source ring, not the centroid of each arc.
 * Reject ambiguous, open, irregular or grade-incompatible components.
 * No invented closure, cross-chunk assembly or surveyed island dimensions.
 * Deterministic leader is lexicographically lowest original road ID.
 * Tests split-roundabout-ownership.ts; knowledge recording-audit-register.md,
 * core-dependencies.md; CHANGELOG v0.1.97-alpha candidate.
 */
import {hasRoundaboutIdentity,planRoundaboutCurve,type RoundaboutCurvePlan} from './roundaboutCurvePlan.ts';
import type {DetectedRoundabout} from './chunkRoundaboutBuilder.ts';
import type {CorridorVertex} from './chunkCorridorTypes.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';

type Source={road:NarcoRoad;pts:CorridorVertex[];halfW:number;layerY:number};
type Assembly={members:Source[];leader:Source;pts:CorridorVertex[];info:DetectedRoundabout;curve:RoundaboutCurvePlan};
const endpoint=(p:CorridorVertex)=>JSON.stringify([p.lat,p.lon]);

/** Center the algebraic circle fit before solving its two-variable normal
 * equations. This avoids numerical instability at distant chunk origins
 * and the unequal angular sampling bias of a simple point centroid. */
function fit(pts:readonly CorridorVertex[],lat:number,lon:number,my:number,mx:number):DetectedRoundabout|null{
 const unique=pts.slice(0,-1),n=unique.length;
 if(n<8)return null;
 const x=unique.reduce((s,p)=>s+p.e/n,0),z=unique.reduce((s,p)=>s+p.s/n,0);
 let xx=0,zz=0,xz=0,xr=0,zr=0;
 for(const p of unique){
  const a=p.e-x,b=p.s-z,r=a*a+b*b;
  xx+=a*a;zz+=b*b;xz+=a*b;xr+=a*r/2;zr+=b*r/2;
 }
 const det=xx*zz-xz*xz;
 if(det<=1e-10*xx*zz)return null;
 const cx=x+(xr*zz-zr*xz)/det,cz=z+(zr*xx-xr*xz)/det;
 const avgR=unique.reduce((s,p)=>s+Math.hypot(p.e-cx,p.s-cz)/n,0);
 if(![cx,cz,avgR].every(Number.isFinite)||avgR>58||avgR<1.5)return null;
 return {cx,cz,lat:lat-cz/my,lon:lon+cx/mx,avgR,elev:unique.reduce((s,p)=>s+p.y/n,0)};
}

/** Assemble only complete directed cycles, using exact archived endpoint
 * identity. Shared names alone never justify connecting unrelated ways. */
export function assembleRoundaboutSources(sources:readonly Source[],lat:number,lon:number,my:number,mx:number):Assembly[]{
 const groups=new Map<string,Source[]>();
 for(const r of sources){
  const a=r.pts[0],b=r.pts.at(-1);
  if(!a||!b||r.road.bridge||!hasRoundaboutIdentity(r.road)||!r.road.name||endpoint(a)===endpoint(b))continue;
  const key=JSON.stringify([r.road.name.trim().toLowerCase(),r.road.highway,r.road.surface,r.halfW,r.layerY,r.road.oneway??'']);
  const group=groups.get(key)??[];group.push(r);groups.set(key,group);
 }
 const out:Assembly[]=[];
 for(const group of groups.values()){
  const starts=new Map<string,Source[]>(),ends=new Map<string,Source[]>();
  for(const r of group){
   const a=endpoint(r.pts[0]),b=endpoint(r.pts.at(-1)!);
   const u=starts.get(a)??[],v=ends.get(b)??[];u.push(r);v.push(r);starts.set(a,u);ends.set(b,v);
  }
  const visited=new Set<Source>();
  for(const leader of [...group].sort((a,b)=>a.road.id.localeCompare(b.road.id))){
   if(visited.has(leader))continue;
   const members:Source[]=[];const seen=new Set<Source>();let r=leader,closed=false;
   // Stop at any ambiguous node, missing arc, or previously used component.
   while(!seen.has(r)&&!visited.has(r)){
    const a=endpoint(r.pts[0]),b=endpoint(r.pts.at(-1)!);
    if(starts.get(a)?.length!==1||ends.get(a)?.length!==1||starts.get(b)?.length!==1||ends.get(b)?.length!==1)break;
    seen.add(r);members.push(r);
    const next=starts.get(b)![0];
    if(next===leader){closed=true;break;}r=next;
   }
   for(const v of seen)visited.add(v);
   if(!closed||members.length<2)continue;
   const pts=members.flatMap((v,i)=>i?v.pts.slice(1):v.pts);
   // A mapped ring across separated grades must not collapse to one plane.
   const grades=pts.map(p=>p.rawElev);
   if(Math.max(...grades)-Math.min(...grades)>1)continue;
   const info=fit(pts,lat,lon,my,mx);
   if(!info)continue;
   const curve=planRoundaboutCurve(leader.road,pts,info,leader.halfW);
   if(!curve.circular||!curve.sourceClosed||(!curve.compactPaved&&info.avgR<leader.halfW+3))continue;
   out.push({members,leader,pts,info,curve});
  }
 }
 return out;
}

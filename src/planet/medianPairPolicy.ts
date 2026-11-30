/**
 * File: src/planet/medianPairPolicy.ts — finite, evidence-bounded divided road pairing.
 * L3 pure metre-space topology; no mesh, IO, source mutation or surveyed island claim.
 * Depends on worldRegistryTypes.ts; consumer chunkCorridorTypes.ts.
 * Public canPairCarriageways, finiteMedianSpan. Local metres, normalized segment t.
 * Require shared nonempty road identity and opposing direction (or explicit
 * direction metadata); retain estimated gaps only inside both finite segments.
 * Reject crossing, grade-separated bridge and unrelated roads. Deterministic.
 * v0.1.68 optional narrow taper from medianTaperProfile.ts; legacy width retained.
 * Tests median-boundary-continuity.ts, narrow-median-taper.ts; world-reconstruction.md.
 */
import {planNarrowMedianTaper} from './medianTaperProfile.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
type P={e:number;s:number};
const normalize=(s:string|undefined)=>(s??'').trim().toLowerCase().replace(/\s+/g,' ');
export function canPairCarriageways(a:NarcoRoad,b:NarcoRoad):boolean{
 if(a.id===b.id||a.bridge||b.bridge)return false;
 const an=normalize(a.name),bn=normalize(b.name),ar=normalize(a.ref),br=normalize(b.ref);
 if(!((an&&an===bn)||(ar&&ar===br)))return false;
 // Explicit two-way tags contradict the divided one-way inference.
 if([a.oneway,b.oneway].some(v=>v!==undefined&&['no','false','0'].includes(v.toLowerCase())))return false;
 return true;
}
export function finiteMedianSpan(a:P,b:P,c:P,d:P,ha:number,hb:number,reverseA=false,reverseB=false){
 const len=Math.hypot(b.e-a.e,b.s-a.s),bl=Math.hypot(d.e-c.e,d.s-c.s);
 if(len<.05||bl<.05)return null;
 const ux=(b.e-a.e)/len,uz=(b.s-a.s)/len,nx=-uz,nz=ux;
 const vx=(d.e-c.e)/bl,vz=(d.s-c.s)/bl;
 const direction=(reverseA===reverseB?1:-1)*(ux*vx+uz*vz);
 if(direction>-.94)return null;
 const project=(p:P)=>(p.e-a.e)*ux+(p.s-a.s)*uz;
 const lateral=(p:P)=>(p.e-a.e)*nx+(p.s-a.s)*nz;
 const ca=project(c),da=project(d);
 const lo=Math.max(0,Math.min(ca,da)),hi=Math.min(len,Math.max(ca,da));
 if(hi-lo<.25)return null;
 const at=(x:number)=>lateral(c)+(lateral(d)-lateral(c))*(x-ca)/(da-ca);
 const v0=at(lo),v1=at(hi),side=Math.sign(v0);
 if(!side||side!==Math.sign(v1))return null;
 // Width never exceeds the narrowest clear gap; modest reserve for miters.
 const minGap=Math.min(Math.abs(v0),Math.abs(v1))-ha-hb;
 const maxGap=Math.max(Math.abs(v0),Math.abs(v1))-ha-hb;
 if(minGap< -1||maxGap>7.5)return null;
 // Preserve broad/legacy widths; only admit bounded narrow varying profiles.
 const taper=planNarrowMedianTaper(v0,v1,ha,hb,Math.abs(ux*vx+uz*vz),side as -1|1,nx,nz);
 return {lo:lo/len,hi:hi/len,side:side as -1|1,taper,width:Math.min(6.2,minGap-.12),
  offset:side*(ha+Math.max(0,minGap)/2),nx,nz};
}

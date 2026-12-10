/**
 * File: src/planet/medianPairPolicy.ts — finite, evidence-bounded divided road pairing.
 * L3 pure metre-space topology; no mesh, IO, source mutation or surveyed island claim.
 * Depends on worldRegistryTypes.ts; consumer chunkCorridorTypes.ts.
 * Public canPairCarriageways, finiteMedianSpan, medianGradesCompatible. Local metres, normalized segment t.
 * Require shared nonempty road identity and opposing direction (or explicit
 * direction metadata); retain estimated gaps only inside both finite segments.
 * Reject crossing, grade-separated bridge and unrelated roads. Deterministic.
 * v0.1.82 finite narrow and landscaped tapers from medianTaperProfile.ts;
 * legacy width retained when evidence is insufficient.
 * v0.1.74: reject inferred islands where paired road surface elevations differ
 * by more than a provisional 0.35m at either finite overlap endpoint. No IO;
 * invalid/degenerate grades fail closed. No vertical datum reconciliation.
 * Tests median-boundary-continuity.ts, narrow-median-taper.ts; world-reconstruction.md.
 */
import {planMedianTaper} from './medianTaperProfile.ts';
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
export function finiteMedianSpan(a:P,b:P,c:P,d:P,ha:number,hb:number,reverseA=false,reverseB=false,minOverlapM=.25){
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
 // Only the production source resolver may request a smaller finite
 // subdivision; final two-sided join validation is mandatory for emission.
 if(hi-lo<minOverlapM)return null;
 const at=(x:number)=>lateral(c)+(lateral(d)-lateral(c))*(x-ca)/(da-ca);
 const v0=at(lo),v1=at(hi),side=Math.sign(v0);
 if(!side||side!==Math.sign(v1))return null;
 // Width never exceeds the narrowest clear gap; modest reserve for miters.
 const minGap=Math.min(Math.abs(v0),Math.abs(v1))-ha-hb;
 const maxGap=Math.max(Math.abs(v0),Math.abs(v1))-ha-hb;
 if(minGap< -1||maxGap>7.5)return null;
 // Preserve conservative width where a varying profile is not admissible.
 const taper=planMedianTaper(v0,v1,ha,hb,Math.abs(ux*vx+uz*vz),side as -1|1,nx,nz);
 return {lo:lo/len,hi:hi/len,side:side as -1|1,taper,width:Math.min(6.2,minGap-.12),
  offset:side*(ha+Math.max(0,minGap)/2),nx,nz};
}

/** Compare actual road surface elevations at both finite owner stations.
 * Linear chord projection matches finiteMedianSpan; affine differences attain
 * their maximum absolute value at an endpoint. Heights are local metres.
 * 0.35m is a conservative provisional inference limit, not a surveyed curb.
 */
export function medianGradesCompatible(a:P&{y:number},b:P&{y:number},c:P&{y:number},d:P&{y:number},layerA:number,layerB:number,lo:number,hi:number):boolean{
 const dx=b.e-a.e,dz=b.s-a.s,len=Math.hypot(dx,dz);
 if(![a.e,a.s,a.y,b.e,b.s,b.y,c.e,c.s,c.y,d.e,d.s,d.y,layerA,layerB,lo,hi].every(Number.isFinite)||len<.05||lo<0||hi>1||lo>=hi)return false;
 const project=(p:P)=>((p.e-a.e)*dx+(p.s-a.s)*dz)/len;
 const ca=project(c),da=project(d),den=da-ca;
 if(Math.abs(den)<.05)return false;
 return [lo,hi].every(t=>{
  const u=(t*len-ca)/den;
  if(u< -1e-6||u>1+1e-6)return false;
  const ya=a.y+(b.y-a.y)*t+layerA,yb=c.y+(d.y-c.y)*u+layerB;
  return Math.abs(ya-yb)<=.35;
 });
}

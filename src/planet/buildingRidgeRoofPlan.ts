/**
 * File: src/planet/buildingRidgeRoofPlan.ts — rectangular ridge roof construction plan.
 * L3 derived architectural geometry; owns immutable surface triangles, not buffers,
 * collision registries, persistent source records or engineering surveys.
 * Depends on no modules. Consumer buildingRoofGeometry.ts; tests/building-ridge-roofs.ts.
 * Public: planRidgeRoof, RidgeRoofProfile, RoofFace. Local east/up/south metres.
 * Deterministic, no IO; never displace footprint vertices or total roof envelope.
 * Gable end infill is separate from upward support; hip ridge uses equal-pitch
 * approximation on near-rectangular footprints. Unfit outlines return null.
 * Non-responsibilities: compound valleys, rafters, roof thickness, surveyed ridge
 * direction, overhang/soffit, structural certification or roof access.
 * Knowledge world-reconstruction.md, architectural-reference-standard.md;
 * CHANGELOG v0.1.28-alpha. Status experimental; CI and owner acceptance pending.
 */
export type RidgeRoofProfile='gabled'|'hipped';
type Point={e:number;s:number};
type Vertex=Point&{y:number};
export type RoofFace=readonly[Vertex,Vertex,Vertex];
type Plan={top:RoofFace[];ends:RoofFace[]};
const length=(a:Point,b:Point)=>Math.hypot(b.e-a.e,b.s-a.s);
const mix=(a:Point,b:Point,t:number):Point=>({e:a.e+(b.e-a.e)*t,s:a.s+(b.s-a.s)*t});
const cross=(a:Point,b:Point,c:Point)=>(b.e-a.e)*(c.s-a.s)-(b.s-a.s)*(c.e-a.e);
const at=(p:Point,y:number):Vertex=>({...p,y});
/** Upward orientation is independent of the source ring winding. */
function topFace(a:Vertex,b:Vertex,c:Vertex):RoofFace{
 return cross(a,b,c)<0?[a,b,c]:[a,c,b];
}
/** Use the actual four wall corners. Limit the approximation to nearly
 * orthogonal convex outlines; no bounding-box substitution or expansion. */
export function planRidgeRoof(ring:readonly Point[],baseY:number,peakY:number,profile:RidgeRoofProfile):Plan|null{
 if(ring.length!==4||!Number.isFinite(baseY)||!Number.isFinite(peakY)||peakY<=baseY||
    ring.some(p=>!Number.isFinite(p.e)||!Number.isFinite(p.s)))return null;
 const lens=ring.map((p,i)=>length(p,ring[(i+1)%4]));
 if(lens.some(n=>n<1))return null;
 const sign=Math.sign(cross(ring[0],ring[1],ring[2]));
 if(!sign)return null;
 for(let i=0;i<4;i++){
  const a=ring[i],b=ring[(i+1)%4],c=ring[(i+2)%4];
  const dot=((b.e-a.e)*(c.e-b.e)+(b.s-a.s)*(c.s-b.s))/(lens[i]*lens[(i+1)%4]);
  if(Math.abs(dot)>.035||cross(a,b,c)*sign<=0||
     Math.abs(lens[i]-lens[(i+2)%4])>Math.max(lens[i],lens[(i+2)%4])*.035)return null;
 }
 // Normalize to clockwise in local east/south, as the exterior wall emitter.
 const ordered=sign<0?[...ring]:[...ring].reverse();
 const edge0=length(ordered[0],ordered[1]),edge1=length(ordered[1],ordered[2]);
 const offset=edge0>=edge1?0:1;
 const [a,b,c,d]=[0,1,2,3].map(i=>ordered[(i+offset)%4]);
 const left=mix(a,d,.5),right=mix(b,c,.5);
 const long=length(left,right),short=(length(a,d)+length(b,c))/2;
 // Hip roof equal-pitch approximation: inset ridge ends by half the
 // transverse span. A square hip is a pyramid, with one shared apex.
 const inset=profile==='hipped'?Math.min(.5,short/(2*long)):0;
 const A=at(a,baseY),B=at(b,baseY),C=at(c,baseY),D=at(d,baseY);
 const R=at(mix(left,right,inset),peakY),S=at(mix(left,right,1-inset),peakY);
 if(profile==='hipped'&&length(R,S)<.001)return {top:[
  topFace(A,B,R),topFace(B,C,R),topFace(C,D,R),topFace(D,A,R)],ends:[]};
 const top=[topFace(A,B,S),topFace(A,S,R),topFace(D,R,S),topFace(D,S,C)];
 // Gable end triangles have zero plan area; keep them out of support.
 // Their order follows the exterior wall normal of the clockwise ring.
 return profile==='gabled'?{top,ends:[[D,A,R],[B,C,S]]}:
  {top:[...top,topFace(D,A,R),topFace(B,C,S)],ends:[]};
}

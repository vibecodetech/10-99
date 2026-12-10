/**
 * File: src/planet/civilRefugeGrade.ts — explicit straight refuge ramp bands.
 * L3 pure local grade planning; no survey, IO, persistence, mesh or collision.
 * Depends on civilFootprintGeometry.ts; consumer civilPhysicalMesh.ts via
 * graded cells. Public gradeCivilRefuge, CivilRefugeGrade, CivilGradedCell.
 * East/up/south metres; slope is rise/run. Caller supplies actual finite
 * passage axis, road edge levels, refuge level, ramp lengths and slope bound.
 * No guessed width, grade, height, or ADA/Belize legal compliance claim.
 * Ramp bands must cover the whole supplied native refuge footprint; split
 * at exact station transitions, preserving horizontal area. Deterministic.
 * Tests civil-physical-surfaces.ts; knowledge notes/continuation.md. Staged.
 */
import {civilArea,intersectCivilConvex,type CivilXZ} from './civilFootprintGeometry.ts';
export type CivilSurfaceRole='road'|'sidewalk'|'median'|'refuge';
export type CivilGradedCell={sourceId:string;role:CivilSurfaceRole;material:string;wallMaterial:string|null;ring:readonly CivilXZ[];heightAt:(p:CivilXZ)=>number};
export type CivilRefugeGrade={a:CivilXZ;b:CivilXZ;startY:number;endY:number;deckY:number;startRunM:number;endRunM:number;maxSlope:number};
const EPS=1e-8, CONTACT_EPS=1e-7;
/** Split explicit native passage cells at the two ramp/landing transitions.
 * The same affine band controls all vertices and resulting support triangles. */
export function gradeCivilRefuge(sourceId:string,rings:readonly (readonly CivilXZ[])[],material:string,wallMaterial:string|null,g:CivilRefugeGrade):CivilGradedCell[]{
 const dx=g.b.x-g.a.x,dz=g.b.z-g.a.z,len=Math.hypot(dx,dz);
 if(![g.a.x,g.a.z,g.b.x,g.b.z,g.startY,g.endY,g.deckY,g.startRunM,g.endRunM,g.maxSlope].every(Number.isFinite)||len<=EPS||
  g.startRunM<0||g.endRunM<0||g.startRunM+g.endRunM>len+EPS||g.maxSlope<=0||g.maxSlope>1)
  throw Error('Invalid civil refuge grade controls '+sourceId);
 const slope=(rise:number,run:number)=>run>EPS?Math.abs(rise)/run:Math.abs(rise)<=EPS?0:Infinity;
 if(slope(g.deckY-g.startY,g.startRunM)>g.maxSlope+EPS||slope(g.endY-g.deckY,g.endRunM)>g.maxSlope+EPS)
  throw Error('Civil refuge ramp exceeds supplied slope bound '+sourceId);
 const ux=dx/len,uz=dz/len,nx=-uz,nz=ux;
 const station=(p:CivilXZ)=>(p.x-g.a.x)*ux+(p.z-g.a.z)*uz;
 const lateral=(p:CivilXZ)=>(p.x-g.a.x)*nx+(p.z-g.a.z)*nz;
 const all=rings.flat();if(!all.length)return [];
 if(all.some(p=>station(p)<-EPS||station(p)>len+EPS))throw Error('Refuge footprint outside finite grade controls '+sourceId);
 const side=Math.max(...all.map(p=>Math.abs(lateral(p))))+1;
 const point=(s:number,t:number):CivilXZ=>({x:g.a.x+s*ux+t*nx,z:g.a.z+s*uz+t*nz});
 const bands=[{lo:0,hi:g.startRunM,y0:g.startY,y1:g.deckY},
  {lo:g.startRunM,hi:len-g.endRunM,y0:g.deckY,y1:g.deckY},
  {lo:len-g.endRunM,hi:len,y0:g.deckY,y1:g.endY}];
 const out:CivilGradedCell[]=[];
 for(const ring of rings){
  const original=Math.abs(civilArea(ring));let area=0;
  for(const b of bands){
   if(b.hi-b.lo<=EPS)continue;
   const clipped=intersectCivilConvex(ring,[point(b.lo,-side),point(b.hi,-side),point(b.hi,side),point(b.lo,side)]);
   if(clipped.length<3)continue;
   if(civilArea(clipped)>0)clipped.reverse();area-=civilArea(clipped);
   // Clamp only numerical endpoint noise, not an out-of-range grade query.
   const heightAt=(p:CivilXZ)=>{const s=station(p);if(s<b.lo-CONTACT_EPS||s>b.hi+CONTACT_EPS)throw Error('Refuge grade outside finite band');
    const t=Math.max(0,Math.min(1,(s-b.lo)/(b.hi-b.lo)));return b.y0+(b.y1-b.y0)*t;};
   out.push({sourceId,role:'refuge',material,wallMaterial,ring:clipped,heightAt});
  }
  if(Math.abs(area-original)>Math.max(EPS,original*1e-9))throw Error('Civil refuge grade coverage loss '+sourceId);
 }
 return out;
}

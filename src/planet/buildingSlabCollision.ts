/**
 * File: src/planet/buildingSlabCollision.ts — finite interior slab contacts.
 * Layer L3 pure collision query; no registry ownership, no player state or IO.
 * Depends on pedestrianDeckSupport.ts and worldCollisionSystem.ts type only.
 * Consumers worldCollisionSystem.ts, tests/building-two-storeys.ts.
 * Public slabBlocksCamera, ceilingCrossing. WGS84 degrees, metres ASL.
 * A physical slab occupies its emitted triangle top minus known thickness;
 * head crossing from below clamps to underside. No arbitrary floor planes.
 * Point-horizontal sample (not a swept radius), conservative roof-cap polygon;
 * full 3D continuous collision remains open. Deterministic, no state mutation.
 * Knowledge geodesy-physics.md; Issue #1; CHANGELOG.md v0.1.22-alpha.
 * Status experimental, CI/browser acceptance pending.
 */
import {deckTriangleElevation} from './pedestrianDeckSupport.ts';
import type {SurfaceStripCollider,BuildingCollider} from './worldCollisionSystem.ts';

export function slabBlocksCamera(strips:readonly SurfaceStripCollider[],lat:number,lon:number,alt:number,radius:number):boolean{
 for(const strip of strips){
  if(!strip.solidThicknessM||!strip.triangles)continue;
  const top=deckTriangleElevation(strip.triangles,lat,lon);
  if(top!==null&&alt+radius>=top-strip.solidThicknessM&&alt-radius<=top)return true;
 }
 return false;
}
function inRing(b:BuildingCollider,lat:number,lon:number):boolean{
 if(lat<b.minLat||lat>b.maxLat||lon<b.minLon||lon>b.maxLon)return false;
 let inside=false;
 for(let i=0,j=b.ring.length-1;i<b.ring.length;j=i++){
  const a=b.ring[j],c=b.ring[i];
  if((a[0]>lat)!==(c[0]>lat)&&lon<(c[1]-a[1])*(lat-a[0])/(c[0]-a[0])+a[1])inside=!inside;
 }
 return inside;
}
/** Find the first physical underside crossed by a rising player head.
 * A cap is admitted only for a constructed interior, not arbitrary buildings. */
export function ceilingCrossing(strips:readonly SurfaceStripCollider[],buildings:readonly BuildingCollider[],
 lat:number,lon:number,fromHead:number,toHead:number):number|null{
 if(toHead<=fromHead)return null;
 let best=Infinity;
 const consider=(y:number)=>{if(fromHead<=y+.001&&toHead>=y)best=Math.min(best,y);};
 for(const strip of strips){
  if(!strip.solidThicknessM||!strip.triangles)continue;
  const top=deckTriangleElevation(strip.triangles,lat,lon);
  if(top!==null)consider(top-strip.solidThicknessM);
 }
 for(const b of buildings)if(b.interiorCeilingM!==undefined&&inRing(b,lat,lon))consider(b.interiorCeilingM);
 return Number.isFinite(best)?best:null;
}

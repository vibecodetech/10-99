/**
 * File: src/planet/buildingSlabCollision.ts — finite interior slab contacts.
 * Layer L3 pure collision query; no registry ownership, no player state or IO.
 * Depends on pedestrianDeckSupport.ts, collisionQueryInput.ts and worldCollisionSystem.ts type only.
 * Consumers worldCollisionSystem.ts, tests/building-two-storeys.ts.
 * Public slabBlocksCamera, ceilingCrossing. WGS84 degrees, metres ASL.
 * A physical slab occupies its emitted triangle top minus known thickness;
 * head crossing from below clamps to underside. No arbitrary floor planes.
 * Point-horizontal sample (not a swept radius), conservative roof-cap polygon;
 * full 3D continuous collision remains open. Deterministic, no state mutation.
 * Knowledge geodesy-physics.md; Issue #1; CHANGELOG.md v0.1.22-alpha.
 * R166: select any top overlapping the camera vertical interval and the first
 * reachable underside, rather than only the highest face in a collection.
 * Tests layered-surface-support.ts; artifacts/r166-layered-support-audit.md.
 * R171: direct camera/head query admission before empty or descending returns.
 * Tests: tests/direct-physical-query-admission.ts; artifacts/r171-direct-query-audit.md,
 * r171-dependency-delta.md. Status scoped candidate; full app/owner gates open.
 */
import {deckTriangleElevation} from './pedestrianDeckSupport.ts';
import {requireCollisionPosition,requireCollisionHeight,requireCollisionRadius} from './collisionQueryInput.ts';
import type {SurfaceStripCollider,BuildingCollider} from './worldCollisionSystem.ts';

export function slabBlocksCamera(strips:readonly SurfaceStripCollider[],lat:number,lon:number,alt:number,radius:number):boolean{
 // Empty geometry cannot authorize invalid camera operands as a clear path.
 requireCollisionPosition(lat,lon);
 requireCollisionHeight(alt,'camera altitude');
 requireCollisionRadius(radius,'camera radius');
 for(const strip of strips){
  if(!strip.solidThicknessM||!strip.triangles)continue;
  // A slab occupies [top-thickness,top]; retain the exact original contact
  // comparisons for each face, without rounding a translated interval.
  const thickness=strip.solidThicknessM;
  const top=deckTriangleElevation(strip.triangles,lat,lon,{accept:y=>alt+radius>=y-thickness&&alt-radius<=y});
  if(top!==null)return true;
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
 // Direction classification is valid only after both signed heights are admitted.
 requireCollisionPosition(lat,lon);
 requireCollisionHeight(fromHead,'previous head altitude');
 requireCollisionHeight(toHead,'next head altitude');
 if(toHead<=fromHead)return null;
 let best=Infinity;
 const consider=(y:number)=>{if(fromHead<=y+.001&&toHead>=y)best=Math.min(best,y);};
 for(const strip of strips){
  if(!strip.solidThicknessM||!strip.triangles)continue;
  // Restrict top selection to crossed undersides before choosing the first.
  const thickness=strip.solidThicknessM;
  const top=deckTriangleElevation(strip.triangles,lat,lon,{lowest:true,accept:y=>fromHead<=y-thickness+.001&&toHead>=y-thickness});
  if(top!==null)consider(top-strip.solidThicknessM);
 }
 for(const b of buildings)if(b.interiorCeilingM!==undefined&&inRing(b,lat,lon))consider(b.interiorCeilingM);
 return Number.isFinite(best)?best:null;
}

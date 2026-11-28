/**
 * File: src/planet/albertStorefront.ts
 * Purpose: evidence-informed provisional commercial frontage and compact detail geometry.
 * Responsibilities: named commercial classification, low plinth, reference palette,
 * street-facing edge selection and shutter geometry.
 * Non-responsibilities: surveyed height/roof, business signage text, interiors, collision.
 * Layer: L3 visual construction; caller owns geometry and architectural specification.
 * Depends on: src/planet/chunkBuildingDetails.ts (type), chunkGeometryUtils.ts,
 * chunkCorridorTypes.ts, src/world/worldRegistryTypes.ts.
 * Consumer: src/planet/chunkBuildingBuilder.ts; tests/albert-frontage-repair.ts.
 * Units: local east/south/up metres, normalized RGB. Deterministic; no IO.
 * Limits: historical photo-inspired appearance, not a photographic replica; shutters
 * represent observed closed storefront type, not actual business operating state.
 * Knowledge: Belize City research.md; CHANGELOG.md (0.1.10-alpha).
 * Status: provisional implementation, owner acceptance pending.
 */
import type {ArchitecturalSpec} from './chunkBuildingDetails.ts';
import type {NarcoBuilding,NarcoRoad} from '../world/worldRegistryTypes.ts';
import {pushColoredBox,type PosNormUvColBuf} from './chunkGeometryUtils.ts';
import {pointToSegmentDist2D} from './chunkCorridorTypes.ts';

const retailIds=new Set(['b_375420728','b_375420730','b_375420731','b_375420734','b_375421377','b_375421379','b_375421381','b_295592937','b_375427833','b_375433132']);
const shutterIds=new Set(['b_375420730','b_375420731','b_375420734']);
export const isAlbertRetail=(id:string)=>retailIds.has(id);
export const hasAlbertRollerShutter=(id:string)=>shutterIds.has(id);

/** Preserve existing height inputs; only tune provisional construction details. */
export function applyAlbertStorefrontSpec(b:NarcoBuilding,spec:ArchitecturalSpec):void{
 if(Number.isFinite(b.height)&&b.height>0)spec.heightM=b.height;
 if(!b.roofShape||b.roofShape==='flat')spec.isFlatParapet=true;
 if(spec.semantic==='retail'){
   spec.plinthHeightM=.12;spec.hasPilasters=false;spec.hasShutters=false;
 }
 // Photo references: Belize Global ochre masonry, grey metal shutters.
 if(b.id==='b_375420734'){spec.wallRgb=[.76,.60,.35];spec.awningRgb=[.64,.49,.28];spec.doorRgb=[.24,.25,.25];}
 // Palace/Mikado and Blue Bird image: pale commercial fascia, dark shutters.
 if(b.id==='b_375420730'||b.id==='b_375420731'){
   spec.wallRgb=[.78,.77,.70];spec.awningRgb=[.69,.73,.75];spec.doorRgb=[.25,.27,.28];
 }
}

/** Find a wall facing the mapped Albert centreline, not merely the nearest
 * sparse road vertex. Positive outward dot excludes rear-facing edges. */
export function findAlbertFrontageEdge(ring:readonly {e:number;s:number}[],roads:readonly NarcoRoad[],lat:number,lon:number,my:number,mx:number):number|null{
 const road=roads.find(r=>r.id==='w_30669714');if(!road)return null;
 const points=road.coords.map(([a,b])=>({x:(b-lon)*mx,z:-(a-lat)*my}));
 let best=-Infinity,index:number|null=null;
 for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length],dx=b.e-a.e,dz=b.s-a.s,len=Math.hypot(dx,dz);
   if(len<2.6)continue;
   const x=(a.e+b.e)/2,z=(a.s+b.s)/2;
   let nearest=Infinity,facing=0;
   for(let k=1;k<points.length;k++){
     const p=points[k-1],q=points[k],hit=pointToSegmentDist2D(x,z,p.x,p.z,q.x,q.z);
     if(hit.dist>=nearest)continue;
     nearest=hit.dist;
     const px=p.x+(q.x-p.x)*hit.t-x,pz=p.z+(q.z-p.z)*hit.t-z;
     facing=(-dz*px+dx*pz)/(len*Math.max(.001,nearest));
   }
   if(facing<.5||nearest>18)continue;
   const score=len*.25-nearest+facing*3;
   if(score>best){best=score;index=i;}
 }
 return index;
}

/** Thin, wall-mounted closed shutter with regular horizontal ribs; maximum
 * projection 0.09 m, inside the 0.25 m protected-envelope margin. */
export function emitAlbertRollerShutter(buf:PosNormUvColBuf,x:number,z:number,y:number,w:number,h:number,nx:number,nz:number):void{
 if(w<=0||h<=0)return;
 pushColoredBox(buf,x+nx*.035,y,z+nz*.035,nx,nz,w,h,.055,.28,.29,.30);
 const ribs=Math.min(22,Math.max(1,Math.floor(h/.085)));
 for(let i=0;i<ribs;i++){
   const cy=y-h/2+(i+.5)*h/ribs;
   pushColoredBox(buf,x+nx*.067,cy,z+nz*.067,nx,nz,w,.016,.024,.39,.40,.41);
 }
}

/** Shallow provisional storefront entrance; no exterior stair, column or
 * canopy can reclaim the restored sidewalk. All projections <0.10 m. */
export function emitAlbertFlushEntrance(door:PosNormUvColBuf,accent:PosNormUvColBuf,x:number,z:number,base:number,edge:number,spec:ArchitecturalSpec,nx:number,nz:number,shutter:boolean):void{
 const w=Math.min(spec.doorWidthM,edge*.52),h=spec.doorHeightM,y=base+h/2;
 if(shutter)emitAlbertRollerShutter(door,x,z,y,w,h,nx,nz);
 else pushColoredBox(door,x+nx*.038,y,z+nz*.038,nx,nz,w,h,.06,...spec.doorRgb);
 // Limit fascia to the wall's available height and span.
 const signH=Math.min(.34,Math.max(0,spec.heightM-h-.12));
 if(spec.hasSignboard&&signH>.08&&edge>=3.5){
   const signW=Math.min(edge*.78,w+1.2);
   pushColoredBox(accent,x+nx*.04,base+h+.06+signH/2,z+nz*.04,nx,nz,signW,signH,.06,...spec.awningRgb);
 }
}

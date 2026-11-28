/**
 * File: src/planet/propBuildingClearance.ts
 * Purpose: prevent procedural urban props and tree crowns intersecting buildings.
 * Layer L3 construction; immutable source polygons, transient spatial hash.
 * Depends on src/world/worldRegistryTypes.ts, chunkCorridorTypes.ts.
 * Consumers: chunkUrbanPropsBuilder.ts, tests/urban-detail-repair.ts.
 * Public: buildPropBuildingClearance, pointInLocalRing. Units: local metres.
 * Contract: reject inside or within requested radius of original roof/footprint;
 * conservative for corrected Albert walls; no source mutation, no IO, deterministic.
 * Non-responsibilities: cross-chunk survey, foliage collision, tree acquisition.
 * Optional exact ignoreId supports an entrance projecting away from its own ring;
 * caller independently excludes the owning concave footprint. Other rings still block.
 * Consumer chunkBuildingBuilder.ts; tests/building-openings.ts; CHANGELOG.md v0.1.17-alpha.
 * Limits: source footprints may not include all eaves; caller reserves margin.
 * Tests: tests/urban-detail-repair.ts; knowledge recording-audit-register.md;
 * CHANGELOG.md. Status: implemented, CI pending.
 */
import type {NarcoBuilding} from '../world/worldRegistryTypes.ts';
import {pointToSegmentDist2D} from './chunkCorridorTypes.ts';
type P={x:number;z:number};
type Ring={id:string;points:P[];minX:number;maxX:number;minZ:number;maxZ:number};
const CELL=32;
export function pointInLocalRing(x:number,z:number,p:readonly P[]):boolean{
 let inside=false;
 // Half-open ray crossing; distances separately catch boundary points.
 for(let i=0,j=p.length-1;i<p.length;j=i++){
   const a=p[i],b=p[j];
   if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)inside=!inside;
 }
 return inside;
}
export function buildPropBuildingClearance(buildings:readonly NarcoBuilding[],lat:number,lon:number,my:number,mx:number){
 const grid=new Map<string,Ring[]>();
 for(const b of buildings){
   if(b.footprint.length<3)continue;
   const points=b.footprint.map(([a,o])=>({x:(o-lon)*mx,z:-(a-lat)*my}));
   const xs=points.map(p=>p.x),zs=points.map(p=>p.z);
   const ring={id:b.id,points,minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
   // Index original mapped envelope, conservative even after provisional wall clipping.
   for(let i=Math.floor(ring.minX/CELL);i<=Math.floor(ring.maxX/CELL);i++)
   for(let j=Math.floor(ring.minZ/CELL);j<=Math.floor(ring.maxZ/CELL);j++){
     const key=i+'_'+j,bucket=grid.get(key)??[];bucket.push(ring);grid.set(key,bucket);
   }
 }
 return (x:number,z:number,radius:number,ignoreId?:string):boolean=>{
   if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(radius)||radius<0)throw Error('Invalid prop clearance input');
   const tested=new Set<Ring>();
   for(let i=Math.floor((x-radius)/CELL);i<=Math.floor((x+radius)/CELL);i++)
   for(let j=Math.floor((z-radius)/CELL);j<=Math.floor((z+radius)/CELL);j++){
     for(const r of grid.get(i+'_'+j)??[]){
       if(r.id===ignoreId||tested.has(r))continue;tested.add(r);
       if(x+radius<r.minX||x-radius>r.maxX||z+radius<r.minZ||z-radius>r.maxZ)continue;
       if(pointInLocalRing(x,z,r.points))return false;
       for(let k=0;k<r.points.length;k++){
         const a=r.points[k],b=r.points[(k+1)%r.points.length];
         if(pointToSegmentDist2D(x,z,a.x,a.z,b.x,b.z).dist<=radius)return false;
       }
     }
   }
   return true;
 };
}

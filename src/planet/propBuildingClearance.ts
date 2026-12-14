/**
 * File: src/planet/propBuildingClearance.ts
 * Purpose: prevent procedural urban props and tree crowns intersecting buildings.
 * Layer L3 construction; immutable source polygons, transient spatial hash.
 * Depends on src/world/worldRegistryTypes.ts, chunkCorridorTypes.ts.
 * Consumers: buildingAccessResolution.ts, buildingEntryClearance.ts,
 * chunkBuildingBuilder.ts, chunkMilepostBuilder.ts, chunkUrbanPropsBuilder.ts;
 * tests/building-compound-grade.ts, tests/urban-detail-repair.ts.
 * Public: buildPropBuildingClearance, pointInLocalRing. Units: local metres.
 * Contract: reject inside or within requested radius of original roof/footprint;
 * conservative for corrected Albert walls; no source mutation, no IO, deterministic.
 * Non-responsibilities: cross-chunk survey, foliage collision, tree acquisition.
 * Optional exact ignoreId supports an entrance projecting away from its own ring;
 * caller independently excludes the owning concave footprint. Other rings still block.
 * Indirect coverage: tests/building-openings.ts; CHANGELOG.md v0.1.17-alpha.
 * Limits: source footprints may not include all eaves; caller reserves margin.
 * R205: bound grid expansion and query enumeration; oversized rings and broad
 * queries use an exact polygon scan. Grid budgets are work limits, not physical
 * extent limits. No ring is omitted; unsafe cell coordinates still reject.
 * Tests: tests/urban-detail-repair.ts; knowledge recording-audit-register.md;
 * R204: numeric grid rows and canonical first overlapping cell eliminate the
 * per-query deduplication Set without changing exact polygon/edge clearance.
 * Tests tests/prop-building-clearance-index.ts; KB r204-prop-clearance-audit.md.
 * KB r205-release-audit.md; CHANGELOG v0.1.150-alpha. Scoped validation; hosted pending.
 */
import type {NarcoBuilding} from '../world/worldRegistryTypes.ts';
import {pointToSegmentDist2D} from './chunkCorridorTypes.ts';
type P={x:number;z:number};
type Ring={id:string;points:P[];minX:number;maxX:number;minZ:number;maxZ:number;firstI:number;firstJ:number};
const CELL=32;
// Cap derived grid references and enumeration, not geographical dimensions.
const MAX_RING_CELLS=4096,MAX_GRID_REFERENCES=262144,MAX_QUERY_CELLS=4096;
/** Division avoids overflow when comparing a rectangular cell count to a budget. */
function fitsCells(i0:number,i1:number,j0:number,j1:number,budget:number):boolean{
 const width=i1-i0+1,height=j1-j0+1;
 return width>0&&height>0&&width<=budget&&height<=Math.floor(budget/width);
}
/** Exact legacy narrow phase shared by indexed and scan paths. */
function blocks(r:Ring,x:number,z:number,radius:number,ignoreId?:string):boolean{
 if(r.id===ignoreId||x+radius<r.minX||x-radius>r.maxX||z+radius<r.minZ||z-radius>r.maxZ)return false;
 if(pointInLocalRing(x,z,r.points))return true;
 for(let k=0;k<r.points.length;k++){
   const a=r.points[k],b=r.points[(k+1)%r.points.length];
   if(pointToSegmentDist2D(x,z,a.x,a.z,b.x,b.z).dist<=radius)return true;
 }
 return false;
}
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
 const grid=new Map<number,Map<number,Ring[]>>();
 const rings:Ring[]=[],overflow:Ring[]=[];
 let references=0;
 let minI=Infinity,maxI=-Infinity,minJ=Infinity,maxJ=-Infinity;
 for(const b of buildings){
   if(b.footprint.length<3)continue;
   const points=b.footprint.map(([a,o])=>({x:(o-lon)*mx,z:-(a-lat)*my}));
   // Accumulate bounds without spreading potentially large vertex arrays.
   let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
   for(const p of points){
     if(!Number.isFinite(p.x)||!Number.isFinite(p.z))throw Error('Invalid building clearance point');
     minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);
     minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z);
   }
   const firstI=Math.floor(minX/CELL),lastI=Math.floor(maxX/CELL);
   const firstJ=Math.floor(minZ/CELL),lastJ=Math.floor(maxZ/CELL);
   // Unsafe integer cell coordinates cannot be enumerated reliably.
   if(![firstI,lastI,firstJ,lastJ].every(Number.isSafeInteger))throw Error('Invalid building clearance cell');
   const ring={id:b.id,points,minX,maxX,minZ,maxZ,firstI,firstJ};
   rings.push(ring);
   // Large or budget-exhausting envelopes remain available in exact scan storage.
   if(!fitsCells(firstI,lastI,firstJ,lastJ,Math.min(MAX_RING_CELLS,MAX_GRID_REFERENCES-references))){
     overflow.push(ring);continue;
   }
   references+=(lastI-firstI+1)*(lastJ-firstJ+1);
   minI=Math.min(minI,firstI);maxI=Math.max(maxI,lastI);
   minJ=Math.min(minJ,firstJ);maxJ=Math.max(maxJ,lastJ);
   // The complete rectangular envelope is indexed, including all boundary cells.
   for(let i=firstI;i<=lastI;i++){
     let row=grid.get(i);
     if(!row){row=new Map();grid.set(i,row);}
     for(let j=firstJ;j<=lastJ;j++){
       let bucket=row.get(j);
       if(!bucket){bucket=[];row.set(j,bucket);}
       bucket.push(ring);
     }
   }
 }
 return (x:number,z:number,radius:number,ignoreId?:string):boolean=>{
   if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(radius)||radius<0)throw Error('Invalid prop clearance input');
   // Intersect with occupied grid extents before enumeration; extreme finite
   // queries cannot walk arbitrarily far through empty space.
   const left=x-radius,right=x+radius,bottom=z-radius,top=z+radius;
   const startI=Math.max(minI,Math.floor(left/CELL)),endI=Math.min(maxI,Math.floor(right/CELL));
   const startJ=Math.max(minJ,Math.floor(bottom/CELL)),endJ=Math.min(maxJ,Math.floor(top/CELL));
   // Check nonindexed rings even when the grid is empty or disjoint.
   for(const r of overflow)if(blocks(r,x,z,radius,ignoreId))return false;
   if(startI>endI||startJ>endJ)return true;
   // Sparse, widely separated source envelopes cannot force an enormous walk.
   if(!fitsCells(startI,endI,startJ,endJ,MAX_QUERY_CELLS)){
     for(const r of rings)if(blocks(r,x,z,radius,ignoreId))return false;
     return true;
   }
   for(let i=startI;i<=endI;i++){
     const row=grid.get(i);if(!row)continue;
     for(let j=startJ;j<=endJ;j++){
       const bucket=row.get(j);if(!bucket)continue;
       for(const r of bucket){
         // Every ring occupies a rectangle of cells; visit it only at the first
         // cell of the query/ring intersection. No mutable per-query Set needed.
         if(r.id===ignoreId||i!==Math.max(startI,r.firstI)||j!==Math.max(startJ,r.firstJ))continue;
         if(blocks(r,x,z,radius,ignoreId))return false;
       }
     }
   }
   return true;
 };
}

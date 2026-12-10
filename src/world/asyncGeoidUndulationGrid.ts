/**
 * File: src/world/asyncGeoidUndulationGrid.ts — authenticated range-backed global geoid sampling.
 * L2/L3 research; depends on authenticatedTerrainRange.ts, geoidNativeLayout.ts,
 * asyncNativeTerrainBilinear.ts, nativeTerrainQueryBatch.ts. Consumers asyncEllipsoidalTerrainSampler.ts, terrainCatalogueSession.ts and tests/async-geoid-normalization.ts.
 * Exports openAsyncGeoidUndulationGrid, isOpenedAsyncGeoidUndulationGrid, AsyncGeoidUndulationGrid.
 * WGS84 degrees, metres signed N; shares GTX/GUG1 layout and arithmetic with synchronous grid.
 * Requires trusted manifest of a fully semantically validated construction asset; validates all pole nodes
 * and each queried value, not every interior node at open. No whole-pack copy or additional cache.
 * Max 32 active queries and one 8192-position locality batch; caller owns range lifecycle. Propagates cancellation, integrity and budget errors.
 * No HTTP, scheduler, permanent asset writes, render or physics. R60–R63 register, geodesy-physics.md.
 * Experimental; no production integration.
 */
import {isAuthenticatedTerrainRange,type AuthenticatedTerrainRange} from './authenticatedTerrainRange.ts';
import {reviewGeoidGrid,parseGeoidNativeLayout,decodeGeoidNode,type GeoidGridReview} from './geoidNativeLayout.ts';
import {sampleAsyncNativeTerrainBilinear} from './asyncNativeTerrainBilinear.ts';
import {planNativeTerrainQueries,type NativeTerrainQuery} from './nativeTerrainQueryBatch.ts';
export interface AsyncGeoidUndulationGrid {
 readonly review:Readonly<GeoidGridReview>;
 readonly latitudeSpacingDeg:number;
 readonly longitudeSpacingDeg:number;
 sample(lat:number,lon:number,signal?:AbortSignal):Promise<number>;
 sampleBatch(queries:readonly NativeTerrainQuery[],signal?:AbortSignal):Promise<number[]>;
}
const opened=new WeakSet<object>();
export function isOpenedAsyncGeoidUndulationGrid(value:unknown):value is AsyncGeoidUndulationGrid{
 return typeof value==='object'&&value!==null&&opened.has(value);
}
/** Verify header identity and polar invariants without resident whole-grid bytes. */
export async function openAsyncGeoidUndulationGrid(source:AuthenticatedTerrainRange,review:GeoidGridReview,signal?:AbortSignal):Promise<AsyncGeoidUndulationGrid>{
 const metadata=reviewGeoidGrid(review);
 if(!isAuthenticatedTerrainRange(source)||source.manifest.packSha256!==metadata.gridSha256)throw new RangeError('Async geoid: matching authenticated pack required');
 const check=(s?:AbortSignal)=>{if(s?.aborted||source.stats().closed)throw new DOMException('Geoid query cancelled','AbortError');};
 check(signal);
 const layout=parseGeoidNativeLayout(new DataView(await source.read(0,Math.min(44,source.size),signal)),source.size);
 // A pole has one physical value regardless of longitude. Scan bounded pieces, not a giant row buffer.
 for(const row of [0,layout.rows-1]){
  let first:number|undefined;
  for(let col=0;col<layout.cols;col+=16384){
   const count=Math.min(16384,layout.cols-col),v=new DataView(await source.read(layout.address(row,col),count*4,signal));check(signal);
   for(let i=0;i<count;i++){const n=decodeGeoidNode(v,i*4,layout.complete);if(first===undefined)first=n;else if(n!==first)throw new RangeError('Async geoid: longitude-dependent pole');}
  }
 }
 let active=0,batchActive=false;
 // Both scalar and batch queries reuse identical interpolation and validity rules.
 const sampleNative=async([x,y]:readonly [number,number],s?:AbortSignal):Promise<number>=>{
  check(s);
  if(active>=32)throw new RangeError('Async geoid: active query budget exhausted');active++;
  try{
   const n=await sampleAsyncNativeTerrainBilinear(x,y,async(r,c)=>decodeGeoidNode(new DataView(await source.read(layout.address(r,c%layout.cols),4,s)),0,layout.complete),()=>check(s));
   if(n===null||!Number.isFinite(n))throw new RangeError('Async geoid: invalid interpolated undulation');return n;
  }finally{active--;}
 };
 const sample=async(lat:number,lon:number,s?:AbortSignal):Promise<number>=>{check(s);return sampleNative(layout.locate(lat,lon),s);};
 const sampleBatch=async(queries:readonly NativeTerrainQuery[],s?:AbortSignal):Promise<number[]>=>{
  check(s);
  if(batchActive)throw new RangeError('Async geoid: active batch budget exhausted');
  batchActive=true;
  try{
   // Group by the authenticated byte chunk containing the lower native corner.
   // Periodic longitude remains owned by the shared layout; no extra cache.
   const {count,pending}=planNativeTerrainQueries(queries,layout.locate,([x,y])=>Math.floor(layout.address(Math.floor(y),Math.floor(x)%layout.cols)/source.manifest.chunkBytes));
   const results=new Array<number>(count);
   for(const q of pending)results[q.index]=await sampleNative(q.native,s);
   check(s);return results;
  }finally{batchActive=false;}
 };
 check(signal);
 const grid=Object.freeze({review:metadata,latitudeSpacingDeg:layout.dy,longitudeSpacingDeg:layout.dx,sample,sampleBatch});opened.add(grid);return grid;
}

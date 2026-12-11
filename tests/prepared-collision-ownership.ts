/**
 * File: tests/prepared-collision-ownership.ts — detached index ownership regression.
 * L3 synthetic CPU fixture; owns isolated registries, bundles and mutation attempts.
 * Depends on src/planet/worldCollisionIndex.ts, worldCollisionSystem.ts and node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. Degrees WGS84, metres legacy ASL.
 * Deterministic; no source survey, GPU, IO except reporting or persistent assets.
 * Contract: original construction data remains mutable; admitted index and published
 * snapshots cannot be changed; forged preparations fail without replacing support.
 * Knowledge artifacts/r174-prepared-index-audit.md; CHANGELOG.md pending R175.
 * Status: scoped candidate; does not establish full gameplay acceptance.
 */
import assert from 'node:assert/strict';
import {buildSpatialIndex,type IndexedChunk} from '../src/planet/worldCollisionIndex.ts';
import {WorldCollisionSystem,type ChunkCollisionBundle,type SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
let checks=0;
const failures:string[]=[];
/** Count every independent result, even when baseline mutations corrupt its state. */
function check(label:string,fn:()=>unknown,expected:unknown):void{
 checks++;try{if(!Object.is(fn(),expected))failures.push(label);}catch(e){failures.push(label+': '+String(e));}
}
/** Try legacy mutable aliases at runtime; a rejected write is expected. */
function attempt(fn:()=>void):void{try{fn();}catch(e){if(!(e instanceof TypeError))throw e;}}
// The same fixture is applied in three nonpolar geographic charts.
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const make=(h=2):ChunkCollisionBundle=>{
  const s:SurfaceStripCollider={lat1:lat-.00002,lon1:lon,lat2:lat+.00002,lon2:lon,halfWidthM:3,startElevM:h,endElevM:h,kind:'road',roadName:'fixture',roadWidthM:6};
  return {chunkId:'fixture',minLat:lat-.001,maxLat:lat+.001,minLon:lon-.001,maxLon:lon+.001,strips:[s],disks:[],barriers:[],buildings:[],culvertCount:0};
 };
 const support=(r:WorldCollisionSystem)=>r.querySpawnSurface(lat,lon,0).elevM;
 // A staged or published index must own its own geometry, not caller references.
 const source=make(),prepared=buildSpatialIndex(source),reg=new WorldCollisionSystem();
 source.strips[0].startElevM=9;source.strips[0].endElevM=9;source.strips.length=0;
 check('caller remains mutable',()=>source.strips.length,0);
 reg.installPrepared(prepared);
 check('source mutation before install',()=>support(reg),2);
 check('source array isolated',()=>reg.getActiveBundles()[0].strips.length,1);
 // Test published snapshots and index maps independently against fresh geometry.
 const fresh=make(),idx=buildSpatialIndex(fresh),r=new WorldCollisionSystem();r.installPrepared(idx);
 fresh.strips[0].startElevM=8;fresh.strips[0].endElevM=8;
 check('source mutation after install',()=>support(r),2);
 // Intentional unsafe casts model legacy JavaScript or an assertion bypass.
 const published=r.getActiveBundles()[0] as ChunkCollisionBundle;
 attempt(()=>{published.strips[0].startElevM=7;published.strips[0].endElevM=7;});
 check('published scalar write',()=>support(r),2);
 attempt(()=>{published.strips.length=0;});
 check('published array write',()=>r.getActiveStats().stripCount,1);
 attempt(()=>{(idx.bundle as ChunkCollisionBundle).chunkId='other';});
 check('published identity immutable',()=>r.getActiveBundles()[0].chunkId,'fixture');
 attempt(()=>{(idx.cells as Map<number,unknown>).clear();});
 check('index map cannot be cleared',()=>support(r),2);
 // Cell arrays must not provide a second route to mutating an admitted index.
 const cellKey=(Math.floor(lat/.00036)+500000)*1000000+(Math.floor(lon/.00038)+500000);
 attempt(()=>{(idx.cells.get(cellKey)!.strips as SurfaceStripCollider[]).length=0;});
 check('cell array immutable',()=>support(r),2);
 // Triangle vertices have nested aliases; merely freezing the outer bundle is insufficient.
 const nested=make();const tri=[ [lat-.00001,lon-.00001,2],[lat-.00001,lon+.00001,2],[lat+.00001,lon,2] ] as const;
 nested.strips[0].triangles=[tri];const n=buildSpatialIndex(nested),nr=new WorldCollisionSystem();nr.installPrepared(n);
 for(const v of tri) (v as unknown as number[])[2]=6;
 check('nested source vertex isolation',()=>support(nr),2);
 const vertex=nr.getActiveBundles()[0].strips[0].triangles![0][0];attempt(()=>{(vertex as unknown as number[])[2]=9;});
 check('published nested vertex frozen',()=>vertex[2],2);
 // Shape compatibility is not evidence that index preparation ever ran.
 const prior=r.getActiveBundles()[0];let rejected=false;
 try{r.installPrepared({bundle:make(12),cells:new Map()} as IndexedChunk);}catch(e){rejected=e instanceof RangeError;}
 check('forged index rejects',()=>rejected,true);
 check('forged index preserves identity',()=>r.getActiveBundles()[0]===prior,true);
 check('forged index preserves support',()=>support(r),2);
 r.registerChunk(make(4));check('valid replacement support',()=>support(r),4);
 r.setChunkActive('fixture',false);check('valid inactive state',()=>r.getActiveBundles().length,0);
 r.setChunkActive('fixture',true);check('valid reactivation',()=>support(r),4);
}
console.log('PREPARED_COLLISION_OWNERSHIP',JSON.stringify({checks,failures:failures.length,examples:failures.slice(0,12)}));
assert.deepEqual(failures,[],'Prepared collision ownership must survive alias mutation and forgery');

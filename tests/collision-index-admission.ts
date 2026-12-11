/**
 * File: tests/collision-index-admission.ts — detached L3 index admission.
 * Owns synthetic bundle fixtures; exercises actual index and registry replacement.
 * Depends on worldCollisionIndex.ts, worldCollisionSystem.ts and node:assert/strict.
 * Consumer: scripts/validateGeometry.mjs. Degrees WGS84 and metres legacy ASL.
 * Deterministic CPU-only checks, no source survey, GPU or persisted asset changes.
 * Invalid geometry/ranges must reject; existing active/inactive ownership survives.
 * Knowledge: artifacts/r173-index-admission-audit.md, r173-dependency-delta.md;
 * R174: compare identity immediately before each failed replacement, since a
 * successful restoration now owns a new immutable snapshot.
 * R177: add R176 wall-envelope rejection to real detached/active registry tests.
 * Knowledge: artifacts/r176-ring-envelope-audit.md; CHANGELOG v0.1.140-alpha.
 * Status: hosted integration required.
 */
import assert from 'node:assert/strict';
import {buildSpatialIndex} from '../src/planet/worldCollisionIndex.ts';
import {WorldCollisionSystem,type ChunkCollisionBundle,type SurfaceStripCollider,type SurfaceDiskCollider,type BarrierSegmentCollider,type BuildingCollider} from '../src/planet/worldCollisionSystem.ts';
let checks=0;
const failures:string[]=[];
/** Compare exact rejection and preservation without stopping at first discrepancy. */
function check(label:string,fn:()=>unknown,expected:unknown):void{
 checks++;try{if(!Object.is(fn(),expected))failures.push(label);}catch(e){failures.push(label+': '+String(e));}
}
function rejected(fn:()=>unknown):boolean{try{fn();return false;}catch(e){return e instanceof RangeError;}}
// Repeat in three nonpolar charts; the budget is a resource contract, not a physical dimension.
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const p=(x:number,y:number)=>[lat+y/100000,lon+x/100000] as const;
 const tri=[[...p(-2,-2),2],[...p(2,-2),2],[...p(0,2),2]] as const;
 const strip:SurfaceStripCollider={lat1:lat-.00002,lon1:lon,lat2:lat+.00002,lon2:lon,halfWidthM:3,startElevM:2,endElevM:2,kind:'road',roadName:'fixture',roadWidthM:6,triangles:[tri],solidThicknessM:.25};
 const disk:SurfaceDiskCollider={centerLat:lat,centerLon:lon,outerRadiusM:4,innerRadiusM:0,elevM:2,kind:'junction',name:'fixture'};
 const barrier:BarrierSegmentCollider={lat1:lat-.00002,lon1:lon,lat2:lat+.00002,lon2:lon,baseElevM:0,topElevM:3,thicknessM:.1,kind:'bridge_railing'};
 const building:BuildingCollider={id:'b',name:'fixture',ring:[p(-2,-2),p(2,-2),p(0,2)],minLat:lat-.00002,maxLat:lat+.00002,minLon:lon-.00002,maxLon:lon+.00002,baseElevM:0,roofElevM:3};
 const base:ChunkCollisionBundle={chunkId:'fixture',minLat:lat-.001,maxLat:lat+.001,minLon:lon-.001,maxLon:lon+.001,strips:[strip],disks:[disk],barriers:[barrier],buildings:[building],culvertCount:0};
 const bad:ChunkCollisionBundle[]=[];
 // NaN previously omitted indexed geometry; infinite heights and inverted intervals survived publication.
 for(const n of [NaN,Infinity,-Infinity]){
  for(const field of ['startElevM','endElevM','roadWidthM','solidThicknessM'] as const)bad.push({...base,strips:[{...strip,[field]:n}]});
  for(const field of ['innerRadiusM','elevM'] as const)bad.push({...base,disks:[{...disk,[field]:n}]});
  for(const field of ['baseElevM','topElevM','endBaseElevM','endTopElevM'] as const)bad.push({...base,barriers:[{...barrier,[field]:n}]});
  for(const field of ['baseElevM','roofElevM','interiorCeilingM'] as const)bad.push({...base,buildings:[{...building,[field]:n}]});
  bad.push({...base,strips:[{...strip,triangles:[[[lat,lon,n],tri[1],tri[2]]]}]});
 }
 bad.push({...base,strips:[{...strip,halfWidthM:NaN}]},{...base,strips:[{...strip,halfWidthM:-1}]},{...base,strips:[{...strip,solidThicknessM:-1}]},{...base,strips:[{...strip,lat1:NaN}]},
  {...base,disks:[{...disk,outerRadiusM:-1}]},{...base,disks:[{...disk,innerRadiusM:5}]},{...base,disks:[{...disk,centerLon:NaN}]},
  {...base,barriers:[{...barrier,thicknessM:-1}]},{...base,barriers:[{...barrier,topElevM:-1}]},{...base,barriers:[{...barrier,endTopElevM:-1}]},
  {...base,buildings:[{...building,minLat:building.maxLat+.001}]},{...base,buildings:[{...building,roofElevM:-1}]},{...base,buildings:[{...building,ring:[p(0,0),p(1,1)]}]},
  {...base,buildings:[{...building,ring:[p(0,0),p(1,1),[lat,NaN]]}]},{...base,culvertCount:-1},{...base,maxLon:181},
  {...base,strips:[{...strip,triangles:[[[lat,NaN,2],tri[1],tri[2]]]}]});
 // A finite wall ring outside any one declared envelope edge must reject both
 // detached preparation and active replacement, preserving existing support.
 for(const [field,value] of [['minLat',lat-.00001],['maxLat',lat+.00001],['minLon',lon-.00001],['maxLon',lon+.00001]] as const)
  bad.push({...base,buildings:[{...building,[field]:value}]});
 // Moderate oversized rectangle is safe to reproduce on the old index; never run an infinite loop fixture there.
 bad.push({...base,disks:[{...disk,outerRadiusM:12000}]});
 const registry=new WorldCollisionSystem();registry.registerChunk(base);
 for(const [i,b] of bad.entries()){
  // Each successful baseline restoration creates a new owned snapshot; compare
  // against the exact active identity immediately before the rejected attempt.
  const initial=registry.getActiveBundles()[0];
  check('detached reject '+i,()=>rejected(()=>buildSpatialIndex(b)),true);
  check('replacement reject '+i,()=>rejected(()=>registry.registerChunk(b)),true);
  check('previous bundle retained '+i,()=>registry.getActiveBundles()[0]===initial,true);
  // Restore baseline on the defective implementation so each trial is independent.
  registry.registerChunk(base);
 }
 check('valid detached cells',()=>buildSpatialIndex(base).cells.size>0,true);
 check('valid support',()=>registry.queryInfrastructureSupportElev(lat,lon),2);
 registry.setChunkActive(base.chunkId,false);
 check('inactive rejection',()=>rejected(()=>registry.registerChunk(bad[0])),true);
 check('inactive remains inactive',()=>registry.getActiveBundles().length,0);
 registry.setChunkActive(base.chunkId,true);
 check('reactivated support',()=>registry.queryInfrastructureSupportElev(lat,lon),2);
}
console.log('COLLISION_INDEX_ADMISSION',JSON.stringify({checks,failures:failures.length,examples:failures.slice(0,12)}));
assert.deepEqual(failures,[],'Detached index admission must preserve the active registry on failure');

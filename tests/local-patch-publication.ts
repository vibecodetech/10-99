/**
 * File: tests/local-patch-publication.ts — production update/cutout failure regression.
 * Engineering test; calls LocalEnvironment.update/rebuildLocalPatch/getCutoutState with
 * CPU-only dependency fixtures rather than constructing DOM/canvas/WebGL resources.
 * Depends on localEnvironment.ts, microTerrainGrid.ts, floatingOrigin.ts, three, assert.
 * Registered by validateGeometry.mjs. Owns temporary geometry and fixture state only.
 * WGS84 degrees/ENU metres. Verifies invalidation, cutout withdrawal and successful retry
 * for terrain, mask, foliage and drape failures. No live renderer or collision acceptance.
 * R222 supplies the real Mesh geometry destination. See artifacts/r222-terrain-audit.md and CHANGELOG.md.
 * R96 checks actual local terrain fallback withdrawal/retry and distinct chunk revision change.
 * R94 fixture supplies the physical bed independently of mesh sampling.
 * R86 register, unified-construction.md, planetary-continuity.md. Failures propagate.
 */
import assert from 'node:assert/strict';
import {Mesh,Group,Quaternion,Texture,Vector3} from 'three';
import {LocalEnvironment} from '../src/planet/localEnvironment.ts';
import {createMicroTerrainGrid} from '../src/planet/microTerrainGrid.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import type {TerrainSample} from '../src/types.ts';
const focus={latDeg:17.5,lonDeg:-88.2,altMeters:2},origin=new FloatingOrigin();
let revision=1,chunkOffset=0,calls=0,suspensions=0,requests=0,failedStage='';
const sample=(elevationMeters:number):TerrainSample=>({elevationMeters,colorR:.2,colorG:.3,colorB:.4,isLand:true,landMask:1,biome:'urban_coastal',temperatureC:0,moisture:0,vegetationDensity:0,provenance:'procedural-detail'});
const marker=Error('fixture construction failure');
const guard=(stage:string)=>{if(failedStage===stage)throw marker;};
const g=createMicroTerrainGrid(true),patchGroup=new Group(),texture=new Texture();
// Construct only state consumed by the actual production prototype methods.
// The fixture intentionally replaces non-CPU services rather than simulating
// an independent copy of the lifecycle logic being tested.
const state={
 pipeline:{samplePhysicalTerrain:()=>sample(revision),prefetchElevation:()=>{},getElevationRevision:()=>revision,sampleTerrain:()=>{calls++;if(calls%17===0)guard('terrain');return sample(revision);}},
 chunk3d:{syncAround:()=>{},hasActiveGeometry:()=>false,getRevision:()=>revision+chunkOffset,getVisibleCanalSegments:()=>[]},
 settlements:{setGroundGeometryHidden:()=>{},update:()=>{},getActiveSettlement:()=>null},
 patchGroup,patchClip:{value:290},foliage:{visible:true,populate:()=>guard('foliage')},
 canalMask:{texture,isMasked:()=>false,rebuild:()=>guard('mask')},microTerrainGeo:g,microTerrainMesh:new Mesh(g),
 nativeReview:{suspend:()=>{suspensions++;guard('cleanup');},request:()=>{requests++;}},
 patchOriginEcef:{x:0,y:0,z:0},patchQuat:new Quaternion(),patchEast:new Vector3(),patchSouth:new Vector3(),
 lastAnchorLat:NaN,lastAnchorLon:NaN,lastDemRev:-1,lastChunkRev:-1,lastSettlementId:null,bakedRasterLoaded:false,
 refreshBakedRegionalDrape:()=>{guard('drape');if(failedStage==='chunk-revision')chunkOffset++;},
};
const env=Object.assign(Object.create(LocalEnvironment.prototype),state) as LocalEnvironment;
const update=()=>env.update(focus,origin,focus,{reviewPatch:true,requirePhysicalSupport:true});
const live=env as unknown as typeof state;
update();assert.equal(live.lastDemRev,1);assert.ok(env.getCutoutState().radius>0);
assert.equal(requests,1);assert.ok(patchGroup.visible);assert.ok(Math.abs(env.queryLocalTerrainElevation(focus.latDeg,focus.lonDeg)!-revision)<.00001);
let cases=0;
for(const stage of ['terrain','mask','foliage','drape']){
 revision++;const beforeRequests:number=requests,beforeSuspensions:number=suspensions,oldRev:number=live.lastDemRev;
 failedStage=stage;assert.throws(update,e=>e===marker);
 // The old completed revision must not describe a partial replacement. Invalidate
 // the anchor so an identical next demand rebuilds instead of skipping the retry.
 assert.equal(live.lastDemRev,oldRev);assert.ok(Number.isNaN(live.lastAnchorLat));
 assert.equal(patchGroup.visible,false);assert.deepEqual(env.getCutoutState(),{center:null,radius:0});
 assert.equal(env.queryLocalTerrainElevation(focus.latDeg,focus.lonDeg),null);
 assert.equal(requests,beforeRequests);assert.equal(suspensions,beforeSuspensions+1);
 failedStage='';update();assert.equal(live.lastDemRev,revision);assert.equal(live.lastChunkRev,revision);
 assert.ok(patchGroup.visible);assert.ok(env.getCutoutState().radius>0);assert.equal(requests,beforeRequests+1);
 assert.ok(Math.abs(env.queryLocalTerrainElevation(focus.latDeg,focus.lonDeg)!-revision)<.00001);
 // Successful same-anchor/revision update performs no additional sampling.
 const beforeCalls=calls;update();assert.equal(calls,beforeCalls);cases++;
}
// Distinct chunk revision changes during presentation must withdraw both support and cutout.
revision++;failedStage='chunk-revision';assert.throws(update,/Chunk revision changed/);assert.equal(env.queryLocalTerrainElevation(focus.latDeg,focus.lonDeg),null);assert.deepEqual(env.getCutoutState(),{center:null,radius:0});
failedStage='';update();assert.equal(live.lastChunkRev,revision+chunkOffset);assert.ok(Math.abs(env.queryLocalTerrainElevation(focus.latDeg,focus.lonDeg)!-revision)<.00001);
// Exercise production installation with a coast across the patch. The BVH
// must use the displayed refinement and retire it on return to uniform ground.
const original=live.pipeline.sampleTerrain;
Object.assign(live.pipeline,{sampleTerrain:(_lat:number,lon:number)=>lon>focus.lonDeg+.00001
 ?{...sample(-3),isLand:false,waterSurfaceElevM:0}:sample(2)});
revision++;update();
const displayed=live.microTerrainMesh.geometry;
assert.notEqual(displayed,g);
assert.ok(displayed.getAttribute('position').count>g.getAttribute('position').count);
const land=env.queryLocalTerrainElevation(focus.latDeg,focus.lonDeg);
assert.ok(land!==null&&Math.abs(land-2)<.001);
assert.equal(env.queryLocalTerrainElevation(focus.latDeg,focus.lonDeg+.00005),null);
let retired=0;
displayed.addEventListener('dispose',()=>retired++);
live.pipeline.sampleTerrain=original;revision++;update();
assert.equal(live.microTerrainMesh.geometry,g);assert.equal(retired,1);
g.dispose();texture.dispose();live.microTerrainMesh.material.dispose();
console.log(JSON.stringify({status:'PASS',failedStageControls:cases,successfulRetries:cases,cutoutWithdrawn:true,revisionPreserved:true,physicalFallbackWithdrawn:true,chunkRevisionControl:1}));

/**
 * File: tests/local-frame-terrain.ts — production local frame terrain consistency.
 * CPU integration: executes LocalEnvironment.update and real snapshot coordinator
 * with instrumented synchronous terrain/revision, chunk and patch boundaries.
 * Non-responsibilities: actual terrain source admission, GPU or player acceptance.
 * Depends on ../src/planet/{localEnvironment,localFrameTerrain}.ts,
 * ../src/geodesy/{floatingOrigin,wgs84}.ts, ../src/types.ts, three, assert.
 * Consumer: scripts/validateGeometry.mjs. WGS84 degrees, legacy positive-up metres.
 * Deterministic; verifies revision retries, invalidation, actor demand, and returned
 * sample. No permanent state changes; fixture exceptions and assertions propagate.
 * Knowledge unified-construction.md, planetary-continuity.md; CHANGELOG R95.
 * R228: verify resident geographic anchor publication and retry withdrawal.
 * KB artifacts/r228-handoff-audit.md. Status: candidate regression.
 * R256 implemented. Local asset selection and placement integration.
 * Tests: tests/pocket-botany.ts, tests/foliage-stage-transaction.ts. ADR and map: artifacts/r256.md, CHANGELOG.md.
 */
import assert from 'node:assert/strict';
import {Group,Quaternion,Texture,Vector3} from 'three';
import {LocalEnvironment} from '../src/planet/localEnvironment.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodeticToEcef} from '../src/geodesy/wgs84.ts';
import type {GeodeticCoord} from '../src/types.ts';

const focus:GeodeticCoord={latDeg:27,lonDeg:86,altMeters:5002};
const camera:GeodeticCoord={latDeg:27.01,lonDeg:86.02,altMeters:5002};
const origin=new FloatingOrigin(),texture=new Texture(),patchGroup=new Group();
let bed=0,revision=1,samples=0,prefetches=0,syncs=0,settlements=0;
let changeAt:'prefetch'|'chunks'|'patch'|'none'|'churn'='chunks';
let admissions:{clearance:number;actor:boolean}[]=[],prefetchLocal:boolean[]=[];
let builds=0;
const hydrate=()=>{bed=5000;revision++;changeAt='none';};
const state={
 pipeline:{
  getElevationRevision:()=>revision,
  samplePhysicalTerrain:(lat:number,lon:number)=>{assert.equal(lat,camera.latDeg);assert.equal(lon,camera.lonDeg);samples++;return {elevationMeters:bed,isLand:true};},
  prefetchElevation:(lat:number,lon:number,local:boolean)=>{assert.equal(lat,focus.latDeg);assert.equal(lon,focus.lonDeg);prefetches++;prefetchLocal.push(local);if(changeAt==='prefetch')hydrate();if(changeAt==='churn')revision++;},
 },
 chunk3d:{syncAround:(lat:number,lon:number,o:FloatingOrigin,clearance:number,actor:boolean)=>{assert.equal(lat,focus.latDeg);assert.equal(lon,focus.lonDeg);assert.equal(o,origin);syncs++;admissions.push({clearance,actor});if(changeAt==='chunks')hydrate();},hasActiveGeometry:()=>false,getRevision:()=>1},
 settlements:{setGroundGeometryHidden:()=>{},update:(_f:GeodeticCoord,_o:FloatingOrigin,clearance:number)=>{settlements++;assert.equal(clearance,Math.max(0,camera.altMeters-bed));},getActiveSettlement:()=>null},
 patchGroup,patchClip:{value:290},planted:{visible:true},foliage:{visible:true},canalMask:{texture},nativeReview:null,
 lastAnchorLat:focus.latDeg,lastAnchorLon:focus.lonDeg,lastDemRev:revision,lastChunkRev:1,lastSettlementId:null,bakedRasterLoaded:false,
 patchOriginEcef:geodeticToEcef(focus.latDeg,focus.lonDeg,0),patchQuat:new Quaternion(),patchEast:new Vector3(),patchSouth:new Vector3(),
 rebuildLocalPatch:()=>{builds++;if(changeAt==='patch')hydrate();live.lastAnchorLat=focus.latDeg;live.lastAnchorLon=focus.lonDeg;},refreshBakedRegionalDrape:()=>{},
};
const env=Object.assign(Object.create(LocalEnvironment.prototype),state) as LocalEnvironment;
const live=env as unknown as typeof state;
const update=(actor=false)=>env.update(focus,origin,camera,{reviewPatch:false,requirePhysicalSupport:actor});
try{
 // Hydration after the initial sample would previously publish zero-radius detail
 // even though the renderer's second sample saw the newly loaded mountain bed.
 const hydrated=update();
 assert.equal(hydrated.altitudeAglM,2);assert.equal(hydrated.bedElevationM,5000);
 assert.deepEqual(admissions,[{clearance:5002,actor:false},{clearance:2,actor:false}]);
 assert.equal(samples,2);assert.equal(syncs,2);assert.equal(builds,1);assert.equal(settlements,1);
 assert.equal(live.patchClip.value,290);assert.ok(patchGroup.visible);assert.ok(env.getCutoutState().radius>289);
 assert.equal(live.lastDemRev,revision);
 // The published owner is the resident chart, not the independently located camera.
 assert.deepEqual(env.getCutoutState().anchor,{latDeg:focus.latDeg,lonDeg:focus.lonDeg});
 // Unchanged frame uses one physical camera sample and no local reconstruction.
 let before=samples;update();assert.equal(samples,before+1);assert.equal(builds,1);
 // A synchronous prefetch revision change must be caught before chunk admission.
 bed=0;revision++;changeAt='prefetch';admissions=[];before=samples;
 update();assert.equal(samples,before+2);assert.deepEqual(admissions,[{clearance:2,actor:false}]);
 // Actor focus remains requested even while the camera exceeds prefetch/detail height.
 camera.altMeters=50_000;admissions=[];prefetchLocal=[];
 const high=update(true);assert.equal(high.altitudeAglM,45_000);assert.deepEqual(prefetchLocal,[true]);
 assert.deepEqual(admissions,[{clearance:45_000,actor:true}]);assert.deepEqual(env.getCutoutState(),{center:null,radius:0});
 // Camera-only demand does not force local prefetch or actor residency.
 admissions=[];prefetchLocal=[];update(false);assert.deepEqual(prefetchLocal,[false]);assert.deepEqual(admissions,[{clearance:45_000,actor:false}]);
 // Bound the work if every attempted prefetch invalidates the sample.
 changeAt='churn';before=samples;const priorSyncs=syncs,priorSettlements=settlements;
 assert.throws(()=>update(),/did not stabilize/);assert.equal(samples,before+3);assert.equal(syncs,priorSyncs);assert.equal(settlements,priorSettlements);
 // A late source revision during a real patch publication must not expose a
 // stale cutout; the next stable frame retries instead of skipping the rebuild.
 changeAt='patch';camera.altMeters=5002;const oldRev=live.lastDemRev;
 assert.throws(()=>update(),/Terrain revision changed/);assert.equal(live.lastDemRev,oldRev);
 assert.ok(Number.isNaN(live.lastAnchorLat));assert.deepEqual(env.getCutoutState(),{center:null,radius:0});
 changeAt='none';const repaired=update();assert.equal(repaired.altitudeAglM,2);assert.equal(live.lastDemRev,revision);assert.ok(env.getCutoutState().radius>289);
 assert.deepEqual(env.getCutoutState().anchor,{latDeg:focus.latDeg,lonDeg:focus.lonDeg});
 console.log(JSON.stringify({status:'PASS',hydrationControls:2,stableSample:1,actorPrefetchControls:2,boundedChurnAttempts:3,lateRevisionRollback:1,successfulRetry:1,samples,prefetches,syncs,builds}));
}finally{texture.dispose();}

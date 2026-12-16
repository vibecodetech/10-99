/**
 * File: tests/ground-relative-detail.ts — altitude-invariant detail and camera regression.
 * CPU integration of production LocalEnvironment.update, terrain shader/uniform binding,
 * atmosphere lights and FreeFlightController input. Fixture boundaries replace only DOM,
 * construction and persistent data, not actual clearance/visibility rules.
 * Depends on ../src/planet/{localEnvironment,terrainQuadtree,terrainMaterial,atmosphereSystem}.ts,
 * ../src/geospatial/geospatialPipeline.ts, ../src/dev/freeFlightController.ts, ../src/world/cameraTerrainMetrics.ts,
 * ../src/geodesy/{floatingOrigin,wgs84}.ts, three, assert. Runner validateGeometry.mjs.
 * Legacy positive-up metres, ECEF, seconds; no external sources or GPU/browser acceptance.
 * Deterministic controls; errors must not silently mutate resident or navigation state.
 * R191: actual constructed TerrainQuadtree, not prototype bypass; KB r191-release-audit.md.
 * Knowledge planetary-continuity.md, quality-register.md, gameplay.md; CHANGELOG R94.
 * R256 implemented. Local asset selection and placement integration.
 * Tests: tests/pocket-botany.ts, tests/foliage-stage-transaction.ts. ADR and map: artifacts/r256.md, CHANGELOG.md.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {LocalEnvironment} from '../src/planet/localEnvironment.ts';
import {TerrainQuadtree} from '../src/planet/terrainQuadtree.ts';
import type {TerrainShaderUniforms} from '../src/planet/terrainMaterial.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {AtmosphereSystem} from '../src/planet/atmosphereSystem.ts';
import {FreeFlightController} from '../src/dev/freeFlightController.ts';
import {cameraTerrainMetrics} from '../src/world/cameraTerrainMetrics.ts';
import {desiredCameraNear} from '../src/planet/sceneCameraNear.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodeticToEcef,getGeodeticNormal} from '../src/geodesy/wgs84.ts';
import type {GeodeticCoord} from '../src/types.ts';
const origin=new FloatingOrigin(),focus:GeodeticCoord={latDeg:27,lonDeg:86,altMeters:5002};
const cameraGeo={latDeg:27.001,lonDeg:86.002,altMeters:5002};
let bed=5000,localPrefetch=false,chunkHeight=NaN,settlementHeight=NaN,samples=0;
const patchGroup=new THREE.Group(),foliage={visible:true},patchClip={value:290},texture=new THREE.Texture();
// Call production update with a retained patch at the focus. Use distinct camera
// coordinates to catch accidentally sampling at a parked player's coordinates.
const fixture={pipeline:{samplePhysicalTerrain:(lat:number,lon:number)=>{assert.equal(lat,cameraGeo.latDeg);assert.equal(lon,cameraGeo.lonDeg);samples++;return {elevationMeters:bed,isLand:true};},
 prefetchElevation:(_lat:number,_lon:number,local:boolean)=>{localPrefetch=local;},getElevationRevision:()=>1},
 chunk3d:{syncAround:(_lat:number,_lon:number,_o:FloatingOrigin,h:number)=>{chunkHeight=h;},hasActiveGeometry:()=>false,getRevision:()=>1},
 settlements:{setGroundGeometryHidden:()=>{},update:(_f:GeodeticCoord,_o:FloatingOrigin,h:number)=>{settlementHeight=h;},getActiveSettlement:()=>null},
 patchGroup,planted:{visible:true},foliage,patchClip,canalMask:{texture},nativeReview:null,lastAnchorLat:focus.latDeg,lastAnchorLon:focus.lonDeg,lastDemRev:1,lastChunkRev:1,lastSettlementId:null,bakedRasterLoaded:false,
 patchOriginEcef:geodeticToEcef(focus.latDeg,focus.lonDeg,0),patchQuat:new THREE.Quaternion(),patchEast:new THREE.Vector3(),patchSouth:new THREE.Vector3()};
const env=Object.assign(Object.create(LocalEnvironment.prototype),fixture) as LocalEnvironment;
const atmosphere=new AtmosphereSystem(true),scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera();
// Construct the real owner so the lifecycle gate and material share one lifetime.
const terrain=new TerrainQuadtree(new GeospatialPipeline(),true,6);
const {material:material,shaderUniforms:uniforms}=terrain as unknown as {material:THREE.MeshStandardMaterial;shaderUniforms:TerrainShaderUniforms};
const sun=new THREE.Vector3(0,0,1),records:unknown[]=[];
try{
 for(const base of [-100,0,1500,5000,9000]){
  bed=base;
  for(const clearance of [2,849,850,1199,1200,1800,2400,4500,8500,18000,24000]){
   cameraGeo.altMeters=bed+clearance;
   env.update(focus,origin,cameraGeo,{reviewPatch:false,requirePhysicalSupport:false});
   const expectedClip=290*(1-THREE.MathUtils.smoothstep(clearance,1200,2400));
   assert.equal(chunkHeight,clearance);assert.equal(settlementHeight,clearance);
   assert.equal(localPrefetch,clearance<18000);assert.equal(patchClip.value,expectedClip);
   assert.equal(patchGroup.visible,expectedClip>1);assert.equal(foliage.visible,clearance<1200);assert.equal(fixture.planted.visible,foliage.visible);
   assert.equal(env.getCutoutState().radius,expectedClip>1?Math.max(0,expectedClip-.8):0);
   const metrics=cameraTerrainMetrics(cameraGeo.altMeters,{elevationMeters:bed,isLand:true});
   const ecef=geodeticToEcef(cameraGeo.latDeg,cameraGeo.lonDeg,cameraGeo.altMeters);
   atmosphere.update(0,0,ecef,getGeodeticNormal(cameraGeo.latDeg,cameraGeo.lonDeg),origin,cameraGeo.altMeters,scene,metrics);
   assert.equal(atmosphere.sunLight.castShadow,clearance<850);
   terrain.syncRenderState(sun,0,{absoluteAltitudeM:cameraGeo.altMeters,altitudeAglM:metrics.altitudeAglM},null,0);
   assert.equal(uniforms.uCamAlt.value,cameraGeo.altMeters);assert.equal(uniforms.uCamAgl.value,clearance);
   if(clearance===2||clearance===1800||clearance===2400)records.push({bed,clearance,patchClipM:patchClip.value,foliage:foliage.visible,shadow:atmosphere.sunLight.castShadow});
  }
 }
 // The real shader hook binds both uniforms to distinct vertex/fragment uses.
 const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>\n#include <project_vertex>',fragmentShader:'#include <common>\n#include <clipping_planes_fragment>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>'};
 material.onBeforeCompile(shader as Parameters<typeof material.onBeforeCompile>[0],{} as THREE.WebGLRenderer);
 assert.match(shader.vertexShader,/smoothstep\(700\.0, 1400\.0, uCamAlt\)/);assert.match(shader.fragmentShader,/max\(uCamAgl, vTerrainViewDist \* 0\.45\)/);
 assert.doesNotMatch(shader.fragmentShader,/uSat|orbitalBlend|textureGrad|satRidged/);
 assert.match(shader.fragmentShader,/diffuseColor\.rgb/);
 const before=uniforms.uCamAgl.value;assert.throws(()=>terrain.syncRenderState(sun,0,{absoluteAltitudeM:5000,altitudeAglM:NaN},null,0),RangeError);assert.equal(uniforms.uCamAgl.value,before);
 bed=NaN;const clip=patchClip.value;assert.throws(()=>env.update(focus,origin,cameraGeo,{reviewPatch:false,requirePhysicalSupport:false}),RangeError);assert.equal(patchClip.value,clip);
}finally{terrain.dispose();texture.dispose();atmosphere.dispose();}
// Real automatic flight input: translated terrain retains the same speed, and
// a deep offshore bed does not accelerate or clip a camera near the water stage.
class FakeElement extends EventTarget{constructor(readonly tagName:string){super();}}
const win=new EventTarget(),canvas=new FakeElement('CANVAS');
const old=Object.fromEntries(['window','document','HTMLElement'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
const flight=new FreeFlightController(),speeds:number[]=[];let detach:(()=>void)|undefined;
try{
 for(const [key,value] of Object.entries({window:win,document:{pointerLockElement:null},HTMLElement:FakeElement}))Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 detach=flight.bindInputEvents(canvas as unknown as HTMLElement);flight.setActive(true);flight.setBaseSpeed(1);
 win.dispatchEvent(Object.assign(new Event('keydown'),{code:'KeyE'}));
 for(const height of [-100,0,1500,5000,9000]){
  flight.teleportTo(27,86,height+2.2);origin.setOrigin(flight.positionEcef);
  flight.update(0.25,origin,camera,()=>({elevationMeters:height,isLand:true}));
  assert.ok(Math.abs(flight.getActualSpeed()-8)<1e-7);speeds.push(flight.getActualSpeed());
 }
 const deep={elevationMeters:-5000,isLand:false,waterSurfaceElevM:0};
 flight.teleportTo(27,86,2);origin.setOrigin(flight.positionEcef);flight.update(.25,origin,camera,()=>deep);assert.ok(Math.abs(flight.getActualSpeed()-8)<1e-7);
 for(const altitude of [-1,0,1]){const m=cameraTerrainMetrics(altitude,deep);assert.equal(m.nearestSurfaceClearanceM,Math.abs(altitude));assert.equal(desiredCameraNear(m.nearestSurfaceClearanceM),.22);}
 win.dispatchEvent(Object.assign(new Event('keyup'),{code:'KeyE'}));
 flight.teleportTo(27,86,2);const oldDistance=flight.getTravelledMeters();
 flight.update(.25,origin,camera,()=>({elevationMeters:10,isLand:true}));assert.equal(flight.geodetic.altMeters,12.2);assert.equal(flight.getTravelledMeters(),oldDistance);assert.equal(flight.getActualSpeed(),0);
 const before={...flight.geodetic};assert.throws(()=>flight.update(.25,origin,camera,()=>{throw Error('hydration fixture');}),/hydration fixture/);assert.deepEqual(flight.geodetic,before);
}finally{detach?.();for(const [key,desc] of Object.entries(old)){if(desc)Object.defineProperty(globalThis,key,desc);else Reflect.deleteProperty(globalThis,key);}}
console.log(JSON.stringify({status:'PASS',detailControls:55,samples,records,autoFlightSpeedsMps:speeds,deepWaterControls:4,idleAltitudeM:flight.geodetic.altMeters}));

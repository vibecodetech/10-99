/**
 * File: tests/local-terrain-surface.ts — resident local triangle support integration.
 * R222 imports ./terrain-boundary-mesh.ts. See artifacts/r222-terrain-audit.md and CHANGELOG.md.
 * R191: actual constructed TerrainQuadtree; KB r191-release-audit.md.
 * CPU test of actual mesh construction, independent Three.js mesh raycast,
 * registry selection and LocalEnvironment publication gate. Also checks shader
 * cutout contract and terrain-quadtree uniform publication, not GLSL execution.
 * Depends on localTerrainSurface/Frame/Grid/Geometry, localEnvironment,
 * worldCollisionSystem, terrainMaterial, terrainQuadtree, geospatialPipeline, dumpTruckWorld, WGS84.
 * Consumer scripts/validateGeometry.mjs. Degrees, ENU and positive-up legacy metres.
 * Fixed global fixtures, temporary geometry only; errors propagate; no survey,
 * water simulation, browser, GPU, or persistent mutation. Knowledge R96 register,
 * unified-construction.md, geodesy-physics.md, planetary-continuity.md; CHANGELOG R96.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';
import {LocalTerrainSurface} from '../src/planet/localTerrainSurface.ts';
import {createMicroTerrainGrid} from '../src/planet/microTerrainGrid.ts';
import {rebuildMicroTerrainGeometry} from '../src/planet/microTerrainGeometry.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import {LocalEnvironment} from '../src/planet/localEnvironment.ts';
import {TerrainQuadtree} from '../src/planet/terrainQuadtree.ts';
import type {TerrainShaderUniforms} from '../src/planet/terrainMaterial.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {TruckWorld} from '../src/vehicle/dumpTruckWorld.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {geodeticToEcef,getGeodeticNormal} from '../src/geodesy/wgs84.ts';
import {setEnuQuaternion} from '../src/geodesy/enuQuaternion.ts';
import type {TerrainSample,GeodeticCoord} from '../src/types.ts';
const sample=(height:number):TerrainSample=>({elevationMeters:height,colorR:.2,colorG:.3,colorB:.4,isLand:true,landMask:1,biome:'urban_coastal',temperatureC:0,moisture:0,vegetationDensity:0,provenance:'procedural-detail'});
const material=new THREE.MeshBasicMaterial();
/** Independent, ordinary mesh raycasting (not the production BVH). */
function visible(mesh:THREE.Mesh,frame:LocalTerrainFrame,p:GeodeticCoord,start:number):number{
 const a=new THREE.Vector3(),b=new THREE.Vector3();frame.point(p.latDeg,p.lonDeg,start,a);frame.point(p.latDeg,p.lonDeg,start-1000,b);
 const hit=new THREE.Raycaster(a,b.sub(a).normalize()).intersectObject(mesh,false)[0];
 assert.ok(hit,'Independent mesh missed terrain');return start-hit.distance;
}
let probes=0,maxError=0,negativeControls=0;
// Both production grid sizes, high/low terrain, equatorial, polar and dateline charts.
for(const software of [true,false])for(const [lat,lon,h] of [[0,0,0],[45,179.999,5000],[-80,-179.999,9000],[80,90,-100],[90,0,50],[-90,180,100]]){
 const frame=new LocalTerrainFrame(lat,lon),g=createMicroTerrainGrid(software),mesh=new THREE.Mesh(g,material);mesh.updateMatrixWorld(true);
 const indexBefore=g.index!.array.slice();
 const dry=rebuildMicroTerrainGeometry(g,frame,(la,lo)=>sample(h+Math.sin(la*Math.PI/180)*4+Math.cos(lo*Math.PI/180)*2));
 const surface=new LocalTerrainSurface(g,frame,dry);assert.deepEqual(g.index!.array,indexBefore,'BVH reordered render topology');
 for(const [x,z] of [[0,0],[2.5,0],[3.1,4.8],[-27.2,99],[112,-120],[200,100],[-230,-70]]){
  const p=frame.coordinate(x,z),a=visible(mesh,frame,p,h+200),b=surface.elevation(p.latDeg,p.lonDeg,289.2,()=>false);
  assert.notEqual(b,null);const error=Math.abs(a-b!);assert.ok(error<.00002,`Independent ray discrepancy ${error}`);maxError=Math.max(maxError,error);probes++;
 }
 // Mask and overlap admission, distant and antipodal queries, stale geometry.
 const p=frame.coordinate(2.5,0);assert.equal(surface.elevation(p.latDeg,p.lonDeg,289.2,()=>true),null);negativeControls++;
 const edge=frame.coordinate(289.5,0);assert.equal(surface.elevation(edge.latDeg,edge.lonDeg,289.2,()=>false),null);negativeControls++;
 assert.equal(surface.elevation(p.latDeg,p.lonDeg,0,()=>false),null);negativeControls++;
 const antipode=frame.coordinate(0,0);const otherLon=antipode.lonDeg>=0?antipode.lonDeg-180:antipode.lonDeg+180;
 assert.equal(surface.elevation(-antipode.latDeg,otherLon,289.2,()=>false),null);negativeControls++;
 g.getAttribute('position').needsUpdate=true;assert.equal(surface.elevation(p.latDeg,p.lonDeg,289.2,()=>false),null);negativeControls++;
 g.dispose();
}
// Reproduce the exact R95 narrow-road fixture, now wired to the actual patch owner.
const lat=17.5,lon=-88.2,frame=new LocalTerrainFrame(lat,lon),g=createMicroTerrainGrid(true),mesh=new THREE.Mesh(g,material),registry=new WorldCollisionSystem();
mesh.updateMatrixWorld(true);const {metersPerLat:my}=localWgs84Metric(lat);
registry.registerChunk({chunkId:'r96-fixture',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,strips:[{lat1:lat-10/my,lon1:lon,lat2:lat+10/my,lon2:lon,halfWidthM:1,startElevM:8,endElevM:8,kind:'road',roadName:'fixture',roadWidthM:2}],disks:[],barriers:[],buildings:[],culvertCount:0});
const dry=rebuildMicroTerrainGeometry(g,frame,()=>sample(10),(a,b)=>registry.queryInfrastructureSupportElev(a,b));
let dem=1,chunk=1,masked=false;
const patchGroup=new THREE.Group(),patchQuat=new THREE.Quaternion(),texture=new THREE.Texture();setEnuQuaternion(lat,lon,patchQuat);
const state={pipeline:{getElevationRevision:()=>dem},chunk3d:{getRevision:()=>chunk},lastAnchorLat:lat,lastAnchorLon:lon,lastDemRev:1,lastChunkRev:1,patchGroup,patchClip:{value:290},physicalTerrain:new LocalTerrainSurface(g,frame,dry),canalMask:{isMasked:()=>masked,texture},patchQuat,patchEast:new THREE.Vector3(),patchSouth:new THREE.Vector3()};
const env=Object.assign(Object.create(LocalEnvironment.prototype),state) as LocalEnvironment;
registry.setLocalTerrainFallback((a,b)=>env.queryLocalTerrainElevation(a,b));
const p=frame.coordinate(2.5,0),visual=visible(mesh,frame,p,100),hit=()=>registry.querySurface(p.latDeg,p.lonDeg,10,10);
assert.equal(hit().hasCollider,false);assert.ok(Math.abs(hit().elevM-visual)<.00002);assert.equal(hit().surfaceKind,'terrain');
assert.ok(Math.abs(registry.querySpawnSurface(p.latDeg,p.lonDeg,10).elevM-visual)<.00002);
assert.equal(registry.querySurface(lat,lon,8,10).elevM,8,'Registered road precedence changed');
assert.ok(Math.abs(registry.querySurface(lat,lon,7,10).elevM-visible(mesh,frame,frame.coordinate(0,0),100))<.00002,'Unreachable road selected');
const truck=new TruckWorld(registry,{sampleElevation:()=>10} as unknown as GeospatialPipeline);
assert.equal(truck.cameraBlocked({...p,altMeters:visual+.3}),false);assert.equal(truck.cameraBlocked({...p,altMeters:visual+.1}),true);
// A wet source remains a raw physical bed, even if the local mesh is admitted.
const wet=registry.querySurface(p.latDeg,p.lonDeg,-1,-1);assert.equal(wet.elevM,-1);assert.equal(wet.waterSurfaceElevM,0);
const mixed=dry.slice();mixed[(mixed.length-1)/2]=0;
const mixedSurface=new LocalTerrainSurface(g,frame,mixed);
assert.equal(mixedSurface.elevation(p.latDeg,p.lonDeg,289.2,()=>false),null);negativeControls++;
assert.throws(()=>new LocalTerrainSurface(g,frame,new Uint8Array(1)),RangeError);negativeControls++;
for(const gate of ['mask','dem','chunk','hidden','clip'] as const){
 if(gate==='mask')masked=true;if(gate==='dem')dem++;if(gate==='chunk')chunk++;if(gate==='hidden')patchGroup.visible=false;if(gate==='clip')state.patchClip.value=1;
 assert.equal(hit().elevM,10,`Stale/masked patch selected: ${gate}`);if(gate==='dem'||gate==='chunk'||gate==='hidden')assert.deepEqual(env.getCutoutState(),{center:null,radius:0});
 masked=false;dem=chunk=1;patchGroup.visible=true;state.patchClip.value=290;negativeControls++;
}
assert.ok(Math.abs(hit().elevM-visual)<.00002);env.invalidate();assert.equal(hit().elevM,10);assert.equal(patchGroup.visible,false);negativeControls++;
registry.setLocalTerrainFallback(()=>NaN);assert.throws(hit,/Invalid local terrain fallback/);negativeControls++;
registry.setLocalTerrainFallback(null);assert.equal(hit().elevM,10);negativeControls++;
// Independent CPU evaluation of the new GLSL tangent/hemisphere predicate;
// actual shader hook and quadtree publication are checked, not GPU execution.
// Construct the real owner so the lifecycle gate and material share one lifetime.
const tree=new TerrainQuadtree(new GeospatialPipeline(),true,6);
const {material:terrainMaterial,shaderUniforms:uniforms}=tree as unknown as {material:THREE.MeshStandardMaterial;shaderUniforms:TerrainShaderUniforms};
const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>\n#include <project_vertex>',fragmentShader:'#include <common>\n#include <clipping_planes_fragment>\n#include <color_fragment>'};
terrainMaterial.onBeforeCompile(shader as Parameters<typeof terrainMaterial.onBeforeCompile>[0],{} as THREE.WebGLRenderer);
assert.match(shader.fragmentShader,/dot\(earthUnit, uLocalCutoutUp\) > 0\.0/);assert.match(shader.fragmentShader,/dCut - uLocalCutoutUp \* dot\(dCut, uLocalCutoutUp\)/);assert.doesNotMatch(shader.fragmentShader,/abs\(dot\(dCut, earthUnit\)\) < 2000/);
let cutoutChecks=0;
for(const la of [-80,-45,0,45,80,90])for(const h of [-100,0,1500,5000,9000]){
 const f=new LocalTerrainFrame(la,179.999),up=new THREE.Vector3().copy(getGeodeticNormal(la,179.999)),center=new THREE.Vector3().copy(geodeticToEcef(la,179.999,0));
 tree.syncRenderState(up,0,{absoluteAltitudeM:h+2,altitudeAglM:2},center,289.2,false,up);assert.deepEqual(uniforms.uLocalCutoutUp.value.toArray(),up.toArray());
 const discard=(q:GeodeticCoord)=>{const world=new THREE.Vector3().copy(geodeticToEcef(q.latDeg,q.lonDeg,h)),radial=world.clone().normalize(),d=world.sub(center);return radial.dot(up)>0&&d.addScaledVector(up,-d.dot(up)).lengthSq()<289.2**2;};
 assert.equal(discard(f.coordinate(100,0)),true);assert.equal(discard(f.coordinate(300,0)),false);assert.equal(discard({latDeg:-la,lonDeg:-.001,altMeters:h}),false);cutoutChecks+=3;
}
const prev=uniforms.uLocalCutoutRadius.value;assert.throws(()=>tree.syncRenderState(new THREE.Vector3(0,0,1),0,{absoluteAltitudeM:1,altitudeAglM:1},new THREE.Vector3(),10,false),/Invalid local terrain cutout/);assert.equal(uniforms.uLocalCutoutRadius.value,prev);
g.dispose();material.dispose();tree.dispose();texture.dispose();
console.log(JSON.stringify({status:'PASS',probes,maxErrorM:maxError,negativeControls,cutoutChecks,rawSupportM:10,visibleM:visual,repairedSupportM:visual,baselineDeltaM:10-visual}));

// Exercise the exact supplemental triangles used by the resident BVH.
await import('./terrain-boundary-mesh.ts');

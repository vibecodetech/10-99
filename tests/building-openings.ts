/**
 * File: tests/building-openings.ts — physical ground aperture and door runtime regressions.
 * Engineering layer; synthetic clockwise metre-scale shell, independent mesh rays
 * and real collision queries; no world mutation, network or browser acceptance.
 * Depends on three, node:assert/strict, buildingInteriorShell.ts, buildingGroundWindows.ts,
 * buildingDoorGeometry.ts, buildingDoorRuntime.ts, chunkGeometryUtils.ts,
 * chunkGeodeticProjection.ts, worldCollisionSystem.ts. Consumer scripts/validateGeometry.mjs.
 * Units WGS84 degrees, local metres and ASL. Deterministic; failed assertions block CI.
 * Invariants: closed leaf blocks, open leaf clears doorway, pane occupies real hole,
 * wall still blocks adjacent ray, occupied swing rejects, state survives residency.
 * Batch regression: one mesh/geometry for multiple doors, fixed vertex ranges,
 * untouched neighboring vertices and identical restored pose. buildingDoorBatch.ts.
 * Knowledge gameplay.md/world-reconstruction.md, CHANGELOG.md v0.1.18-alpha.
 * R221 tests direct registration and eviction isolation via BuildingDoorRuntime.
 * Depends also on ../src/planet/buildingEntryApproach.ts and ../src/constants.ts.
 * Implemented CPU regression, no exports. See artifacts/r221-door-audit.md
 * (ownership decision and pending changelog), under 10-99/knowledge/project_engineering_reference.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {createInteriorShell,emitInteriorWallEdge} from '../src/planet/buildingInteriorShell.ts';
import {planGroundWindows,emitWindowAssembly} from '../src/planet/buildingGroundWindows.ts';
import {createEntryDoor,doorBarrier,doorSweepClear} from '../src/planet/buildingDoorGeometry.ts';
import {BuildingDoorRuntime} from '../src/planet/buildingDoorRuntime.ts';
import {BuildingDoorBatch} from '../src/planet/buildingDoorBatch.ts';
import {planEntryApproach,emitEntryApproach} from '../src/planet/buildingEntryApproach.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import {createPosNormUvBuf,createPosNormUvColBuf,toBufferGeometry,toColoredBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {ChunkGeodeticProjection} from '../src/planet/chunkGeodeticProjection.ts';
import {WorldCollisionSystem,type BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';

// Two unrelated world positions exercise the same geometry and interaction rules.
for(const [lat,lon] of [[17.5,-88.2],[-33,151]]){
 const my=111132,mx=111320*Math.cos(lat*Math.PI/180);
 const ring=[{e:0,s:0},{e:0,s:14},{e:10,s:14},{e:10,s:0}];
 const shell=createInteriorShell(ring,0,1.5,4.7,lat,lon,my,mx,'Fixture',1.4,2.25);assert.ok(shell);
 const d=createEntryDoor('building-fixture',ring,shell),windows=planGroundWindows(14,shell,0,true);
 assert.ok(windows.length>=2);
 const walls=createPosNormUvColBuf(),frames=createPosNormUvColBuf(),glass=createPosNormUvBuf();
 const staticBarriers:BarrierSegmentCollider[]=[];
 emitInteriorWallEdge(walls,staticBarriers,shell,ring[0],ring[1],0,[.8,.8,.8],windows);
 for(const w of windows)emitWindowAssembly(glass,frames,staticBarriers,shell,ring[0],0,1,w);
 const projection=new ChunkGeodeticProjection(lat,lon,my,mx);
 const material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
 const geo=(e:number,z:number,y=1.5)=>({latDeg:lat-z/my,lonDeg:lon+e/mx,altMeters:y+(e*e+z*z)/(2*WGS84_MEAN_RADIUS)});
 const projected=(e:number,y:number,z:number)=>{const p=new T.Vector3();projection.point(e,y,z,p);return p;};
 const wallGeo=toColoredBufferGeometry(walls),paneGeo=toBufferGeometry(glass),frameGeo=toColoredBufferGeometry(frames);
 assert.ok(wallGeo&&paneGeo&&frameGeo);projection.geometry(wallGeo);projection.geometry(paneGeo);projection.geometry(frameGeo);
 const wall=new T.Mesh(wallGeo,material),pane=new T.Mesh(paneGeo,material);wall.updateMatrixWorld(true);pane.updateMatrixWorld(true);
 const ray=(y:number,z:number)=>{const a=projected(-1,y,z),b=projected(1,y,z);return new T.Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b));};
 const window=windows[0],mid=(window.start+window.end)/2;
 // A real aperture has no masonry in the center, but has glazing and solid adjacent wall.
 assert.equal(ray((window.low+window.high)/2,mid).intersectObject(wall).length,0);
 assert.ok(ray((window.low+window.high)/2,mid).intersectObject(pane).length>0);
 assert.ok(ray(2.1,.15).intersectObject(wall).length>0);
 const registry=new WorldCollisionSystem();
 const set=(barriers:BarrierSegmentCollider[])=>registry.registerChunk({chunkId:'fixture',minLat:lat-1,maxLat:lat+1,minLon:lon-1,maxLon:lon+1,strips:[],disks:[],barriers,buildings:[],culvertCount:0});
 const outside=geo(-1.5,7),inside=geo(1.5,7),cross=()=>registry.resolveHorizontalMovement(outside.latDeg,outside.lonDeg,inside.latDeg,inside.lonDeg,1.5,.34);
 set([...staticBarriers,doorBarrier(d,false)]);assert.equal(cross().blocked,true);
 set([...staticBarriers,doorBarrier(d,true)]);assert.equal(cross().blocked,false);
 // Graded final tread: preserve the lower sill and closed leaf as negative controls.
 const graded=(alt:number)=>registry.resolveHorizontalMovement(outside.latDeg,outside.lonDeg,inside.latDeg,inside.lonDeg,alt,.34);
 assert.equal(graded(1.357).blocked,false,'open near-tangent sill');
 assert.equal(graded(1.33).blocked,true,'lower sill remains solid');
 set([...staticBarriers,doorBarrier(d,false)]);assert.equal(graded(1.357).blocked,true,'closed door');
 set([...staticBarriers,doorBarrier(d,true)]);
 const wa=geo(-.8,mid),wb=geo(.8,mid);
 assert.equal(registry.resolveHorizontalMovement(wa.latDeg,wa.lonDeg,wb.latDeg,wb.lonDeg,1.5,.34).blocked,true,'glass collision');
 // A .43 m rise requires real treads, not a phantom teleport. No wet,
 // obstructed or insufficient-space approach may be fabricated.
 const plan=planEntryApproach(d,2,()=>1.07,()=>true);assert.ok(plan);assert.equal(plan.count,3);
 assert.equal(planEntryApproach(d,.5,()=>1.07,()=>true),null);
 assert.equal(planEntryApproach(d,2,()=>-.2,()=>true),null);
 assert.equal(planEntryApproach(d,2,()=>1.07,()=>false),null);
 const steps=createPosNormUvColBuf(),stepStrips:SurfaceStripCollider[]=[],stepWalls:BarrierSegmentCollider[]=[];
 emitEntryApproach(steps,stepStrips,stepWalls,d,plan);assert.equal(stepStrips.length,3);assert.ok(steps.pos.length);
 registry.registerChunk({chunkId:'steps',minLat:lat-1,maxLat:lat+1,minLon:lon-1,maxLon:lon+1,strips:stepStrips,disks:[],barriers:stepWalls,buildings:[],culvertCount:0});
 let altitude=1.07;
 for(let i=plan.count-1;i>=0;i--){const p=geo(-(i+.5)*.36,7);const support=registry.querySurface(p.latDeg,p.lonDeg,altitude,1.07);assert.equal(support.surfaceKind,'building_entry');assert.ok(support.elevM-altitude<.19);altitude=support.elevM;}
 assert.ok(Math.abs(altitude-1.5)<.001);registry.unregisterChunk('steps');
 assert.equal(doorSweepClear(d,geo(.5,7)),false);
 const runtime=new BuildingDoorRuntime(),group=new T.Group(),owned:T.BufferGeometry[]=[];
 runtime.register('fixture',group,[d],staticBarriers,projection,material,owned);
 set(runtime.barriers('fixture'));assert.equal(cross().blocked,false);
 const replace=(_id:string,barriers:BarrierSegmentCollider[])=>set(barriers);
 assert.equal(runtime.interact(geo(.5,7),replace),'Step clear of the door swing.');
 assert.equal(runtime.interact(outside,replace),'Door closed.');assert.equal(cross().blocked,true);
 const leaf=group.children[0] as T.Mesh;leaf.updateMatrixWorld(true);
 assert.ok(ray(2.5,7).intersectObject(leaf).length>0,'closed leaf visually blocks ray');
 runtime.unregister('fixture');group.clear();
 // A different owner reusing a retired key must start open. Its own toggle
 // cycle must leave the original owner's closed session pose intact.
 const other=new T.Group();
 runtime.register('other',other,[d],staticBarriers,projection,material,owned);
 assert.deepEqual(runtime.barriers('other').at(-1),doorBarrier(d,true),'foreign pose after eviction');
 assert.equal(runtime.interact(outside,replace),'Door closed.');
 assert.equal(runtime.interact(outside,replace),'Door opened.');
 runtime.unregister('other');other.clear();
 runtime.register('fixture',group,[d],staticBarriers,projection,material,owned);set(runtime.barriers('fixture'));
 assert.equal(cross().blocked,true,'session state lost during eviction');
 assert.equal(runtime.interact(outside,replace),'Door opened.');assert.equal(cross().blocked,false);
 const openLeaf=group.children[0] as T.Mesh;openLeaf.updateMatrixWorld(true);
 assert.equal(ray(2.5,7).intersectObject(openLeaf).length,0,'open leaf still blocks center');
 group.visible=false;assert.equal(runtime.interact(outside,replace),'No physical door within reach.');
 // A distinct second door occupies a separate fixed vertex range. A toggle
 // must not change its vertices or allocate one mesh per door.
 const second={...d,id:d.id+':second',hinge:{e:d.hinge.e+30,s:d.hinge.s}};
 const batch=new BuildingDoorBatch([{definition:d,open:true},{definition:second,open:true}],projection);
 assert.ok(batch.geometry);assert.equal(batch.ranges.length,2);
 const pos=batch.geometry.getAttribute('position'),before=Array.from(pos.array);
 const cut=batch.ranges[1].start*3;
 batch.stage(0,d,false)();
 assert.notDeepEqual(Array.from(pos.array).slice(0,cut),before.slice(0,cut));
 assert.deepEqual(Array.from(pos.array).slice(cut),before.slice(cut));
 batch.stage(0,d,true)();assert.deepEqual(Array.from(pos.array),before);
 batch.geometry.dispose();
 const multi=new BuildingDoorRuntime(),multiGroup=new T.Group(),multiOwned:T.BufferGeometry[]=[];
 multi.register('multi',multiGroup,[d,second],staticBarriers,projection,material,multiOwned);
 assert.equal(multiGroup.children.length,1);assert.equal(multiOwned.length,1);
 assert.equal(multi.barriers('multi').length,staticBarriers.length+2);
 // Reject duplicate local keys before allocating geometry or attaching meshes.
 const rejected=new T.Group(),prior=multiOwned.length;
 for(const invalid of [[d],[{...d,id:'new'},{...d,id:'new'}],[{...d,id:' '}]]) {
  assert.throws(()=>multi.register('invalid',rejected,invalid,[],projection,material,multiOwned),/door pose owner/);
  assert.equal(rejected.children.length,0);
  assert.equal(multiOwned.length,prior);
  assert.throws(()=>multi.barriers('invalid'),/Unregistered/);
 }
 // A detached replacement may reuse the retiring key. With its predecessor
 // retained, that same key must fail before the manager attaches either group.
 const retained=multi.prepare("old",new T.Group(),[d],[],projection,material,multiOwned);
 const replacement=multi.prepare("new",new T.Group(),[d],[],projection,material,multiOwned);
 assert.doesNotThrow(()=>multi.assertUniqueOwners([replacement]));
 assert.throws(()=>multi.assertUniqueOwners([retained,replacement]),/Duplicate door pose owner/);
 const beforeEmpty=multiOwned.length;assert.equal(beforeEmpty,prior+2);
 const noDoors=new T.Group();multi.register('empty',noDoors,[],[],projection,material,multiOwned);
 assert.equal(noDoors.children.length,0);assert.equal(multiOwned.length,beforeEmpty);
 multi.clear();for(const g of multiOwned)g.dispose();
 runtime.clear();for(const g of [...owned,wallGeo,paneGeo,frameGeo])g.dispose();material.dispose();
}
console.log('Physical door, glass, wall and session-state regressions PASS');

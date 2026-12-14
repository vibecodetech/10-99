/**
 * File: tests/resident-building-road-context.ts — cross-chunk road occupancy.
 * Engineering regression; executes the production manager's reconciliation,
 * road meshes and collision registries on immutable archived source witnesses.
 * Depends on narcoChunk3dManager.ts, chunkGpuCandidate.ts, chunkRoadOwnership.ts,
 * pedestrianDeckSupport.ts, localWgs84Metric.ts, chunkGeodeticProjection.ts,
 * constructionElevationMemo.ts, residentCorridorCache.ts, buildingDoorRuntime.ts,
 * worldCollisionSystem.ts, chunkRetirementQueue.ts, ownedBufferLedger.ts,
 * chunkDebugOverlayBuilder.ts, floatingOrigin.ts, wgs84.ts, worldRegistryTypes.ts,
 * Three.js and Node fs/assert. Consumer scripts/validateGeometry.mjs.
 * Coordinates: WGS84 degrees, ASL/local metres; deterministic flat 2m terrain.
 * No network, source writes or browser/GPU/land survey claims. Isolated actual
 * West Canal source pair is a geometry witness, not a full street repair.
 * Tests original failure, corrected publication, owner removal and readmission;
 * source ownership and unchanged geometry retention must remain intact.
 * Knowledge physical-world-roadmap.md, unified-construction.md, R110 register.
 * Status: R110 candidate.
 * R195: fixture signature map uses exact ResidentAssetSignature tuple; residentAssetSignature.ts.
 * R197: actual manager CPU profiler counts cold and retained chunks without
 * timing thresholds or removal of physical assertions; chunkConstructionProfile.ts.
 * R200: verify ordered subphase observations from the real candidate and no
 * builder observations on retained bundles. KB r200-construction-breakdown-audit.md.
 */
import type {ResidentAssetSignature} from '../src/planet/residentAssetSignature.ts';
import {ChunkConstructionProfile,type ChunkMeshPhase} from '../src/planet/chunkConstructionProfile.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {NarcoChunk3dManager} from '../src/planet/narcoChunk3dManager.ts';
import type {LoadedChunkGpu} from '../src/planet/chunkGpuCandidate.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import {BuildingDoorRuntime} from '../src/planet/buildingDoorRuntime.ts';
import {RevisionElevationMemo} from '../src/planet/constructionElevationMemo.ts';
import {ResidentCorridorCache} from '../src/planet/residentCorridorCache.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodeticToEcef} from '../src/geodesy/wgs84.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {ChunkRetirementQueue} from '../src/planet/chunkRetirementQueue.ts';
import {OwnedBufferLedger} from '../src/world/streaming/ownedBufferLedger.ts';
import {createInfraDebugMaterials} from '../src/planet/chunkDebugOverlayBuilder.ts';
import {assignRoadOwners} from '../src/planet/chunkRoadOwnership.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

// Use the same two original archived chunk IDs, road and building ring.
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json','utf8')) as Record<string,NarcoChunkData>;
const a=pack.bz_r89_c57,b=pack.bz_r89_c58;
const road=a.roads.find(r=>r.id==='w_375433983')!;
const building=b.buildings.find(r=>r.id==='b_375485568')!;
assert.ok(road&&building&&b.roads.some(r=>r.id===road.id));
const empty=(c:NarcoChunkData):NarcoChunkData=>({id:c.id,row:c.row,col:c.col,bounds:c.bounds,roads:[road],buildings:[],waterways:[],naturalAreas:[],pois:[]});
const owner=empty(a),neighbor={...empty(b),buildings:[building]};
assert.equal(assignRoadOwners([owner,neighbor]).get(road.id),owner.id);
const source=JSON.stringify([owner,neighbor]);
const [lat,lon]=[17.4926695,-88.189178]; // independent polygon-intersection interior point
const pipeline={getElevationRevision:()=>1,sampleElevation:()=>2};
const roadMat=new T.MeshBasicMaterial({side:T.DoubleSide}),otherMat=new T.MeshBasicMaterial({side:T.DoubleSide}),baseGeo=new T.BoxGeometry();
// Use real production geometry/physics; only browser-specific materials and
// texture generation are substituted, as in chunk-replacement-transaction.ts.
const manager=Object.assign(Object.setPrototypeOf(new T.Group(),NarcoChunk3dManager.prototype),{
 pipeline,isSoftwareGl:true,collision:new WorldCollisionSystem(),loaded:new Map<string,LoadedChunkGpu>(),doorRuntime:new BuildingDoorRuntime(),
 tempQuat:new T.Quaternion(),materials:new Proxy({},{get:(_target,key)=>['asphaltMat','concreteRoadMat','unpavedMat'].includes(String(key))?roadMat:otherMat}),
 foliage:new Proxy({},{get:(_target,key)=>String(key).endsWith('Mat')?otherMat:baseGeo}),
 bufferLedger:new OwnedBufferLedger<LoadedChunkGpu>(),debugOptions:{},debugMats:createInfraDebugMaterials(),revision:0,ownershipSignature:'',assetSignatures:new Map<string,ResidentAssetSignature>(),sourceInputs:new Map<string,NarcoChunkData>(),
 constructionElevation:new RevisionElevationMemo(pipeline),corridorCache:new ResidentCorridorCache(),reconciling:false,
}) as NarcoChunk3dManager;
Reflect.set(manager,'retirement',new ChunkRetirementQueue<LoadedChunkGpu>(entry=>Reflect.get(manager,'disposeEntry').call(manager,entry)));
const loaded=Reflect.get(manager,'loaded') as Map<string,LoadedChunkGpu>;
const origin=new FloatingOrigin();origin.setOrigin(geodeticToEcef(lat,lon,0));
// Record the actual boundary calls without mocking any geometry or clock values.
class BoundaryProfile extends ChunkConstructionProfile {
 readonly boundaries:ChunkMeshPhase[]=[];
 override enterMesh(phase:ChunkMeshPhase,now=performance.now()):void{
  this.boundaries.push(phase);super.enterMesh(phase,now);
 }
}
const reconcile=(chunks:readonly NarcoChunkData[])=>{
 // Only bypass repository I/O; the same production staging/publication and
 // owner-selection method performs topology, mesh and collision construction.
 Reflect.get(manager,'retirement').drain();
 const profile=new BoundaryProfile();
 Reflect.get(manager,'reconcileReadyChunks').call(manager,chunks,origin,false,()=>{},profile);
 const report=profile.finish('returned');
 // Real CPU builder/index counts must describe the same published neighborhood.
 assert.equal(report.timingValid,true);assert.equal(report.readyChunks,chunks.length);
 assert.equal(report.builtChunks+report.retainedChunks,chunks.length);
 assert.equal(report.indexedChunks,report.builtChunks);
 // Independent ordered witness; missing, duplicated or reordered wiring fails.
 const expected=['roads','nativeGround','roadProjection','buildings','buildingProjection',
  'signs','props','propProjection','landmarks','landmarkProjection','instances','support','finalize'];
 assert.deepEqual(profile.boundaries,Array.from({length:report.builtChunks},()=>expected).flat());
 const meshSum=Object.values(report.meshPhaseMs).reduce((a,b)=>a+b,0);
 assert.ok(Math.abs(meshSum-report.phaseMs.mesh)<=Math.max(1e-6,report.phaseMs.mesh*1e-9));
 if(report.builtChunks===0)assert.equal(meshSum,0);
 manager.updateMatrixWorld(true);return report;
};
function measure(ownerId=owner.id){
 const entry=loaded.get(ownerId)!;
 // Probe the actual rendered carriageway in ECEF-derived floating-origin
 // coordinates; exclude non-road meshes to distinguish an illegal overlap.
 const p0=geodeticToEcef(lat,lon,0),p1=geodeticToEcef(lat,lon,20);
 const bottom=new T.Vector3(),top=new T.Vector3();origin.ecefToLocal(p0,bottom);origin.ecefToLocal(p1,top);
 const ray=new T.Raycaster(top,bottom.sub(top).normalize(),0,40);
 const meshes=entry.group.children.filter((o):o is T.Mesh=>o instanceof T.Mesh&&o.material===roadMat);
 const visible=ray.intersectObjects(meshes,false).length>0;
 const support=entry.collisionBundle.strips.some(s=>s.kind==='road'&&deckTriangleElevation(s.triangles??[],lat,lon)!==null);
 return {visible,support,buildings:manager.collision.getActiveBundles().flatMap(c=>c.buildings).filter(c=>c.id===building.id).length};
}
try{
 // Positive control: without the neighbor, the owner has real road support.
 assert.equal(reconcile([owner]).builtChunks,1);const before=loaded.get(owner.id);const alone=measure();
 assert.deepEqual(alone,{visible:true,support:true,buildings:0});
 // The archived building is now co-resident, but may never be emitted twice.
 reconcile([owner,neighbor]);const together=measure();console.log('West Canal source witness',JSON.stringify({alone,together,lat,lon,roadId:road.id,buildingId:building.id}));
 assert.deepEqual(together,{visible:false,support:false,buildings:1},'Neighbor-owned footprint must participate in road mesh and collider exclusion');
 assert.notEqual(loaded.get(owner.id),before,'Foreign occupancy must invalidate an unchanged road owner');
 const retained=loaded.get(owner.id);const warm=reconcile([neighbor,owner]);
 assert.equal(warm.retainedChunks,2);assert.equal(warm.builtChunks,0);assert.equal(warm.indexedChunks,0);
 assert.equal(loaded.get(owner.id),retained,'Order-only change must retain existing assets');
 // Remove and restore only the building source. No permanent geometry changes.
 reconcile([owner]);assert.deepEqual(measure(),alone);
 reconcile([owner,neighbor]);assert.deepEqual(measure(),together);
 // A same-ID replacement changes only the neighbor footprint input. The
 // unchanged road owner must still rebuild, then restore occupancy on retry.
 const emptyNeighbor={...neighbor,buildings:[]};
 reconcile([owner,emptyNeighbor]);assert.deepEqual(measure(),alone);
 reconcile([owner,neighbor]);assert.deepEqual(measure(),together);
 // Actual owner transfer must not revive the overlapping carriageway or
 // publish a second building. Returning to the original set reuses policy.
 reconcile([neighbor]);assert.deepEqual(measure(neighbor.id),together);
 reconcile([owner,neighbor]);assert.deepEqual(measure(),together);
 // Duplicate centre ownership is invalid, and must fail before publication.
 const previous=loaded.get(owner.id);
 assert.throws(()=>reconcile([{...owner,buildings:[building]},neighbor]),/Duplicate resident building owner/);
 assert.equal(loaded.get(owner.id),previous);assert.deepEqual(measure(),together);
 assert.equal(JSON.stringify([owner,neighbor]),source);
 console.log('Cross-chunk road occupancy and source ownership PASS');
}finally{manager.flushGpuCache();roadMat.dispose();otherMat.dispose();baseGeo.dispose();}

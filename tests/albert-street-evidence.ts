/**
 * File: tests/albert-street-evidence.ts
 * Purpose: reproduce the recorded corridor conflict, and guard evidence-based
 * sidewalk protection and truthful building inspector metadata.
 * Responsibilities: read actual persisted records, test both mapped sidewalks,
 * verify positive/negative facade clearance and corrected inspector wiring.
 * Updated for provisional overlay; raw-source conflict detection remains mandatory.
 * Non-responsibilities: relocate buildings, survey, establish visual acceptance.
 * Layer: engineering regression; transient fixtures and immutable input.
 * Depends on: src/geospatial/corridorScaleAudit.ts, geospatialPipeline.ts (same directory),
 * src/world/albertStreetEvidence.ts, albertFrontageOverlay.ts, worldRegistryTypes.ts (same directory),
 * src/planet/buildingRoadClearance.ts, chunkBuildingBuilder.ts (same directory),
 * node:fs, node:assert/strict, three. Consumer: scripts/validateGeometry.mjs.
 * Units: WGS84 degrees, local metre distances; deterministic, no network or writes.
 * Failure: assertion fails CI; detection success never accepts known source conflicts.
 * Knowledge: .aistudio/knowledge/belize_city_reference_reconstruction/artifacts/research.md;
 * CHANGELOG.md (0.1.9-alpha). Status: CI pending.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BufferGeometry} from 'three';
import {auditCorridorScale} from '../src/geospatial/corridorScaleAudit.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {ALBERT_SIDEWALK_IDS,isAlbertMappedSidewalk,albertSourceConflictNote} from '../src/world/albertStreetEvidence.ts';
import {buildFacadeClearance} from '../src/planet/buildingRoadClearance.ts';
import {resolveAlbertFrontage} from '../src/world/albertFrontageOverlay.ts';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';

const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunks=Object.values(pack),roads=chunks.flatMap(c=>c.roads),buildings=chunks.flatMap(c=>c.buildings);
function findRoad(id:string){
 const road=roads.find(r=>r.id===id);assert.ok(road,'missing '+id);return road;
}
const albert=findRoad('w_30669714'),east=findRoad(ALBERT_SIDEWALK_IDS[0]),west=findRoad(ALBERT_SIDEWALK_IDS[1]);
// Rounded recording endpoints define a comparison window, not a surveyed route.
const window=(r:NarcoRoad)=>auditCorridorScale(r,buildings).samples.filter(s=>s.latDeg>=17.4921&&s.latDeg<=17.4936);
const a=window(albert),e=window(east),w=window(west);
const inside=(samples:typeof a)=>samples.filter(s=>s.insideIds.length>0);
assert.ok(a.length>150&&e.length>150&&w.length>150);
assert.ok(inside(a).length>50,'known road encroachment must be detected');
assert.equal(inside(e).length,0,'east path source conflict changed; re-audit required');
assert.ok(inside(w).length>100,'known west path encroachment must be detected');
const ids=[...new Set(inside(w).flatMap(s=>s.insideIds))].sort();
assert.ok(ids.every(id=>albertSourceConflictNote(id).includes('sidewalk')));
assert.equal(albertSourceConflictNote('unrelated'),'');
assert.equal(isAlbertMappedSidewalk(east),true);
assert.equal(isAlbertMappedSidewalk(west),true);
assert.equal(isAlbertMappedSidewalk({...west,id:'unrelated'}),false);
assert.equal(isAlbertMappedSidewalk({...west,bridge:true}),false);
console.log('OPEN recorded Albert window',JSON.stringify({road:{samples:a.length,inside:inside(a).length},east:{samples:e.length,inside:inside(e).length},west:{samples:w.length,inside:inside(w).length,ids}}));

// Probe the actual mapped west path centre using the production clearance index.
// A path that is not positively identified remains outside this targeted policy.
const [lat,lon]=west.coords[8],my=111132,mx=111320*Math.cos(lat*Math.PI/180);
assert.equal(buildFacadeClearance([west],lat,lon,my,mx)(0,0,1,0,.5),0);
assert.equal(buildFacadeClearance([{...west,id:'unrelated'}],lat,lon,my,mx)(0,0,1,0,.5),2);
assert.equal(buildFacadeClearance([{...west,bridge:true}],lat,lon,my,mx)(0,0,1,0,.5),2);
assert.equal(buildFacadeClearance([west],lat,lon,my,mx)(1000,1000,1,0,.5),2);

// Verify the original conflict warning remains visible, the source is immutable,
// and the production collider now uses the derived ground envelope.
const b=buildings.find(x=>x.id==='b_375420728');assert.ok(b);
const chunk=chunks.find(c=>c.buildings.some(x=>x.id===b.id));assert.ok(chunk);
const before=JSON.stringify(b);
const fixture:NarcoChunkData={...chunk,roads:[albert,east,west],buildings:[b],waterways:[],naturalAreas:[],pois:[]};
const pipe=new GeospatialPipeline();pipe.sampleElevation=()=>1.5;
const mesh=buildChunkBuildingsGeometry(fixture,b.center[0],b.center[1],my,mx,pipe);
assert.equal(mesh.inspectRecords.length,1);
assert.ok(mesh.inspectRecords[0].provenance.includes('OPEN legacy Albert road and sidewalk footprint conflict'));
assert.equal(mesh.colliders.length,1);
assert.equal(JSON.stringify(b),before);
const corrected=resolveAlbertFrontage(b);assert.equal(corrected.status,'corrected');
assert.ok(mesh.inspectRecords[0].provenance.includes('provisional Albert ground envelope'));
for(const p of mesh.colliders[0].ring)assert.ok(corrected.building.footprint.some(q=>q[0]===p[0]&&q[1]===p[1]));
for(const g of Object.values(mesh))if(g instanceof BufferGeometry)g.dispose();
console.log('Albert targeted sidewalk projection protection and inspector evidence wiring PASS; raw conflicts remain recorded; corrected wall survey OPEN');

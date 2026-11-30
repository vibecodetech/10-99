/**
 * File: tests/civil-corridor-integration.ts — coordinated archived approach policy.
 * Engineering test, no network, source mutation or survey. Dependencies:
 * node fs/assert, three, localWgs84Metric, chunkCorridorTopology.ts,
 * chunkRoadBuilder.ts, pedestrianDeckSupport.ts, belcanCarriagewayEvidence.ts,
 * roadMarkingPolicy.ts, medianVehicleOpenings.ts and constants.ts.
 * Consumer validateGeometry.mjs. SI metres/WGS84/ASL. Real archive + synthetic
 * negative control; exact mesh/support rays. Knowledge recording-audit-register.md.
 * CHANGELOG v0.1.82 candidate; no browser acceptance.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {archivedBelcanCarriageway} from '../src/world/belcanCarriagewayEvidence.ts';
import {shouldDrawOpposingCenterline,shouldDrawProvisionalEdgeLines} from '../src/planet/roadMarkingPolicy.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {cutMedianVehicleOpenings} from '../src/planet/medianVehicleOpenings.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import type {MedianStripSpec} from '../src/planet/chunkCorridorTypes.ts';
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunk=pack.bz_r90_c57,lat=17.5043,lon=-88.1964,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),pipe={sampleElevation:()=>2};
// Real archived records must activate the evidence guard, not mock IDs.
for(const id of ['w_1157114445','w_1157114446','w_25976988','w_375964432','w_25976981']){
 const r=chunk.roads.find(r=>r.id===id);assert.ok(r);
 assert.ok(archivedBelcanCarriageway(r),id);
 assert.equal(shouldDrawOpposingCenterline(r),false);
 assert.equal(shouldDrawProvisionalEdgeLines(r),false);
 assert.equal(archivedBelcanCarriageway({...r,oneway:'no'}),false);
 assert.equal(archivedBelcanCarriageway({...r,id:'unrelated'}),false);
}
const corridor=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe);
const rb=corridor.roundabouts.find(r=>r.roadId==='w_25976873');assert.ok(rb?.curve?.measured&&rb.curve.circular);
const x=rb.info.cx,z=rb.info.cz,extent=rb.outerRadiusM+12;
// A candidate crossing the entire real measured core must retain only exterior tails.
const m:MedianStripSpec={roadId:'fixture',roadName:'Fixture',ax:x-extent,az:z,bx:x+extent,bz:z,
 lat1:lat-z/my,lon1:lon+(x-extent)/mx,lat2:lat-z/my,lon2:lon+(x+extent)/mx,
 widthM:2,yStart:rb.ringLocalY+.12,yEnd:rb.ringLocalY+.12,aslStart:rb.ringAslM+.12,aslEnd:rb.ringAslM+.12};
const clipped=cutMedianVehicleOpenings([m],[],undefined,[rb]);
assert.equal(clipped.length,2);
assert.ok(clipped[0].bx<x-rb.outerRadiusM-1&&clipped[1].ax>x+rb.outerRadiusM+1);
assert.deepEqual(cutMedianVehicleOpenings([m],[]),[m]);
// Independently raycast actual archived median triangles near Belcan.
const built=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe,corridor);
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const meshes=[built.curb,built.turf].filter((v):v is T.BufferGeometry=>v!==null).map(v=>new T.Mesh(v,mat));
let probes=0;
for(const s of built.strips.filter(s=>s.kind==='median'))for(const t of s.triangles??[]){
 const la=(t[0][0]+t[1][0]+t[2][0])/3,lo=(t[0][1]+t[1][1]+t[2][1])/3;
 const px=(lo-lon)*mx,pz=(lat-la)*my;
 if(Math.hypot(px-x,pz-z)>rb.outerRadiusM+140)continue;
 const hit=new T.Raycaster(new T.Vector3(px,20,pz),new T.Vector3(0,-1,0)).intersectObjects(meshes).filter(h=>h.face&&h.face.normal.y>.5);
 const y=deckTriangleElevation([t],la,lo);
 assert.ok(y!==null);
 assert.ok(hit.some(h=>Math.abs(h.point.y+(px*px+pz*pz)/(2*WGS84_MEAN_RADIUS)-y)<.004),'archived median mesh/support mismatch');
 probes++;
}
assert.ok(probes>0,'archived fixture must exercise actual median surfaces');
for(const v of Object.values(built))if(v instanceof T.BufferGeometry)v.dispose();
mat.dispose();
console.log('Archived Belcan guards, measured core exclusion and '+probes+' median mesh/support probes PASS');

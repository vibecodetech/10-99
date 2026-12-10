/**
 * File: tests/civil-corridor-integration.ts — coordinated archived approach policy.
 * Engineering test, no network, source mutation or survey. Dependencies:
 * node fs/assert, three, localWgs84Metric, chunkCorridorTopology.ts,
 * chunkRoadBuilder.ts, pedestrianDeckSupport.ts, belcanCarriagewayEvidence.ts,
 * roadMarkingPolicy.ts, medianVehicleOpenings.ts and constants.ts.
 * Consumer validateGeometry.mjs. SI metres/WGS84/ASL. Real archive + synthetic
 * negative control; exact mesh/support rays. Knowledge recording-audit-register.md.
 * v0.1.112 exact Saint Thomas tertiary median/sidewalk negative mesh probes.
 * v0.1.84 actual archived yellow median batch and coordinate evidence;
 * v0.1.102 compare actual production area geometry against the same
 * production planner with neutral materials, not the removed strip emitter.
 * Exact mesh/support and evidence-scope assertions are preserved.
 * CHANGELOG v0.1.84 candidate; no browser acceptance.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {belcanYellowMedian} from '../src/world/belcanMedianFinishEvidence.ts';
import {emitDividerAreas} from '../src/planet/dividerAreaMesh.ts';
import {dividerPhysicalExclusions} from '../src/planet/dividerPhysicalExclusions.ts';
import {northFrontLandingSections} from '../src/planet/northFrontLanding.ts';
import {resolveMedianFinish} from '../src/world/curbFinishPolicy.ts';
import {createHash} from 'node:crypto';
import {createPosNormUvBuf} from '../src/planet/chunkGeometryUtils.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import {archivedBelcanCarriageway} from '../src/world/belcanCarriagewayEvidence.ts';
import {shouldDrawOpposingCenterline,shouldDrawProvisionalEdgeLines} from '../src/planet/roadMarkingPolicy.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {cutMedianVehicleOpenings} from '../src/planet/medianVehicleOpenings.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {roadTopFootprints} from '../src/planet/medianRoadFootprint.ts';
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
const meshes=[built.curb,built.yellowCurb,built.turf].filter((v):v is T.BufferGeometry=>v!==null).map(v=>new T.Mesh(v,mat));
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
// The previous byte-for-byte assertion compared the replacement engine with
// the deleted rounded-strip emitter, and failed Cloudflare v0.1.101.
// Preserve the intended material-only invariant against the actual full
// production union, including all neighboring faces and physical exclusions.
const sources=new Map(chunk.roads.map(r=>[r.id,r]));
const selected=corridor.dividerCandidates!.filter(m=>belcanYellowMedian(m,sources.get(m.roadId)));
assert.ok(selected.length>0,'western approach must actually generate yellow median geometry');
assert.ok(built.yellowCurb,'yellow material batch missing from actual builder');
const neutral=createPosNormUvBuf(),other=createPosNormUvBuf(),grass=createPosNormUvBuf(),support:SurfaceStripCollider[]=[];
for(const m of selected)assert.ok(!belcanYellowMedian(m,{...sources.get(m.roadId)!,id:'unrelated'}));
const context={junctions:corridor.junctions,landings:northFrontLandingSections(chunk.roads,my,mx),roundabouts:corridor.roundabouts,metric:{metersPerLat:my,metersPerLon:mx}};
// Actual Saint Thomas Street: the archived tertiary carriageways own a
// non-pedestrian reservation. Independent pavement triangle intersections
// determine the gap; no candidate-derived test coordinates.
const saintIds=['w_375964431','w_375969220'];
const saint=saintIds.map(id=>corridor.roads.find(r=>r.road.id===id)!);
assert.ok(saint.every(r=>r&&r.road.highway==='tertiary'&&r.width===4),'actual tertiary carriageway dimensions');
const saintRoads=saint.map(r=>roadTopFootprints(r,context));
const section=(ts:typeof saintRoads[number],z:number):[number,number]=>{
 const xs:number[]=[];
 for(const {tri} of ts)for(let i=0;i<3;i++){
  const a=tri[i],b=tri[(i+1)%3],d=b.z-a.z;
  if(Math.abs(d)<1e-9)continue;
  const t=(z-a.z)/d;if(t>=0&&t<=1)xs.push(a.x+(b.x-a.x)*t);
 }
 assert.ok(xs.length>=2,'Saint Thomas actual pavement cross-section');
 return [Math.min(...xs),Math.max(...xs)];
};
const saintMedian=built.strips.filter(s=>s.kind==='median').flatMap(s=>s.triangles??[]);
const saintSidewalk=built.strips.filter(s=>s.kind==='sidewalk').flatMap(s=>s.triangles??[]);
let saintProbes=0;
for(const la of [17.5078,17.5082,17.5089,17.5116]){
 const z=(lat-la)*my,[a,b]=saintRoads.map(ts=>section(ts,z)).sort((u,v)=>u[0]-v[0]);
 assert.ok(b[0]-a[1]>1,'Saint Thomas independently measured reservation gap');
 for(const t of [.15,.5,.85]){
  const x=a[1]+(b[0]-a[1])*t,lo=lon+x/mx;
  const support=deckTriangleElevation(saintMedian,la,lo);
  assert.ok(support!==null,'missing actual Saint Thomas median '+la+','+lo);
  assert.equal(deckTriangleElevation(saintSidewalk,la,lo),null,'pedestrian support inside Saint Thomas median');
  const hit=new T.Raycaster(new T.Vector3(x,20,z),new T.Vector3(0,-1,0)).intersectObjects(meshes).find(h=>h.face&&h.face.normal.y>.5);
  assert.ok(hit&&Math.abs(hit.point.y+(x*x+z*z)/(2*WGS84_MEAN_RADIUS)-support)<.004,'actual Saint Thomas mesh/support');
  saintProbes++;
 }
}
console.log('Saint Thomas exact archive: '+saintProbes+' actual non-pedestrian median probes PASS');
emitDividerAreas(corridor.dividerCandidates!,corridor.roads,context,corridor.roundabouts,
 m=>resolveMedianFinish(m,sources.get(m.roadId)).finish==='yellow'?neutral:other,grass,support,
 createRoadSurfaceProjector(lat,lon,my,mx),dividerPhysicalExclusions(corridor.waterwaySegments,corridor.measuredPavements??[]));
const actual=built.yellowCurb.getAttribute('position').array,expected=new Float32Array(neutral.pos);
assert.equal(actual.length,expected.length,'yellow paint must not change actual production vertex count');
const hash=(a:ArrayLike<number>)=>createHash('sha256').update(Buffer.from(new Float32Array(Array.from(a)).buffer)).digest('hex');
assert.equal(hash(actual),hash(expected),'yellow finish must change material routing only');
const inspection=selected.reduce((best,m)=>Math.hypot(m.bx-m.ax,m.bz-m.az)>Math.hypot(best.bx-best.ax,best.bz-best.az)?m:best);
console.log('Belcan yellow curb actual archive '+JSON.stringify({cells:selected.length,vertices:neutral.pos.length/3,roadId:inspection.roadId,lat:(inspection.lat1+inspection.lat2)/2,lon:(inspection.lon1+inspection.lon2)/2,extent:'provisional',productionGeometryUnchanged:true}));
for(const v of Object.values(built))if(v instanceof T.BufferGeometry)v.dispose();
mat.dispose();
console.log('Archived Belcan guards, measured core exclusion and '+probes+' median mesh/support probes PASS');

/**
 * File: tests/geodetic-bridge-traversal.ts — geometry regression.
 * Purpose: independently measure real packaged overpass deck in the actual
 * WGS84/ECEF render frame, and exercise finite barriers and walking path.
 * Responsibilities: positive and negative geometry/physics assertions.
 * Non-responsibilities: browser/owner acceptance, survey, test threshold changes.
 * Depends on: actual Belize pack, chunkBridgeBuilder, ChunkGeodeticProjection,
 * worldCollisionSystem, finiteBarrierContact, chunkSurfaceProbe, WGS84, three.
 * Consumer: scripts/validateGeometry.mjs. No persistent mutation/network.
 * Units: degrees, metres, ASL approximation; deterministic flat ground fixture.
 * Failure: assertion fails CI. Status: regression authored, execution pending.
 * Knowledge: .aistudio/knowledge/belize_city_reference_reconstruction/artifacts/research.md.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {buildContinuousBridge,type BridgeBuildContext} from '../src/planet/chunkBridgeBuilder.ts';
import {ChunkGeodeticProjection} from '../src/planet/chunkGeodeticProjection.ts';
import {finiteBarrierContact} from '../src/planet/finiteBarrierContact.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodeticToEcef} from '../src/geodesy/wgs84.ts';
// Renderer ENU orientation uses geodesy/enuQuaternion.ts; numerical WGS84 math stays in wgs84.ts.
import {setEnuQuaternion} from '../src/geodesy/enuQuaternion.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import {probeChunkSurface} from '../src/planet/chunkSurfaceProbe.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

// A diagonal step can cross the infinite line even when its actual intersection
// is beyond the finite endpoint. Positive crossing and rounded endpoint cases.
assert.equal(finiteBarrierContact(-.5,2,1.5,2,-2,3,.41,true),null);
assert.equal(finiteBarrierContact(-.5,2,.5,2,3,3,.41,true),null);
assert.ok(finiteBarrierContact(-1,.2,1,.2,0,.4,.41,true));
assert.ok(finiteBarrierContact(.2,.1,2,.1,0,0,.41,false));
assert.equal(finiteBarrierContact(2,.1,4,.1,0,0,.41,false),null);
const chunks=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunk=chunks.bz_r90_c57;
const road=chunk.roads.find(r=>r.id==='w_295708238');assert.ok(road);
const lat=(chunk.bounds.minLat+chunk.bounds.maxLat)/2,lon=(chunk.bounds.minLon+chunk.bounds.maxLon)/2;
const my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const ctx:BridgeBuildContext={asphalt:createPosNormUvBuf(),bridgeWalkways:createPosNormUvBuf(),concrete:createPosNormUvBuf(),steel:createPosNormUvBuf(),pedestrianRail:createPosNormUvBuf(),pedestrianFence:createPosNormUvBuf(),laneWhite:createPosNormUvBuf(),walkableBridges:[],strips:[],barriers:[],metersPerLat:my,metersPerLon:mx,toLocal:(la,lo)=>{
  const east=(lo-lon)*mx,south=-(la-lat)*my,curveDrop=(east*east+south*south)/(2*WGS84_MEAN_RADIUS);
  return {east,south,elev:1.4-curveDrop,rawElev:1.4,curveDrop};
}};
buildContinuousBridge(road,ctx);
const geo=toBufferGeometry(ctx.bridgeWalkways)!;
const origin=new FloatingOrigin();origin.setOrigin(geodeticToEcef(17.5042,-88.19676,0));
const group=new T.Group();setEnuQuaternion(lat,lon,group.quaternion);
origin.ecefToLocal(geodeticToEcef(lat,lon,0),group.position);
const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.FrontSide}));mesh.userData.walkableProbe=true;group.add(mesh);
const sys=new WorldCollisionSystem();sys.registerChunk({chunkId:'actual-overpass',...chunk.bounds,strips:ctx.strips,disks:[],barriers:ctx.barriers,buildings:[],culvertCount:0});

// Measure the legacy coordinate mismatch before correcting the rendered mesh.
// This is a regression negative control, using the same independent ray.
const central=ctx.strips.find(s=>s.roadWidthM>4.19)!;assert.ok(central);
const probe={latDeg:(central.lat1+central.lat2)/2,lonDeg:(central.lon1+central.lon2)/2,altMeters:(central.startElevM+central.endElevM)/2};
const oldHit=probeChunkSurface([group],probe,origin);
// A vertical ray alone cannot detect a tangential offset on a broad flat deck.
// Independently compare a source vertex's true ECEF position against legacy
// world geometry; preserve the original ray reading as diagnostic evidence.
const pos=geo.getAttribute('position');
group.updateMatrixWorld(true);
const x=pos.getX(0),y=pos.getY(0),z=pos.getZ(0);
const source=geodeticToEcef(lat-z/my,lon+x/mx,y+(x*x+z*z)/(2*WGS84_MEAN_RADIUS));
const expectedLocal=origin.ecefToLocal(source);
const legacy=group.localToWorld(new T.Vector3(x,y,z));
const legacyError=legacy.distanceTo(expectedLocal);
assert.ok(legacyError>.02,'legacy vertex alignment unexpectedly within 2 cm');
new ChunkGeodeticProjection(lat,lon,my,mx).geometry(geo);
assert.ok(group.localToWorld(new T.Vector3(pos.getX(0),pos.getY(0),pos.getZ(0))).distanceTo(expectedLocal)<.002);
console.log('Legacy ray',oldHit,'independent legacy vertex error (m)',legacyError);
// Deliberately displace the corrected mesh vertically: the unchanged physical
// query must not accept the displaced rendered surface as parity.
const corrected=probeChunkSurface([group],probe,origin);
assert.ok(corrected!==null);
mesh.position.y+=.25;
const displaced=probeChunkSurface([group],probe,origin);
assert.ok(displaced===null||Math.abs(displaced-corrected)>.02,'negative control missed displaced mesh');
mesh.position.y-=.25;

// Probe every segment in the real render frame. Centreline and both walking
// offsets are within the visible ribbon; use triangle centroids away from seams.
let maxDelta=0,samples=0;
for(const s of ctx.strips){
  for(const tri of s.triangles??[]){
    const la=(tri[0][0]+tri[1][0]+tri[2][0])/3,lo=(tri[0][1]+tri[1][1]+tri[2][1])/3;
    const expected=(tri[0][2]+tri[1][2]+tri[2][2])/3;
    const support=sys.querySurface(la,lo,expected,1.4);
    const hit=probeChunkSurface([group],{latDeg:la,lonDeg:lo,altMeters:expected},origin);
    assert.ok(support.hasCollider&&hit!==null,'missing deck '+JSON.stringify({la,lo,expected,support,hit,tri}));
    // Independently verify local grade, including narrow miter triangles.
    const vertices=tri.map(v=>origin.ecefToLocal(geodeticToEcef(v[0],v[1],v[2])));
    const normal=vertices[1].clone().sub(vertices[0]).cross(vertices[2].clone().sub(vertices[0])).normalize();
    const up=origin.ecefToLocal(geodeticToEcef(la,lo,expected+1)).sub(origin.ecefToLocal(geodeticToEcef(la,lo,expected))).normalize();
    assert.ok(normal.dot(up)>=Math.cos(44*Math.PI/180),'deck grade exceeds configured walkable slope');
    // A 2 cm engineering envelope covers builder centerline curvature
    // approximations; the existing local 5/6 mm parity tests stay unchanged.
    const delta=Math.abs(hit-support.elevM);
    assert.ok(delta<.02,'actual-frame deck mismatch '+delta+' at '+la+','+lo);
    maxDelta=Math.max(maxDelta,delta);samples++;
  }
}
// March along the centreline at 0.12 m increments in both directions. This
// exercises actual switchback corners, rather than only isolated midpoints.
let steps=0;
for(const route of [ctx.strips,[...ctx.strips].reverse()]){
  for(const s of route){
    const reverse=route!==ctx.strips;
    const a=reverse?[s.lat2,s.lon2,s.endElevM]:[s.lat1,s.lon1,s.startElevM];
    const b=reverse?[s.lat1,s.lon1,s.startElevM]:[s.lat2,s.lon2,s.endElevM];
    const n=Math.ceil(Math.hypot((b[0]-a[0])*my,(b[1]-a[1])*mx)/.12);
    for(let i=1;i<=n;i++){
      const f=(i-1)/n,g=i/n;
      const fromLat=a[0]+(b[0]-a[0])*f,fromLon=a[1]+(b[1]-a[1])*f;
      const toLat=a[0]+(b[0]-a[0])*g,toLon=a[1]+(b[1]-a[1])*g,alt=a[2]+(b[2]-a[2])*g;
      const result=sys.resolveHorizontalMovement(fromLat,fromLon,toLat,toLon,alt);
      assert.ok(!result.blocked,'centerline blocked '+JSON.stringify({toLat,toLon,alt,hit:result.hitKind}));
      const support=sys.querySurface(toLat,toLon,alt,1.4);
      assert.ok(support.hasCollider&&Math.abs(support.elevM-alt)<.32,'lost centreline support');
      steps++;
    }
  }
}
console.log('Geodetic bridge triangle samples',samples,'maximum delta metres',maxDelta,'centerline movement steps',steps);

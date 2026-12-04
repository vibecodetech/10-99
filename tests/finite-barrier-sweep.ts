/**
 * File: tests/finite-barrier-sweep.ts — finite capsule cap and cell-seam regression.
 * Purpose: independently reproduce short-face tunnel paths missed by R41.
 * Responsibilities: actual registry contacts, finite endpoint clearance,
 * normal/correction consistency, inactive/above/retreat controls. No renderer,
 * survey, velocity loop, multi-obstacle CCD or performance acceptance.
 * Depends on src/planet/finiteBarrierContact.ts, worldCollisionSystem.ts,
 * collisionCellCoverage.ts, src/geodesy/localWgs84Metric.ts, node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. Units local metres, WGS84 degrees/ASL.
 * Deterministic synthetic charts, no persistent mutation or network. Failure:
 * assertion fails validation. Knowledge geodesy-physics.md and consolidated-
 * repair-working.md; CHANGELOG.md. R42 candidate; browser acceptance pending.
 */
import assert from 'node:assert/strict';
import {finiteBarrierContact} from '../src/planet/finiteBarrierContact.ts';
import {WorldCollisionSystem,type BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
import {CELL_LAT,CELL_LON,horizontalBarrierCellKeys} from '../src/planet/collisionCellCoverage.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
const radius=.34;
// The contact normal is radial; the correction is a distinct stop displacement.
const cap=finiteBarrierContact(-.4,-.7,-.2,-.7,0,-1.4,radius,true);
assert.ok(cap&&cap.t===1&&cap.correctionX!==undefined&&cap.correctionY!==undefined);
assert.ok(Math.abs(Math.hypot(cap.nx,cap.ny)-1)<1e-10);
assert.ok(Math.hypot(cap.correctionX+.2,cap.correctionY+.7)>=radius);
assert.equal(finiteBarrierContact(-.4,-.7,-.2,-.7,0,-1.4,radius,false),null);
assert.equal(finiteBarrierContact(-.4,-.7,-.2,-.7,0,1.4,radius,true),null);
assert.equal(finiteBarrierContact(-.8,-.7,-.6,-.7,0,-1.4,radius,true),null);
assert.equal(horizontalBarrierCellKeys(0,0,0,10),null,'bounded angular fallback');
const kinds:BarrierSegmentCollider['kind'][]=['building_wall','bridge_railing','canal_railing','seawall','vehicle_body'];
// Side-entry/cap-exit: the source/destination both clear the finite capsule,
// and the centerline crossing lies past its endpoint. The first hit is a side.
const side=finiteBarrierContact(-1.3,.1,-.3,.1,-.8,.6,radius,true);
assert.ok(side&&side.t>0&&side.t<1&&side.correctionY!==undefined);
// A requested endpoint penetration must not eject the body through the cap.
const overlap=finiteBarrierContact(-.4,-.1,-.2,-.1,0,-.8,radius,true);
assert.ok(overlap&&overlap.correctionY!==undefined&&overlap.correctionY<-.1);
let caps=0,seams=0,negative=0,above=0,inactive=0,stopChecks=0,sideExits=0,capOverlap=0;
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 for(const kind of kinds){
  const sys=new WorldCollisionSystem();
  type Point={lat:number;lon:number};
  const setup=(a:Point,b:Point)=>sys.registerChunk({chunkId:'fixture',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,
   strips:[],disks:[],buildings:[],culvertCount:0,barriers:[{lat1:a.lat,lon1:a.lon,lat2:b.lat,lon2:b.lon,baseElevM:1,topElevM:3,thicknessM:0,kind}]});
  const move=(a:Point,b:Point,height=1)=>sys.resolveHorizontalMovement(a.lat,a.lon,b.lat,b.lon,height,radius);
  for(const theta of [0,Math.PI/6,Math.PI/2,Math.PI]){
   const u=Math.cos(theta),v=Math.sin(theta);
   const geo=(x:number,y:number)=>({lat:lat+(x*v+y*u)/my,lon:lon+(x*u-y*v)/mx});
   const local=(p:Point)=>{const x=(p.lon-lon)*mx,y=(p.lat-lat)*my;return {x:x*u+y*v,y:-x*v+y*u};};
   setup(geo(-.1,0),geo(.1,0));
   // The center path crosses the extension, but its finite-radius body
   // intersects the rounded end. Both endpoint signs and directions matter.
   for(const end of [-1,1])for(const dir of [-1,1]){
    const from=geo(.3*end,-.7*dir),to=geo(.3*end,.7*dir),hit=move(from,to);
    assert.equal(hit.blocked,true);assert.equal(hit.hitKind,kind);caps++;
    const p=local({lat:hit.latDeg,lon:hit.lonDeg});
    assert.ok(p.y*dir<0,'must stop on approach side of cap');
    assert.ok(Math.hypot(p.x-.1*end,p.y)>=radius-1e-5,'resolved capsule overlaps cap');stopChecks++;
    assert.equal(move(geo(.7*end,-.7*dir),geo(.7*end,.7*dir)).blocked,false);negative++;
    assert.equal(move(from,to,4).blocked,false);above++;
    // An endpoint-overlapping destination must remain on the incoming side.
    const endHit=move(from,geo(.3*end,.1*dir));assert.equal(endHit.blocked,true);
    const q=local({lat:endHit.latDeg,lon:endHit.lonDeg});
    assert.ok(q.y*dir<0);assert.ok(Math.hypot(q.x-.1*end,q.y)>=radius-1e-5);capOverlap++;
   }
   // A diagonal from over the middle of a longer face exits beyond the end.
   setup(geo(-.5,0),geo(.5,0));
   for(const end of [-1,1])for(const dir of [-1,1]){
    const a=geo(0,.7*dir),b=geo(.8*end,-.1*dir),hit=move(a,b);
    assert.equal(hit.blocked,true);const q=local({lat:hit.latDeg,lon:hit.lonDeg});
    assert.ok(q.y*dir>=radius-1e-5);sideExits++;
   }
  }
  // Place the complete padded barrier before an index seam and request a
  // legal 3m step across it. Test both angular axes and traversal directions.
  for(const axis of ['lat','lon'] as const)for(const dir of [-1,1]){
   const seam=axis==='lon'?Math.floor(lon/CELL_LON)*CELL_LON:Math.floor(lat/CELL_LAT)*CELL_LAT;
   const geo=(across:number,along:number)=>axis==='lon'?{lat:lat+along/my,lon:seam+across/mx}:{lat:seam+across/my,lon:lon+along/mx};
   setup(geo(-dir*1.7,-.1),geo(-dir*1.7,.1));
   const from=geo(-dir*2.5,0),to=geo(dir*.5,0),hit=move(from,to);
   assert.equal(hit.blocked,true);assert.equal(hit.hitKind,kind);seams++;
   const resolved=axis==='lon'?(hit.lonDeg-seam)*mx:(hit.latDeg-seam)*my;
   assert.ok(resolved*dir<=-1.7-radius+1e-5);stopChecks++;
   assert.equal(move(geo(-dir*2.5,.7),geo(dir*.5,.7)).blocked,false);negative++;
   sys.setChunkActive('fixture',false);assert.equal(move(from,to).blocked,false);inactive++;
  }
 }
}
console.log('FINITE_BARRIER_SWEEP_PASS',JSON.stringify({caps,seams,negative,above,inactive,stopChecks,sideExits,capOverlap}));

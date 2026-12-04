/**
 * File: tests/building-facade-directional-clearance.ts — physical entrance run regression.
 * Purpose: verify actual facade index against independent analytic distances
 * at multiple Earth charts and rotations. Responsibilities: preserve full
 * front-corridor exclusion, admit truly clear outward routes beside/behind a
 * road, test finite endpoints, mixed ownership, index overflow and invalid input.
 * Non-responsibilities: surveyed road widths, actual sidewalk grade, browser,
 * source mutation or structural/accessibility certification. Engineering layer.
 * Depends on src/planet/buildingRoadClearance.ts, entryCorridorDistance.ts,
 * buildingEntryAdmission.ts, buildingEntryClearance.ts, buildingEntryApproachPlan.ts,
 * buildingAperture.ts, buildingDoorDefinition.ts, src/geodesy/localWgs84Metric.ts,
 * src/world/worldRegistryTypes.ts (type), node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. Local metres, WGS84 degrees, ASL.
 * Deterministic and read-only; failed assertions block the full native gate.
 * Knowledge consolidated-repair-working.md; CHANGELOG.md. R40 candidate.
 */
import assert from 'node:assert/strict';
import {buildFacadeClearance} from '../src/planet/buildingRoadClearance.ts';
import {corridorDistanceSquared,safeEntryCorridorDepth} from '../src/planet/entryCorridorDistance.ts';
import {resolvePhysicalBuildingEntry} from '../src/planet/buildingEntryAdmission.ts';
import {checkedBuildingEntryClearance} from '../src/planet/buildingEntryClearance.ts';
import {planEntryApproach} from '../src/planet/buildingEntryApproachPlan.ts';
import {createInteriorShell} from '../src/planet/buildingAperture.ts';
import {createEntryDoor,type DoorDefinition} from '../src/planet/buildingDoorDefinition.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoRoad} from '../src/world/worldRegistryTypes.ts';

let charts=0,clearRuns=0,frontLimits=0,endpointLimits=0,ownership=0,overflow=0,direct=0,flights=0,rejected=0;
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 for(const angle of [0,Math.PI/6,Math.PI/3,Math.PI/2,Math.PI,Math.PI*1.5]){
  // Deliberately shift the doorway near a spatial cell boundary and rotate it.
  const ux=Math.cos(angle),uz=Math.sin(angle),x=31.9,z=-32.1;
  const world=(a:number,o:number)=>({e:x+ux*a-uz*o,s:z+uz*a+ux*o});
  const geo=(a:number,o:number):[number,number]=>{const p=world(a,o);return [lat-p.s/my,lon+p.e/mx];};
  const road=(points:readonly (readonly [number,number])[],id='fixture',highway='residential'):NarcoRoad=>({id,name:'Fixture',ref:'',highway,width:2,widthEvidence:{source:'osm_width',value:'2'},bridge:false,surface:'asphalt',coords:points.map(([a,o])=>geo(a,o))});
  const clearance=(roads:readonly NarcoRoad[],paths=true)=>buildFacadeClearance(roads,lat,lon,my,mx,paths)(x,z,ux,uz,1);
  const behind=road([[-4,-1.4],[4,-1.4]],'behind');
  const beside=road([[2.5,-1],[2.5,4]],'beside');
  // Independent capsule geometry: radius 1.25m and the swept rectangle is
  // [-1,1] x [0,2]. Behind and beside are separated from the entire sweep.
  assert.equal(clearance([behind]),2);assert.equal(clearance([beside]),2);
  assert.equal(clearance([behind,beside]),2);clearRuns+=3;
  // Across the front, a 2.25m parallel centerline permits exactly 1m run.
  const front=road([[-5,2.25],[5,2.25]],'front');
  assert.ok(Math.abs(clearance([front])-1)<1e-6);
  assert.ok(Math.abs(clearance([behind,front,beside])-1)<1e-6);
  assert.equal(clearance([road([[-4,1.1],[4,1.1]])]),0);frontLimits+=3;
  // For a finite endpoint at (1.75,2), the corner contact occurs at
  // 2 - sqrt(1.25^2 - .75^2) = 1m; do not extend the road to an infinite line.
  const end=road([[1.75,2],[6,2]],'endpoint');
  assert.ok(Math.abs(clearance([end])-1)<1e-6);
  assert.equal(clearance([road([[2.4,2],[6,2]])]),2);endpointLimits+=2;
  // Preserve the explicit path and bridge policy, including blocked flight space.
  const path=road([[-3,1],[3,1]],'path','footway');
  assert.equal(clearance([path],false),2);assert.equal(clearance([path]),0);
  assert.equal(clearance([{...front,bridge:true}]),2);ownership+=3;
  // A long diagonal segment spanning far more than the cell budget must
  // remain physically present through exact fallback, not disappear.
  const long=road([[-6000,6000], [6000,-6000]],'long');
  assert.equal(clearance([long]),0);overflow++;
  const ring=[world(-5,0),world(5,0),world(5,-8),world(-5,-8)];
  const makeShell=(floorY:number)=>createInteriorShell(ring,0,floorY,5,lat,lon,my,mx,'Fixture',2,2.15)!;
  const admit=(floorY:number,roads:readonly NarcoRoad[])=>{
   const shell=makeShell(floorY),query=buildFacadeClearance(roads,lat,lon,my,mx,true);
   const run=(d:DoorDefinition)=>query(d.hinge.e+d.ux*d.width/2,d.hinge.s+d.uz*d.width/2,d.ux,d.uz,d.width/2);
   return resolvePhysicalBuildingEntry({id:'direction',ring,shell,sampleElevation:()=>1,
    doorClear:d=>checkedBuildingEntryClearance(d,ring,run(d),()=>1,()=>true),
    approachFor:d=>planEntryApproach(d,run(d),()=>1,()=>true)});
  };
  // The same physical route gate consumes the directional clearance for a
  // low threshold and a real five-riser flight. Source geometry is untouched.
  const a=admit(1.15,[behind,beside]);assert.ok(a.shell);assert.equal(a.approach,null);direct++;
  const f=admit(1.74,[behind,beside]);assert.ok(f.shell&&f.approach);assert.equal(f.approach.count,5);flights++;
  const denied=admit(1.74,[front]);assert.equal(denied.shell,null);rejected++;
  const door=createEntryDoor('direction',ring,makeShell(1.74));assert.ok(Math.abs(door.ux-ux)<1e-12&&Math.abs(door.uz-uz)<1e-12);
  charts++;
 }
}
// Pure geometric controls include degenerate source segments, a grazing
// capsule, zero-depth seam intersection and invalid input (no silent result).
assert.equal(corridorDistanceSquared({ax:0,ay:0,bx:0,by:0},1,0),0);
assert.equal(corridorDistanceSquared({ax:3,ay:1,bx:3,by:1},1,2),4);
assert.equal(safeEntryCorridorDepth({ax:2.25,ay:0,bx:2.25,by:2},1,1.25,2),0);
assert.throws(()=>corridorDistanceSquared({ax:NaN,ay:0,bx:0,by:0},1,2));
assert.throws(()=>safeEntryCorridorDepth({ax:0,ay:0,bx:1,by:0},1,-1,2));
assert.throws(()=>buildFacadeClearance([],0,0,0,1));
assert.throws(()=>buildFacadeClearance([],0,0,1,1)(0,0,2,0,1));
console.log('DIRECTIONAL_FACADE_CLEARANCE_PASS',JSON.stringify({charts,clearRuns,frontLimits,endpointLimits,ownership,overflow,direct,flights,rejected}));

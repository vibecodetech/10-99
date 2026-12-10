/**
 * File: tests/building-envelope-source-contract.ts — native dimensional regression.
 * Purpose: discriminate measured, legacy and count-derived envelopes in the real
 * chunk builder, including identical numeric values with different evidence.
 * Responsibilities: source immutability, actual roof width/depth/height, occupied
 * floor budget and incompatible count rejection. R37 additionally walks the
 * actual emitted approach support stations through the production collision registry.
 * No surveys or player acceptance.
 * Depends on chunkBuildingBuilder.ts, chunkGeodeticProjection.ts, localWgs84Metric.ts,
 * GeospatialPipeline, worldRegistryTypes.ts, worldCollisionSystem.ts,
 * three and node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. Local/ECEF metres, WGS84 degrees.
 * Deterministic flat-ground fixture, no runtime external calls or persistent writes.
 * Failure: any assertion fails native validation. Existing two-storey stair,
 * ceiling, spawn and collision regressions remain separate and unchanged.
 * Knowledge consolidated-repair-working.md; CHANGELOG v0.1.122-alpha.
 * Status: corrective regression, full native validation pending.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import {ChunkGeodeticProjection} from '../src/planet/chunkGeodeticProjection.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import type {NarcoChunkData,NarcoBuilding} from '../src/world/worldRegistryTypes.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';

type Fixture={name:string;height:number;levels:number;raw:string;kind:'osm_height'|'osm_levels_estimate';expand:boolean};
const cases:readonly Fixture[]=[
  {name:'legacy two-storey total',height:6.4,levels:2,raw:'2',kind:'osm_levels_estimate',expand:false},
  {name:'explicit height',height:6.4,levels:2,raw:'6.4',kind:'osm_height',expand:false},
  {name:'explicit height equals estimator',height:6.8,levels:2,raw:'6.8',kind:'osm_height',expand:false},
  {name:'consistent count estimate',height:6.8,levels:2,raw:'2',kind:'osm_levels_estimate',expand:true},
  {name:'conflicting independent count',height:6.8,levels:3,raw:'2',kind:'osm_levels_estimate',expand:false},
];
let meshChecks=0,clearanceChecks=0,approachSupportChecks=0;
for(const [lat,lon] of [[17.5,-88.2],[-33,151]]) {
  const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
  const geo=(e:number,s:number):[number,number]=>[lat-s/my,lon+e/mx];
  const footprint=[geo(-8,-7),geo(-8,7),geo(8,7),geo(8,-7)];
  const bounds={minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01};
  const pipeline=new GeospatialPipeline();
  pipeline.sampleElevation=()=>1.5;
  for(const fixture of cases) {
    // Keep the location, footprint and semantic class identical; only evidence
    // changes. No location-specific eligibility or modified source geometry.
    const source:NarcoBuilding={id:'envelope-fixture',name:'Residential fixture',kind:'residential',
      height:fixture.height,heightEvidence:{source:fixture.kind,value:fixture.raw},
      reportedLevels:fixture.levels,roofShape:'flat',center:[lat,lon],footprint};
    const chunk:NarcoChunkData={id:'envelope-fixture',row:0,col:0,bounds,roads:[],buildings:[source],waterways:[],naturalAreas:[],pois:[]};
    const original=JSON.stringify(chunk);
    const built=buildChunkBuildingsGeometry(chunk,lat,lon,my,mx,pipeline);
    assert.equal(JSON.stringify(chunk),original,fixture.name+' immutable source');
    const record=built.inspectRecords[0];
    assert.ok(record,fixture.name+' missing record');
    assert.equal(record.levels,fixture.levels);
    if(fixture.expand) {
      assert.ok(record.heightM>fixture.height,fixture.name+' must reserve nominal walls plus roof/plinth');
      assert.ok(record.floorHeightM>=3.15-1e-9);
    } else {
      assert.ok(Math.abs(record.heightM-fixture.height)<1e-8,fixture.name+' total changed');
    }
    // Preserve realistic interior clearances without inventing a third storey
    // inside the contradictory 6.8 m source envelope. The unchanged original
    // building-two-storeys suite still checks actual stairs and collision.
    if(fixture.levels===2) {
      assert.equal(record.constructedLevels,2,record.provenance);
      assert.ok(record.floorHeightM-.18>=2.4-1e-9,fixture.name+' slab-adjusted floor clearance');
      // Preserve the original envelope assertion; exercise the actual external
      // stair support that previously failed at the 6.8 m measured envelope.
      const steps=built.interiorStrips.filter(s=>s.kind==='building_entry');
      assert.equal(steps.length,fixture.height===6.8?5:4,fixture.name+' exterior tread count');
      const door=built.entryDoors.find(d=>!d.id.includes(':room:'));assert.ok(door);
      const registry=new WorldCollisionSystem();
      registry.registerChunk({...bounds,chunkId:'envelope-fixture',strips:built.interiorStrips,disks:[],
        barriers:built.interiorBarriers,buildings:built.colliders,culvertCount:0});
      const station=(out:number)=>{
        const e=door.hinge.e+door.ux*door.width/2-door.uz*out;
        const z=door.hinge.s+door.uz*door.width/2+door.ux*out;
        return {lat:lat-z/my,lon:lon+e/mx,curve:(e*e+z*z)/(2*WGS84_MEAN_RADIUS)};
      };
      let altitude=1.5;
      // Check physical support for ascent and descent at tread centers, not
      // merely a planned elevation. No teleport or modified source heights.
      const stations=Array.from({length:steps.length},(_,i)=>station((steps.length-i-.5)*.36));
      for(const p of stations){
        const support=registry.querySurface(p.lat,p.lon,altitude,1.5);
        assert.equal(support.surfaceKind,'building_entry');
        assert.ok(support.elevM-altitude>=-.002&&support.elevM-altitude<=.181);
        altitude=support.elevM;approachSupportChecks++;
      }
      const inner=station(-.30),floor=registry.querySurface(inner.lat,inner.lon,altitude,1.5);
      assert.equal(floor.surfaceKind,'building_floor');
      assert.ok(Math.abs(floor.elevM-(door.floorY+inner.curve))<.002);
      altitude=floor.elevM;approachSupportChecks++;
      for(const p of [...stations].reverse()){
        const support=registry.querySurface(p.lat,p.lon,altitude,1.5);
        assert.equal(support.surfaceKind,'building_entry');
        assert.ok(altitude-support.elevM>=-.002&&altitude-support.elevM<=.181);
        altitude=support.elevM;approachSupportChecks++;
      }
      assert.ok(altitude-1.5<=.181);
    } else {
      assert.ok((record.constructedLevels??0)<3,fixture.name+' incompatible storeys falsely constructed');
    }
    clearanceChecks++;
    // Measure the actual projected roof buffer, not just the inspector's
    // scalar. Ground elevation is an independently fixed 1.5 m fixture.
    assert.ok(built.roofs,fixture.name+' missing roof');
    new ChunkGeodeticProjection(lat,lon,my,mx).geometry(built.roofs);
    const box=built.roofs.boundingBox!;
    assert.ok(Math.abs(box.max.x-box.min.x-16)<.02,fixture.name+' roof width');
    assert.ok(Math.abs(box.max.z-box.min.z-14)<.02,fixture.name+' roof depth');
    assert.ok(Math.abs(box.max.y-1.5-record.heightM)<.002,fixture.name+' roof height');
    assert.ok(Math.abs(record.widthM-16)<.02&&Math.abs(record.depthM-14)<.02);
    meshChecks+=4;
    for(const value of Object.values(built))if(value instanceof T.BufferGeometry)value.dispose();
  }
}
console.log('BUILDING_SOURCE_ENVELOPE_NATIVE_PASS',JSON.stringify({fixtures:cases.length*2,meshChecks,clearanceChecks,approachSupportChecks}));

/**
 * File: tests/dimensional-inspection.ts — customary and physical-world fixtures.
 * Depends on customaryUnits.ts, physicalMeasurements.ts, localWgs84Metric.ts,
 * reportedBuildingLevels.ts, chunkBuildingDetails.ts, chunkBuildingBuilder.ts,
 * chunkMilepostBuilder.ts, chunkCorridorTopology.ts and registry types.
 * Consumer validateGeometry.mjs. Deterministic synthetic WGS84/SI, no survey,
 * runtime/browser or source writes. Assertion failures block validation.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.43.
 */
import assert from 'node:assert/strict';
import {metresPerFoot,metresPerMile,squareMetresPerAcre,formatMph} from '../src/geodesy/customaryUnits.ts';
import {measureRouteMetres,measureLocalBoundaryArea} from '../src/geodesy/physicalMeasurements.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {getArchitecturalSpec} from '../src/planet/chunkBuildingDetails.ts';
import {reportedBuildingLevels} from '../src/world/reportedBuildingLevels.ts';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import {buildChunkMileposts} from '../src/planet/chunkMilepostBuilder.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import type {NarcoBuilding,NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const lat=17.5,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const p=(x:number,z:number)=>({latDeg:lat-z/my,lonDeg:lon+x/mx});
const coord=(x:number,z:number):[number,number]=>{const q=p(x,z);return [q.latDeg,q.lonDeg];};
assert.equal(metresPerFoot,.3048);assert.equal(metresPerMile,1609.344);
assert.ok(Math.abs(squareMetresPerAcre-4046.8564224)<1e-9);assert.equal(formatMph(1609.344/3600),'1.0 mph');
const side=Math.sqrt(squareMetresPerAcre),area=measureLocalBoundaryArea([p(0,0),p(side,0),p(side,side),p(0,side)]);
assert.ok(Math.abs(area-squareMetresPerAcre)<.1,'one acre '+area);
assert.throws(()=>measureLocalBoundaryArea([p(0,0),p(side,side),p(side,0),p(0,side)]));
assert.throws(()=>measureLocalBoundaryArea([p(0,0),p(6000,0),p(0,1)]));
const route=measureRouteMetres([p(0,0),p(100,0),p(100,100)]);
assert.ok(Math.abs(route-200)<.01);assert.ok(route>measureRouteMetres([p(0,0),p(100,100)]));
const b:NarcoBuilding={id:'fixture',name:'Fixture',kind:'hotel',height:18.288,heightEvidence:{source:'osm_height',value:'60 ft'},reportedLevels:6,roofShape:'flat',center:coord(0,0),footprint:[coord(-10,-10),coord(10,-10),coord(10,10),coord(-10,10)]};
assert.equal(reportedBuildingLevels(b),6);assert.equal(getArchitecturalSpec(b,400,4,.5,.5).levels,6);
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:lat-.02,maxLat:lat+.02,minLon:lon-.02,maxLon:lon+.02},roads:[],buildings:[],waterways:[],naturalAreas:[],pois:[]};
const moved={...b,center:coord(1000,1000),footprint:[coord(990,990),coord(1010,990),coord(1010,1010),coord(990,1010)]};
const g=buildChunkBuildingsGeometry({...chunk,buildings:[moved]},lat,lon,my,mx,{sampleElevation:()=>.1});
const rec=g.inspectRecords[0];assert.ok(rec);assert.ok(Math.abs(rec.baseElevM-.26)<.002);assert.equal(rec.levels,6);
assert.ok(Math.abs(rec.heightM-18.288)<1e-9);assert.ok(Math.abs((rec.footprintAreaM2??0)-400)<.01);
const road:NarcoRoad={id:'r',name:'Road',ref:'',highway:'primary',surface:'asphalt',width:6,widthEvidence:{source:'osm_width',value:'6'},bridge:false,coords:[coord(0,-20),coord(0,20)]};
const marker={id:'n_fixture',name:'Mile 92',kind:'highway_milepost',lat:coord(8,0)[0],lon:coord(8,0)[1],milepost:{mile:92,source:'synthetic',facingDeg:90}};
const c={...chunk,roads:[road],pois:[marker]},pipe={sampleElevation:()=>2};
const corridor=resolveChunkCorridorTopology(c,lat,lon,my,mx,pipe);
const signs=buildChunkMileposts(c,lat,lon,my,mx,pipe,corridor);
assert.ok(signs.geometry);assert.equal(signs.signs[0].name,'Mile 92');assert.equal(signs.colliders.length,2);assert.deepEqual(signs.unresolved,[]);
const bad=buildChunkMileposts({...c,pois:[{...marker,lat,lon}]},lat,lon,my,mx,pipe,corridor);
assert.equal(bad.geometry,null);assert.equal(bad.colliders.length,0);assert.equal(bad.unresolved.length,1);
const unknown=buildChunkMileposts({...c,pois:[{...marker,milepost:{mile:92,source:'synthetic'}}]},lat,lon,my,mx,pipe,corridor);
assert.equal(unknown.signs.length,0);assert.equal(unknown.unresolved.length,1);
signs.geometry.dispose();
console.log('Customary units, route/acre, building evidence/datum and mapped milepost assembly PASS');

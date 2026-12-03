/**
 * File: tests/atlas-national-scale.ts — atlas physical coordinate regression.
 * Purpose: independent national scale witnesses and worldwide query controls.
 * Responsibilities: WGS84 distance, radius/nearest, local ENU, seam, invalid
 * input and location context consistency; preserve original gazetteer anchors.
 * Non-responsibilities: national polygon area, road distance, DEM accuracy,
 * complete native mesh, collision, rendering or owner acceptance.
 * Layer/state: transient tests, no permanent writes. Dependencies:
 * node:assert/strict, src/geospatial/atlasSpatialMetric.ts and americasAtlas.ts.
 * Consumer: scripts/validateGeometry.mjs. Units: degrees, SI metres.
 * Deterministic references: GeographicLib 2.1 WGS84 inverse; PROJ 9.x
 * topocentric reference (pyproj 3.7.2); actual source anchor coordinates.
 * Failure: assertion/nonzero exit, no tolerance change to hide a defect.
 * Knowledge: R33 national-scale record; geodesy-physics.md. No source survey.
 * Status: scoped helper and native integration regression; full CI pending.
 */
import assert from 'node:assert/strict';
import {createAtlasSpatialFrame,measureAtlasPoint,projectAtlasPoint,nearestAtlasPoint,atlasPointsInRadius} from '../src/geospatial/atlasSpatialMetric.ts';
import {AMERICAS_ATLAS,findNearestSettlement,getSettlementsInRadius,resolveLocationContext} from '../src/geospatial/americasAtlas.ts';
import type {StreetSegmentSpec,LandmarkSpec} from '../src/types.ts';

// National witnesses use the embedded source anchor coordinates, not road routes
// or inferred country extrema. The last six exercise global coordinate behavior.
const pairs=[
  ['Corozal–Punta Gorda',18.3938,-88.3885,16.0984,-88.8097,257954.80876593327],
  ['Belize City–Belmopan',17.4958,-88.1862,17.251,-88.759,66629.83540166906],
  ['Belize City–San Ignacio',17.4958,-88.1862,17.1588,-89.0696,101040.117435225],
  ['Belize City–San Pedro',17.4958,-88.1862,17.9214,-87.9611,52810.61565323448],
  ['Belize City–Dangriga',17.4958,-88.1862,16.9692,-88.2321,58483.859372743565],
  ['Corozal–Orange Walk',18.3938,-88.3885,18.0812,-88.5633,39228.88733933652],
  ['high-latitude radius',89,0,89,1,1949.3019931248934],
  ['southern high-latitude radius',-89,0,-89,1,1949.3019931248934],
  ['antimeridian',17.5,179.99,17.5,-179.99,2123.9886623522975],
  ['polar seam',90,0,89.99,120,1116.9397954771944],
  ['national coverage north–south',15.7,-89.35,18.6,-89.35,320946.1545581563],
  ['national coverage width',17.15,-89.35,17.15,-87.35,212800.5770331325],
] as const;
let distanceControls=0,radiusControls=0,maxError=0;
for(const [name,latDeg,lonDeg,targetLat,targetLon,expected] of pairs){
  const frame=createAtlasSpatialFrame({latDeg,lonDeg});
  const point={latDeg:targetLat,lonDeg:targetLon};
  const measured=measureAtlasPoint(frame,point);
  const error=Math.abs(measured.distanceMeters-expected);
  maxError=Math.max(maxError,error);
  // 1 cm tolerance is independent of the old angular approximation.
  assert.ok(error<.01,name+' distance error '+error);
  assert.ok(measured.chordM<=measured.distanceMeters+1e-6,name+' chord lower bound');
  distanceControls++;
  // Test both sides of an independently measured radius, not just a broad inclusion.
  assert.equal(atlasPointsInRadius(frame,[point],expected+.02).length,1,name+' positive radius');
  assert.equal(atlasPointsInRadius(frame,[point],expected-.02).length,0,name+' negative radius');
  radiusControls+=2;
  console.log('ATLAS_DISTANCE',JSON.stringify({name,expected,measured:measured.distanceMeters,error}));
}

// The old radius clamp excludes a real point roughly 1.95 km away at 89°.
const polar=createAtlasSpatialFrame({latDeg:89,lonDeg:0});
const east={id:'east',latDeg:89,lonDeg:1},south={id:'south',latDeg:88.97,lonDeg:0};
const oldRadius=Math.max(10000,111320*Math.cos(89*Math.PI/180));
assert.ok(oldRadius>2000,'legacy radius negative witness');
assert.equal(atlasPointsInRadius(polar,[east,south],2000)[0]?.point.id,'east');
// The old nearest-ranking cosine floor also incorrectly prefers the southern point.
assert.ok(.03<.15,'legacy angular ranking negative witness');
assert.equal(nearestAtlasPoint(polar,[south,east]).point.id,'east');
assert.equal(nearestAtlasPoint(polar,[east,south],p=>p.id!=='east').point.id,'south');
assert.equal(nearestAtlasPoint(polar,[east,{...east,id:'tie'}]).point.id,'east');
assert.throws(()=>nearestAtlasPoint(polar,[east],()=>false),RangeError);

// A local offset is measured against PROJ's independent ECEF/topocentric pipeline.
const localFrame=createAtlasSpatialFrame({latDeg:17.4958,lonDeg:-88.1862});
const p=projectAtlasPoint(localFrame,{latDeg:17.4968,lonDeg:-88.1852});
assert.ok(Math.abs(p.eastM-106.20129173192544)<1e-6);
assert.ok(Math.abs(p.northM-110.67499057801578)<1e-6);
// Local projection of a point and radius classification must not be conflated.
const opposite={latDeg:-17.4958,lonDeg:91.8138};
assert.equal(atlasPointsInRadius(localFrame,[opposite],1000).length,0);
const same={latDeg:17.4958,lonDeg:-88.1862};
assert.equal(measureAtlasPoint(localFrame,same).distanceMeters,0);
assert.equal(atlasPointsInRadius(localFrame,[same],0).length,1);
// Physically identical coordinates at both poles and the seam must have exactly
// zero distance and belong to a zero-radius query. This failed the first candidate.
for(const [a,b] of [
  [{latDeg:90,lonDeg:0},{latDeg:90,lonDeg:120}],
  [{latDeg:-90,lonDeg:-30},{latDeg:-90,lonDeg:120}],
  [{latDeg:17.5,lonDeg:-180},{latDeg:17.5,lonDeg:180}],
]){
  const frame=createAtlasSpatialFrame(a);
  assert.deepEqual(projectAtlasPoint(frame,b),{eastM:0,northM:0,chordM:0});
  assert.equal(measureAtlasPoint(frame,b).distanceMeters,0);
  assert.equal(atlasPointsInRadius(frame,[b],0).length,1);
}
for(const invalid of [NaN,Infinity,-Infinity,-91,91])assert.throws(()=>createAtlasSpatialFrame({latDeg:invalid,lonDeg:0}),RangeError);
for(const invalid of [NaN,Infinity,-Infinity,-181,181])assert.throws(()=>projectAtlasPoint(localFrame,{latDeg:0,lonDeg:invalid}),RangeError);
for(const invalid of [NaN,Infinity,-Infinity,-1])assert.throws(()=>atlasPointsInRadius(localFrame,[same],invalid),RangeError);
console.log('ATLAS_SCOPED_PASS',JSON.stringify({distanceControls,radiusControls,maxErrorM:maxError,localProjection:p}));

// BEGIN NATIVE ATLAS INTEGRATION — these calls require the full real atlas.
// Protect the original source anchors and the actual exported application queries.
const source=(id:string)=>{
  const record=AMERICAS_ATLAS.find(s=>s.id===id);
  assert.ok(record,'Missing original atlas anchor '+id);
  return record;
};
const city=source('belize-city'),pedro=source('san-pedro-bz'),corozal=source('corozal-town'),pg=source('punta-gorda');
assert.deepEqual([city.latDeg,city.lonDeg,pedro.latDeg,pedro.lonDeg],[17.4958,-88.1862,17.9214,-87.9611]);
assert.deepEqual([corozal.latDeg,corozal.lonDeg,pg.latDeg,pg.lonDeg],[18.3938,-88.3885,16.0984,-88.8097]);
assert.ok(Math.abs(measureAtlasPoint(createAtlasSpatialFrame(corozal),pg).distanceMeters-257954.80876593327)<.01);
const within=(r:number)=>getSettlementsInRadius(city.latDeg,city.lonDeg,r,AMERICAS_ATLAS.length).find(x=>x.settlement.id===pedro.id);
assert.ok(within(52810.64));assert.equal(within(52810.59),undefined);
assert.ok(Math.abs(within(52810.64)!.distM-52810.61565323448)<.01);
assert.equal(findNearestSettlement(city.latDeg,city.lonDeg,false).distanceMeters,0);
// A selected active settlement's bearing and ENU geometry must share its origin.
const active={...city,id:'test-active-chart',lonDeg:city.lonDeg+.001};
const street:StreetSegmentSpec={name:'TEST_ACTIVE_CHART_STREET',e1:-200,n1:0,e2:200,n2:0,width:8,tier:'primary'};
const lm:LandmarkSpec={name:'TEST_ACTIVE_CHART_LANDMARK',subtitle:'fixture',kind:'plaza',eastM:-106,northM:0,description:'fixture only'};
const context=resolveLocationContext(city.latDeg,city.lonDeg,active,[street],[lm],0);
assert.equal(context.settlement?.id,active.id);
assert.equal(context.activeStreet,street.name);assert.equal(context.nearestLandmark,lm.name);
assert.ok(context.bearingToSettlementDeg>89.99&&context.bearingToSettlementDeg<90.01);
// A stale distant active layout must not be projected into the newly selected chart.
const rejected=resolveLocationContext(city.latDeg,city.lonDeg,pg,[street],[lm],0);
assert.notEqual(rejected.settlement?.id,pg.id);assert.notEqual(rejected.activeStreet,street.name);
assert.notEqual(rejected.nearestLandmark,lm.name);
assert.throws(()=>getSettlementsInRadius(city.latDeg,city.lonDeg,100,-1),RangeError);
console.log('ATLAS_NATIVE_PASS');

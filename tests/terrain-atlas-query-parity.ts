/**
 * File: tests/terrain-atlas-query-parity.ts — terrain/atlas optimization equivalence.
 * Purpose: prevent optimization from changing physical heights or map coordinates.
 * Responsibilities: cold/hydrated actual DEM and river, viewport wrap, marker invalidation.
 * Non-responsibilities: browser timing, survey, visual acceptance.
 * Depends on geospatialPipeline.ts, narcoElevationGrid.ts, narcoHydrology.ts,
 * worldRegistryTypes.ts, mercatorMath.ts, mercatorViewport.ts, atlasDrawPolicy.ts,
 * packaged Belize fixtures and node fs/assert. Consumer: validateGeometry.mjs.
 * Units: degrees, metres, pixels; deterministic process-local hydration; no writes/network.
 * Failure: assertion fails release gate. Knowledge: recording-audit-register.md.
 * Status: candidate; real frame time remains unverified.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import {latLonToWorldPixel} from '../src/geospatial/mercatorMath.ts';
import {prepareMercatorViewport} from '../src/geospatial/mercatorViewport.ts';
import {atlasMarkerChanged} from '../src/ui/atlasDrawPolicy.ts';
const pipe=new GeospatialPipeline(),base='public/narco-world/regions/belize/';
const points:Array<[number,number]>=[[17.4954,-88.187],[16.97,-88.95],[17.16,-89.07],[17.25,-88.77],[0,179.99],[0,-179.99],[89,20],[-89,50],[0,0]];
// Compare physical and presentation paths before and after actual source hydration.
function checkHeights(){
  for(const [lat,lon] of points)assert.equal(pipe.sampleElevation(lat,lon),pipe.sampleTerrain(lat,lon,true).elevationMeters);
}
checkHeights();
const b=fs.readFileSync(base+'elevation_belize.bin');
const grid=parseNarcoElevationBinary('belize',b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
assert.ok(grid);narcoElevationGrid.setNationalGrid(grid);
const chunk=(JSON.parse(fs.readFileSync(base+'chunk_packs/pack_r7_c1.json','utf8')) as Record<string,NarcoChunkData>).bz_r72_c14;
const river=chunk.waterways.find(w=>w.id==='rw_206851171')!;
assert.ok(river);narcoHydrology.ingestChunk({...chunk,roads:[],waterways:[river],buildings:[]});
const [a,c]=river.coords;points.push([(a[0]+c[0])/2,(a[1]+c[1])/2]);checkHeights();
assert.ok(pipe.sampleTerrain(...points[points.length-1],true).waterSurfaceElevM!==undefined);
// Independent previous projection formula: no change to display positions across wrap or poles.
for(const [clat,clon] of points)for(const zoom of [2,11.2,18.2]){
  const w=1920,h=1080,dpr=1.5,center=latLonToWorldPixel(clat,clon,zoom),span=256*Math.pow(2,zoom);
  const project=prepareMercatorViewport(clat,clon,zoom,w,h,dpr);
  for(const [lat,lon] of points){
    const p=latLonToWorldPixel(lat,lon,zoom);let dx=p.x-center.x;
    if(dx>span*.5)dx-=span;if(dx< -span*.5)dx+=span;
    assert.deepEqual(project(lat,lon),[w*.5+dx*dpr,h*.5+(p.y-center.y)*dpr]);
  }
}
const marker={latDeg:17.4954,lonDeg:-88.187,altMeters:1};
assert.equal(atlasMarkerChanged(marker,0,{...marker},0),false);
assert.equal(atlasMarkerChanged(marker,0,{...marker,altMeters:100},0),false);
assert.equal(atlasMarkerChanged(marker,0,{...marker,latDeg:17.49540001},0),true);
assert.equal(atlasMarkerChanged(marker,0,{...marker,lonDeg:-88.18700001},0),true);
assert.equal(atlasMarkerChanged(marker,0,marker,1),true);
console.log('Terrain height parity (cold/hydrated incl. actual Macal), exact viewport projection, stationary-marker invalidation PASS; browser timing OPEN.');

/**
 * File: tests/terrain-physical-projection.ts — shared physical/presentation parity.
 * Purpose: prove exact height/stage equality on hydrated and fallback source data.
 * Engineering CPU regression; owns only test fixtures; no rendering, survey,
 * persistent mutation or performance threshold. WGS84 degrees and legacy ASL metres.
 * Depends on src/geospatial/terrainSampleCore.ts, geospatialPipeline.ts,
 * src/world/narcoElevationGrid.ts, narcoHydrology.ts, worldRegistryTypes.ts,
 * node:assert/strict and node:fs. Consumer scripts/validateGeometry.mjs.
 * Deterministic archive input and synthetic global probes; no external IO.
 * Contract: identical height and support before/after hydration, including wet,
 * dry, coast, inland and polar/seam queries; invalid coordinates fail explicitly.
 * Tests actual persisted grids and detailed waterway records, not approximations.
 * KB r190-entry-performance-audit.md; CHANGELOG v0.1.145-alpha; CPU validated separately.
 * R234 adds masked canal presentation controls, with unchanged physical/ordinary projections.
 * See r234-audit.md and tests/canal-terrain-cutout.ts.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {sampleTerrainCore,sampleTerrainPhysicalCore} from '../src/geospatial/terrainSampleCore.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const pipe=new GeospatialPipeline();
let count=0,wet=0,dry=0,dem=0,fallback=0;
/** Exercise the public facade and both projections against the same source state. */
function probe(lat:number,lon:number){
 const full=sampleTerrainCore(lat,lon,true),physical=sampleTerrainPhysicalCore(lat,lon);
 assert.equal(physical.elevationMeters,full.elevationMeters);
 assert.deepEqual(physical.groundSupport,full.groundSupport);
 assert.equal(pipe.sampleElevation(lat,lon),full.elevationMeters);
 const expected={elevationMeters:full.elevationMeters,isLand:full.groundSupport.kind==='terrain',
  ...(full.groundSupport.waterSurfaceElevM===null?{}:{waterSurfaceElevM:full.groundSupport.waterSurfaceElevM})};
 assert.deepEqual(pipe.samplePhysicalTerrain(lat,lon),expected);
 if(expected.isLand)dry++;else wet++;
 if(narcoElevationGrid.sampleElevation(lat,lon)!==null)dem++;else fallback++;
 count++;
}
// Cold fallback including the exact geographic endpoints and both seam sides.
for(const lat of [-90,-80,-40,0,17.5,40,80,90])for(const lon of [-180,-179.999,-88.2,0,90,179.999,180])probe(lat,lon);
const base='public/narco-world/regions/belize/';
// Hydrate actual reviewed runtime inputs from the committed world archive.
for(const id of ['belize','belize_city'] as const){
 const b=fs.readFileSync(base+'elevation_'+id+'.bin');
 const grid=parseNarcoElevationBinary(id,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));assert.ok(grid);
 if(id==='belize')narcoElevationGrid.setNationalGrid(grid);else narcoElevationGrid.setCityInsetGrid(grid);
}
narcoHydrology.ingestOverview(JSON.parse(fs.readFileSync(base+'overview_vectors.json','utf8')));
for(const pack of ['pack_r8_c5.json','pack_r9_c5.json']){
 const records=JSON.parse(fs.readFileSync(base+'chunk_packs/'+pack,'utf8')) as Record<string,NarcoChunkData>;
 for(const record of Object.values(records))narcoHydrology.ingestChunk(record);
}
// Dense city grid crosses the coast, canal, observed dry corrections and river;
// national probes cover inland relief and DEM blend/fallback transitions.
for(let i=0;i<=40;i++)for(let j=0;j<=40;j++)probe(17.47+i*.0015,-88.245+j*.002);
for(let i=0;i<=24;i++)for(let j=0;j<=12;j++)probe(15.75+i*.115,-89.4+j*.13);
for(const [lat,lon] of [[NaN,0],[91,0],[0,181],[0,Infinity]]){
 assert.throws(()=>sampleTerrainCore(lat,lon,true),RangeError);
 assert.throws(()=>sampleTerrainPhysicalCore(lat,lon),RangeError);
}
// Isolated synthetic inland source: physical projection retains its excavation.
for(const [kind,lat] of [['canal',40],['river',41],['drain',42]] as const){
 const lon=-100;
 const before=sampleTerrainCore(lat,lon,true);
 assert.equal(before.groundSupport.kind,'terrain');
 narcoHydrology.ingestChunk({waterways:[{id:'r234-fixture-'+kind,name:'R234 '+kind,kind,width:8,
  widthEvidence:{source:'osm_width',value:'8'},coords:[[lat,lon-.001],[lat,lon+.001]]}]});
 const ordinary=sampleTerrainCore(lat,lon,true),physical=sampleTerrainPhysicalCore(lat,lon);
 assert.equal(narcoHydrology.querySurfaceWaterway(lat,lon)?.kind,kind);
 assert.ok(ordinary.elevationMeters<before.elevationMeters);
 assert.equal(physical.elevationMeters,ordinary.elevationMeters);
 assert.deepEqual(physical.groundSupport,ordinary.groundSupport);
 const masked=sampleTerrainCore(lat,lon,true,true);
 assert.deepEqual(masked,kind==='canal'?before:ordinary);
 assert.equal(pipe.sampleTerrain(lat,lon,true,true).elevationMeters,masked.elevationMeters);
 assert.equal(pipe.sampleElevation(lat,lon),ordinary.elevationMeters);
}
assert.ok(wet>0&&dry>0&&dem>0&&fallback>0);
console.log(JSON.stringify({suite:'R190 exact physical terrain projection',count,wet,dry,dem,fallback,status:'PASS'}));

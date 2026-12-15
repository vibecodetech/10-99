/**
 * File: tests/coastal-building-ground.ts — production source shoreline/floor audit.
 * Purpose: prevent the old coastal chord from reappearing across hotel footprint;
 * exercise actual source data, real DEM and grade/overlap diagnostics.
 * Engineering regression, owns only transient geometry and logs.
 * Depends on node:fs, node:assert/strict, three, narcoHydrology.ts, coastlineSourcePolicy.ts,
 * narcoElevationGrid.ts, geospatialPipeline.ts, chunkBuildingBuilder.ts, worldRegistryTypes.ts.
 * Consumer scripts/validateGeometry.mjs. Units WGS84 degrees, metres ASL.
 * Deterministic, no external network or source writes. Failure of corrected coast
 * or source identity is a regression; remaining terrain/part conflicts reported
 * separately, not treated as completed reconstruction.
 * Owner issue #1 MS1128-01/05/06; knowledge world-reconstruction.md; CHANGELOG.md.
 * R213 candidate verifies every new cold reference and its overview provenance.
 * r213-coast-audit.md. Status CI pending; not an independent survey.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {NarcoHydrologyIndex,narcoHydrology} from '../src/world/narcoHydrology.ts';
import {COLD_DETAIL_COASTS,resolveCoastOwnership} from '../src/world/coastlineSourcePolicy.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {NarcoChunkData,NarcoOverviewData} from '../src/world/worldRegistryTypes.ts';

const base='public/narco-world/regions/belize/';
const pack=JSON.parse(fs.readFileSync(base+'chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const source=pack.bz_r90_c58,hotel=source.buildings.find(b=>b.id==='b_295732805');
const coast=source.waterways.find(w=>w.id==='c_1114744560');
assert.ok(hotel&&coast);
assert.deepEqual(COLD_DETAIL_COASTS[0].coords,coast.coords,'cold source snapshot drift');
// Every cold reference must be the exact archived detailed feature. Verify the
// matching overview is a strict ordered subsequence, not an unrelated coastline.
const allCoasts=Object.values(pack).flatMap(c=>c.waterways.filter(w=>w.kind==='coastline'));
for(const ref of COLD_DETAIL_COASTS){
 const archived=allCoasts.find(w=>w.id===ref.sourceId);
 assert.ok(archived,ref.sourceId);
 assert.deepEqual(ref.coords,archived.coords,ref.sourceId+' cold snapshot drift');
}
const overview=JSON.parse(fs.readFileSync(base+'overview_vectors.json','utf8')) as NarcoOverviewData;
const covered=overview.coastlines.find(w=>resolveCoastOwnership('ov_c_fixture',w)?.key===coast.id);
assert.ok(covered,'matching overview coverage changed');
for(const ref of COLD_DETAIL_COASTS){
 const matches=overview.coastlines.filter(w=>resolveCoastOwnership('ov_c_fixture',w)?.key===ref.sourceId);
 assert.equal(matches.length,1,ref.sourceId+' overview identity');
 let j=0;
 for(const coord of ref.coords){
  if(j<matches[0].length&&coord[0]===matches[0][j][0]&&coord[1]===matches[0][j][1])j++;
 }
 assert.equal(j,matches[0].length,ref.sourceId+' ordered source coverage');
}
assert.equal(resolveCoastOwnership('unrelated',coast.coords),undefined);
assert.equal(resolveCoastOwnership(coast.id,[...coast.coords].reverse()),undefined);
// A different path sharing both endpoints is not proven coverage.
assert.equal(resolveCoastOwnership('ov_c_conflict',[coast.coords[0],[0,0],coast.coords.at(-1)!]),undefined);
// Independent old-chord negative control: correct signed line distance in local
// east/north coordinates; all hotel vertices are west of the detailed line.
const legacy=[[17.50422,-88.18788],[17.50820,-88.18845],[17.51297,-88.18930]];
function signedOld(la:number,lo:number){
 let best=Infinity,result=0;
 for(let i=1;i<legacy.length;i++){
  const a=legacy[i-1],b=legacy[i],ax=(a[1]-lo)*106180,ay=(a[0]-la)*110670;
  const dx=(b[1]-a[1])*106180,dy=(b[0]-a[0])*110670;
  const t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy)));
  const d=Math.hypot(ax+t*dx,ay+t*dy);
  if(d<best){best=d;result=Math.sign(dy*ax-dx*ay)*d;}
 }
 return result;
}
const vertices=hotel.footprint.slice(0,-1);
assert.equal(vertices.filter(([a,b])=>signedOld(a,b)<0).length,11);
const index=new NarcoHydrologyIndex();
function verify(label:string){
 const signed=vertices.map(([a,b])=>index.queryCoastline(a,b)?.signedLandDistM);
 assert.ok(signed.every(d=>typeof d==='number'&&d>0),label+' hotel coast '+JSON.stringify(signed));
 // R213 archived source probes: a legacy approximation previously classified
 // these inland points as sea even after full detailed hydration.
 for(const [lat,lon] of [[17.496,-88.18134],[17.496,-88.181305],[17.496035,-88.181375]]){
  assert.ok((index.queryCoastline(lat,lon)?.signedLandDistM??0)>0,label+' Marine Parade dry-source control');
 }
 assert.ok((index.queryCoastline(17.5052,-88.1873)?.signedLandDistM??0)<0,label+' real seaward negative control');
 console.log('COAST_BUILDING',JSON.stringify({label,vertices:signed.length,minLandM:Math.min(...signed as number[])}));
}
verify('cold');
index.ingestOverview(overview);verify('overview');
index.ingestChunk(source);verify('detailed');
// Hydrate actual DEM and the real world singleton, not the historical flat fixture.
for(const id of ['belize','belize_city'] as const){
 const bytes=fs.readFileSync(base+'elevation_'+id+'.bin');
 const grid=parseNarcoElevationBinary(id,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
 assert.ok(grid);
 if(id==='belize')narcoElevationGrid.setNationalGrid(grid);else narcoElevationGrid.setCityInsetGrid(grid);
}
narcoHydrology.ingestOverview(overview);
for(const chunk of Object.values(pack).filter(c=>Math.abs(c.row-source.row)<=1&&Math.abs(c.col-source.col)<=1))
 narcoHydrology.ingestChunk(chunk);
const pipe=new GeospatialPipeline();
const terrain=vertices.map(([a,b])=>pipe.sampleElevation(a,b));
assert.ok(terrain.every(Number.isFinite));
const la=(source.bounds.minLat+source.bounds.maxLat)/2,lo=(source.bounds.minLon+source.bounds.maxLon)/2,my=111132,mx=111320*Math.cos(la*Math.PI/180);
const geometry=buildChunkBuildingsGeometry({...source,buildings:[hotel]},la,lo,my,mx,pipe);
const rec=geometry.inspectRecords.find(r=>r.id===hotel.id);assert.ok(rec);
assert.ok(geometry.interiorStrips.length>0,'existing hotel shell unexpectedly lost');
// Actual emitted support triangles: quantify remaining terrain penetration using
// the same bounded interior barycentric probes, without claiming visual closure.
let maxPenetration=0,wet=0,probes=0;
for(const strip of geometry.interiorStrips)for(const tri of strip.triangles??[]){
 for(let i=0;i<=8;i++)for(let j=0;j<=8-i;j++){
  const u=i/8,v=j/8,w=1-u-v;
  const lat=tri[0][0]*w+tri[1][0]*u+tri[2][0]*v,lon=tri[0][1]*w+tri[1][1]*u+tri[2][1]*v;
  const alt=tri[0][2]*w+tri[1][2]*u+tri[2][2]*v;
  const ground=pipe.sampleElevation(lat,lon);
  assert.ok(Number.isFinite(ground));if(ground<0)wet++;
  maxPenetration=Math.max(maxPenetration,ground-alt);probes++;
 }
}
assert.ok(probes>0);
const overlapping=source.buildings.filter(b=>['b_553113444','b_553113445'].includes(b.id)).map(b=>({id:b.id,heightM:b.height,kind:b.kind}));
assert.equal(overlapping.length,2);
console.log('COAST_BUILDING_DEM',JSON.stringify({vertexMinM:Math.min(...terrain),vertexMaxM:Math.max(...terrain),wetVertexCount:terrain.filter(x=>x<0).length,probes,wetFloorProbes:wet,maxTerrainAboveFloorM:maxPenetration,provenance:rec.provenance,overlappingSourceRecords:overlapping,remainingAcceptance:'OPEN'}));
for(const g of Object.values(geometry))if(g instanceof T.BufferGeometry)g.dispose();

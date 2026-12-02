/**
 * File: tests/archived-subsurface-migration.ts — frozen national enclosure audit.
 * Engineering regression, no mutations; reads actual shipped packs and overview.
 * Depends on archivedSubsurfaceEvidenceData, subsurfaceWaterwayPolicy,
 * reconstructionCorrections, surfaceWaterwayOverview and chunkPhysicalOccupancy.
 * Consumer validateGeometry.mjs. WGS84 degrees and metres; deterministic.
 * Verifies all exact admissions, rejection of stale evidence, ambiguous signatures
 * and surface occupancy; not surveyed dimensions or rendered acceptance.
 * Knowledge consolidated-repair-working.md; uncommitted.
 */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {ARCHIVED_SUBSURFACE_ROWS,ARCHIVED_BURIED_OVERVIEW_KEYS} from '../src/world/archivedSubsurfaceEvidenceData.ts';
import {isArchivedBuriedOverview,isSubsurfaceWaterway} from '../src/world/subsurfaceWaterwayPolicy.ts';
import {reconstructWaterway} from '../src/world/reconstructionCorrections.ts';
import {isChunkPointOccupied} from '../src/planet/chunkPhysicalOccupancy.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoChunkData,NarcoWaterway,NarcoOverviewData} from '../src/world/worldRegistryTypes.ts';
const root='public/narco-world/regions/belize/';
const records=new Map<string,NarcoWaterway>();
for(const file of readdirSync(root+'chunk_packs')){
 if(!file.endsWith('.json'))continue;
 const pack=JSON.parse(readFileSync(root+'chunk_packs/'+file,'utf8')) as Record<string,NarcoChunkData>;
 for(const chunk of Object.values(pack))for(const w of chunk.waterways){
  if(records.has(w.id))assert.deepEqual(w,records.get(w.id));records.set(w.id,w);
 }
}
const buried=new Set<string>(),exposed=new Set<string>();
// Independent historical simplification reproduces the exact overview identity.
function signature(w:NarcoWaterway){
 const coords=w.coords.filter((p,i)=>i===0);for(let i=1;i<w.coords.length-1;i++){
  const p=w.coords[i],q=coords.at(-1)!;if(Math.hypot(p[0]-q[0],p[1]-q[1])>=.0022)coords.push(p);
 }coords.push(w.coords.at(-1)!);return JSON.stringify({name:w.name,kind:w.kind,coords});
}
let matched=0;
for(const w of records.values()){
 const result=reconstructWaterway(w),known=Object.hasOwn(ARCHIVED_SUBSURFACE_ROWS,w.id);
 if(known){
  assert.equal(w.enclosure,undefined);assert.ok(isSubsurfaceWaterway(result));assert.equal(result.coords,w.coords);assert.equal(result.width,w.width);
  assert.deepEqual([w.name,w.kind,w.width,w.coords],ARCHIVED_SUBSURFACE_ROWS[w.id]);
  for(const altered of [{...w,name:w.name+' changed'},{...w,width:w.width+1},{...w,coords:w.coords.slice(1)},{...w,kind:'coastline'},{...w,enclosure:{kind:'open',source:'osm_covered',value:'no'} as const}])assert.equal(reconstructWaterway(altered),altered);
  matched++;
 }else assert.ok(!isSubsurfaceWaterway(result)||isSubsurfaceWaterway(w));
 if(['river','canal'].includes(w.kind)&&w.coords.length>=2)(known||isSubsurfaceWaterway(w)?buried:exposed).add(signature(w));
}
assert.equal(matched,923);assert.equal(Object.keys(ARCHIVED_SUBSURFACE_ROWS).length,matched);
const overview=JSON.parse(readFileSync(root+'overview_vectors.json','utf8')) as NarcoOverviewData;
let suppressed=0;
for(const w of overview.waterways){const k=JSON.stringify({name:w.name,kind:w.kind,coords:w.coords}),expected=buried.has(k)&&!exposed.has(k);assert.equal(isArchivedBuriedOverview(w),expected);if(expected)suppressed++;}
assert.equal(suppressed,48);assert.equal(ARCHIVED_BURIED_OVERVIEW_KEYS.size,48);
// A buried channel no longer excludes surface foliage by its legacy width.
const w=records.get('rw_1297790666')!,[lat,lon]=w.coords[0],{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const entry={data:{bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},roads:[],waterways:[w]},anchorLat:lat,anchorLon:lon,metersPerLat:my,metersPerLon:mx,buildingClear:()=>true};
assert.equal(isChunkPointOccupied(entry,lat,lon,my,mx),false);
assert.equal(isChunkPointOccupied({...entry,data:{...entry.data,waterways:[{...w,enclosure:{kind:'open',source:'osm_covered',value:'no'}}]}},lat,lon,my,mx),true);
console.log(`${matched} exact buried source migrations, ${suppressed} buried-only overview records, stale evidence and exposed occupancy controls PASS`);

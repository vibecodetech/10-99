/**
 * File: tests/waterway-precedence.ts — hydrated detailed canal precedence.
 * Loads actual L2 source records, verifies no phantom overview shortcut;
 * no survey width or terrain/vehicle traversal acceptance. Local degrees/metres.
 * Depends on narcoHydrology.ts, waterwayIdentity.ts and persisted Belize assets.
 * Consumer: scripts/validateGeometry.mjs. Deterministic, no network.
 * Failure: assertions fail CI. Knowledge: artifacts/dump-truck.md.
 * Status: execution pending.
 */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {NarcoHydrologyIndex} from '../src/world/narcoHydrology.ts';
import {namedWaterwayIdentity} from '../src/world/waterwayIdentity.ts';
import type {NarcoChunkData,NarcoOverviewData} from '../src/world/worldRegistryTypes.ts';
const base='public/narco-world/regions/belize/';
const overview=JSON.parse(fs.readFileSync(base+'overview_vectors.json','utf8')) as NarcoOverviewData;
const chunk=(JSON.parse(fs.readFileSync(base+'chunk_packs/pack_r8_c5.json','utf8')) as Record<string,NarcoChunkData>).bz_r89_c58;
const detail=chunk.waterways.find(w=>w.id==='rw_1092724525')!;
const simple=overview.waterways.find(w=>namedWaterwayIdentity(w)===namedWaterwayIdentity(detail))!;
assert.ok(detail&&simple&&simple.coords.length<detail.coords.length);
const ov={...overview,coastlines:[],waterways:[simple]},ch={...chunk,waterways:[detail]};
const a=new NarcoHydrologyIndex(),b=new NarcoHydrologyIndex(),c=new NarcoHydrologyIndex();
a.ingestOverview(ov);const rev=a.getRevision();a.ingestChunk(ch);assert.ok(a.getRevision()>rev);
b.ingestChunk(ch);b.ingestOverview(ov);c.ingestChunk(ch);
// Compare both ingest orders to the detailed-only reference along the old chord.
for(let i=0;i<=40;i++){
  const s=simple.coords[0],e=simple.coords.at(-1)!,t=i/40,lat=s[0]+(e[0]-s[0])*t,lon=s[1]+(e[1]-s[1])*t;
  assert.deepEqual(a.queryWaterway(lat,lon),c.queryWaterway(lat,lon));
  assert.deepEqual(b.queryWaterway(lat,lon),c.queryWaterway(lat,lon));
}
assert.equal(namedWaterwayIdentity({...detail,name:''}),undefined);
assert.notEqual(namedWaterwayIdentity({...detail,name:'Different channel'}),namedWaterwayIdentity(detail));
console.log('Northside Canal exact overview/detail match; detailed precedence in both hydration orders');

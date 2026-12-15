/**
 * tests/canal-constraints.ts — offline L2 evidence and precedence regression.
 * scripts/validateGeometry.mjs runs this assertion-only module. No exports.
 * Reads node:fs, node:child_process, node:assert/strict and ../src/world/
 * {canalConstraints.json,reconstructionCorrections.ts,worldRegistryTypes.ts}.
 * Rebuilds via scripts/narco/generateCanalConstraints.ts --check in memory.
 * WGS84, metres. No writes. Fails on drift, stale identity, missing witnesses
 * or accidental source edits. No parcel truth. R232 implemented. See
 * r232-audit.md, CHANGELOG.md and tests/canal-footbridge.ts.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import rows from '../src/world/canalConstraints.json';
import {reconstructWaterway,reconstructOverviewWaterway} from '../src/world/reconstructionCorrections.ts';
import type {NarcoWaterway,NarcoOverviewData} from '../src/world/worldRegistryTypes.ts';

// Check all archived regions, then independently match actual overview records.
execFileSync(process.execPath,['--import','tsx','scripts/narco/generateCanalConstraints.ts','--check']);
const overview:NarcoOverviewData=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/overview_vectors.json','utf8'));
const seen=new Set<string>();
for(const [i,w] of overview.waterways.entries()){
 const row=rows.find(r=>r.name===w.name&&w.kind==='canal'&&JSON.stringify(w.coords)===JSON.stringify(r.overview));
 if(!row)continue;
 const profile=reconstructOverviewWaterway(w,i);
 assert.deepEqual(profile.coords,row.coords);
 assert.equal(profile.width,row.width);
 seen.add(row.id);
}
for(const id of ['rw_1092724525','rw_1230965739','rw_30777529'])assert.ok(seen.has(id),id);
for(const row of rows){
 // Check distinct bridge witnesses and verify exact, immutable reapplication.
 assert.ok(new Set(row.spans.map(s=>s.id)).size>=2&&row.spans.some(s=>s.vehicle));
 const w:NarcoWaterway={id:row.id,kind:'canal',name:row.name,width:14,coords:row.coords.map(([a,b])=>[a,b])};
 const resolved=reconstructWaterway(w);
 assert.equal(w.width,14);
 assert.equal(resolved.width,row.width);
 assert.equal(reconstructWaterway(resolved),resolved);
 // Newer mapping or enclosure evidence must supersede archive estimates.
 const controls:NarcoWaterway[]=[{...w,width:8},{...w,kind:'river'},{...w,name:w.name+'x'},
  {...w,coords:w.coords.slice(1)},{...w,widthEvidence:{source:'osm_width',value:'14'}},
  {...w,enclosure:{kind:'covered',source:'osm_tunnel',value:'culvert'}}];
 for(const control of controls)assert.equal(reconstructWaterway(control),control);
}
console.log('Verified constrained ways',rows.length,'Belize overview matches',seen.size);

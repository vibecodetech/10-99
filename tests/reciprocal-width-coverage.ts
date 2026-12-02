/**
 * File: tests/reciprocal-width-coverage.ts — mutual finite source evidence.
 * Engineering regression; owns only temporary four-way local-metre fixtures.
 * Depends on pairedCarriagewayDimensions.ts, roadDimensionPolicy.ts,
 * localWgs84Metric.ts, worldRegistryTypes.ts (type), node:assert/strict.
 * Consumer tests/road-width-defaults.ts / scripts/validateGeometry.mjs.
 * Contract: directional-only overlap cannot contribute coverage toward broad
 * width restoration merely because both IDs survive via different peers.
 * No source mutation, terrain, mesh, collision, lane count or surveyed width.
 * WGS84 degrees, local metres; deterministic, no IO.
 * Knowledge core-dependencies.md/recording-audit-register.md; CHANGELOG.
 * Status: uncommitted M1 candidate, full CI pending.
 */
import assert from 'node:assert/strict';
import {inferCarriagewayDimensionContext} from '../src/planet/pairedCarriagewayDimensions.ts';
import {resolveRoadDimensions} from '../src/planet/roadDimensionPolicy.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const lat=17.51,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const coord=([x,z]:readonly[number,number]):[number,number]=>[lat-z/my,lon+x/mx];
const road=(id:string,points:readonly (readonly[number,number])[]):NarcoRoad=>({id,name:'Reciprocal coverage fixture',ref:'X2',highway:'primary',width:7,bridge:false,surface:'asphalt',coords:points.map(coord)});
const a=road('a',[[0,0],[100,0]]),b=road('b',[[35,7.8],[0,7.8]]);
const c=road('c',[[92.1136824567304,5.197595437529722],[40.65501121678073,17.82581550610272]]);
const d=road('d',[[38.79601104174876,10.250584925504457],[90.25468228169844,-2.3776351430685416]]);
const before=JSON.stringify([a,b,c,d]);
// A has 35m of mutual coverage with B. Its directed chart accepts ~51.46m
// against C, but C's chart exceeds the existing separation limit against A.
// C and D have their own genuine reciprocal coverage. The old fixed point
// counted A->C just because C was admitted via D, leaving A with only 35%
// genuinely mutual coverage, below the unchanged 60% admission threshold.
for(const roads of [[a,b,c,d],[d,c,b,a]]){
 const ctx=inferCarriagewayDimensionContext(roads,lat,lon,my,mx);
 assert.deepEqual([...ctx.legacyPairedWidths].sort(),['c','d'],'unilateral overlap must not certify a broad width through unrelated mutual peers');
 assert.deepEqual([...ctx.legacyPairedPeers.get('c')!],['d']);assert.deepEqual([...ctx.legacyPairedPeers.get('d')!],['c']);
 assert.equal(resolveRoadDimensions(a,false,ctx.legacyPairedWidths.has(a.id)).widthM,8.4);
 assert.equal(resolveRoadDimensions(c,false,ctx.legacyPairedWidths.has(c.id)).widthM,7);
 assert.equal(ctx.singlePassages.size,0);
}
assert.equal(JSON.stringify([a,b,c,d]),before);
console.log('Reciprocal width coverage: 35% mutual A/B rejected; genuine C/D retained; input/reversal controls PASS');

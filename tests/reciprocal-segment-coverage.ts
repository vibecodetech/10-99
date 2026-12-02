/**
 * File: tests/reciprocal-segment-coverage.ts — segment-specific width admission.
 * Engineering regression, no IO or source mutation. Owns synthetic source ways.
 * Depends on node:assert/strict, pairedCarriagewayDimensions.ts,
 * roadDimensionPolicy.ts, localWgs84Metric.ts and worldRegistryTypes.ts.
 * Consumer tests/road-width-defaults.ts via scripts/validateGeometry.mjs.
 * WGS84 degrees at input, SI metres in local chart; deterministic.
 * Invariant: a reciprocal short chord cannot certify a separate unilateral
 * chord of the same peer. Real mutually witnessed C/D survive pruning.
 * No survey, terrain, rendering, collision or complete native acceptance.
 * Knowledge consolidated-repair-working.md/core-dependencies.md; CHANGELOG.
 * Status: uncommitted M1 candidate; isolated regression, full CI pending.
 */
import assert from 'node:assert/strict';
import {inferCarriagewayDimensionContext} from '../src/planet/pairedCarriagewayDimensions.ts';
import {resolveRoadDimensions} from '../src/planet/roadDimensionPolicy.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const lat=17.51,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const coord=([x,z]:readonly[number,number]):[number,number]=>[lat-z/my,lon+x/mx];
const road=(id:string,points:readonly (readonly[number,number])[]):NarcoRoad=>({id,name:'Segment reciprocity fixture',ref:'X2',highway:'primary',width:7,bridge:false,surface:'asphalt',coords:points.map(coord)});
const a=road('a',[[0,0],[100,0]]),b=road('b',[[35,7.8],[0,7.8]]);
const c=road('c',[[100,5.197595437529722],[92.1136824567304,5.197595437529722],[40.65501121678073,17.82581550610272]]);
const d=road('d',[[38.79601104174876,10.250584925504457],[90.25468228169844,-2.3776351430685416]]);
const before=JSON.stringify([a,b,c,d]);
// A/B share 35m. The short C chord mutually witnesses ~7.89m of A,
// but the longer C chord passes only A's directed chart. C/D independently
// qualify. Road-ID reciprocity wrongly certifies the longer C chord.
for(const roads of [[a,b,c,d],[d,c,b,a]]){
 const ctx=inferCarriagewayDimensionContext(roads,lat,lon,my,mx);
 assert.deepEqual([...ctx.legacyPairedWidths].sort(),['c','d'],'a reciprocal short chord must not certify a different unilateral chord');
 assert.deepEqual([...ctx.legacyPairedPeers.get('c')!],['d']);
 assert.deepEqual([...ctx.legacyPairedPeers.get('d')!],['c']);
 assert.equal(resolveRoadDimensions(a,false,ctx.legacyPairedWidths.has(a.id)).widthM,8.4);
 assert.equal(resolveRoadDimensions(c,false,ctx.legacyPairedWidths.has(c.id)).widthM,7);
 assert.equal(ctx.singlePassages.size,0);
}
// A consistent source orientation reversal must retain the same admission.
const reversed=[a,b,c,d].map(r=>({...r,oneway:'-1',coords:[...r.coords].reverse()}));
assert.deepEqual([...inferCarriagewayDimensionContext(reversed,lat,lon,my,mx).legacyPairedWidths].sort(),['c','d']);
assert.equal(JSON.stringify([a,b,c,d]),before);
console.log('Segment-specific reciprocity: unrelated long chord rejected, C/D retained, input/reversal controls PASS');

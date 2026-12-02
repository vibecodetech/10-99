/**
 * File: tests/covered-waterway-overview.mjs — surface overview migration regression.
 * Node offline test; depends on surfaceWaterwayOverview.mjs. WGS84 degrees;
 * deterministic, no external IO. Consumer validateGeometry.mjs.
 * Exact signature exclusion only; shared exposed ownership preserved.
 * Knowledge consolidated-repair-working.md; uncommitted.
 */
import assert from 'node:assert/strict';
import {surfaceWaterwayOverview,waterwayOverviewRecord,isBuriedSourceWaterway} from '../scripts/narco/surfaceWaterwayOverview.mjs';
const buried={id:'b',name:'',kind:'canal',coords:[[1,2],[1.0001,2],[1.01,2]],enclosure:{kind:'covered',source:'osm_tunnel',value:'culvert'}};
const open={...buried,id:'o',enclosure:{kind:'open',source:'osm_covered',value:'no'}};
const other={...open,id:'x',coords:[[1,3],[1.01,3]]};
const overview={waterways:[waterwayOverviewRecord(buried),waterwayOverviewRecord(other)]};
const chunks=ws=>new Map([['a',{waterways:ws}],['b',{waterways:ws}]]);
assert.ok(isBuriedSourceWaterway(buried));assert.ok(!isBuriedSourceWaterway(open));
assert.deepEqual(surfaceWaterwayOverview(overview,chunks([buried,other])).waterways,[overview.waterways[1]]);
assert.deepEqual(surfaceWaterwayOverview(overview,chunks([buried,open,other])),overview);
assert.equal(overview.waterways.length,2);
console.log('Covered overview exact migration, exposed ownership and immutable input PASS');

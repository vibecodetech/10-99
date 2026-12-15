/**
 * File: tests/canal-terrain-cutout.ts — R234 native numeric seam regression.
 * CPU fixture; depends on src/world/channelTerrainProfile.ts and node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. No exports, IO, GPU or world mutation.
 * Metres; deterministic cross-section interpolation. Failure throws on any
 * changed unmasked/physical role or masked-vertex influence. Not a GPU test.
 * KB artifacts/r234-audit.md; CHANGELOG.md. Scoped candidate.
 */
import assert from 'node:assert/strict';
import {carveChannelTerrain,channelForTerrainPatch} from '../src/world/channelTerrainProfile.ts';
let checks=0,oldWorst=0;
// Use the actual shared carve and admission helpers. The mask boundary is
// between two mesh vertices; clipping fragments cannot undo interpolation.
for(const spacing of [620/64,620/128])for(const halfWidth of [1,2,3.5,7])for(const raw of [1.5,2.2,8]){
 const channel={kind:'canal' as const};
 const inside=halfWidth-Math.min(halfWidth*.5,spacing*.25),outside=inside+spacing;
 const edge=halfWidth+.1;
 assert.ok(inside<edge&&edge<outside);
 const old=carveChannelTerrain(raw,inside,halfWidth,-2,true).elev;
 const dry=carveChannelTerrain(raw,outside,halfWidth,-2,true).elev;
 const selected=channelForTerrainPatch(channel,true);
 const next=selected?old:raw;
 // At an unmasked point beside the wall, the old interpolation still
 // descends into the discarded vertex. The new land sheet is continuous.
 const t=(edge-inside)/(outside-inside),previous=old+(dry-old)*t,repaired=next+(dry-next)*t;
 assert.ok(previous<raw);assert.equal(repaired,raw);oldWorst=Math.max(oldWorst,raw-previous);checks+=2;
 // Physical and unmasked source queries retain their original channel.
 assert.equal(channelForTerrainPatch(channel,false),channel);checks++;
}
// A constructed canal mask must not suppress a river or a drain, even if
// their footprints overlap, nor manufacture a channel from an empty query.
for(const kind of ['river','drain'] as const){const channel={kind};assert.equal(channelForTerrainPatch(channel,true),channel);checks++;}
assert.equal(channelForTerrainPatch(null,true),null);checks++;
console.log(JSON.stringify({status:'PASS',checks,syntheticWorstOldEdgeDropM:oldWorst}));

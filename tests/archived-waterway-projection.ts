/**
 * tests/archived-waterway-projection.ts — real source footprint/render parity.
 * Reads the archived Belize chunk pack, channelTopology.ts, chunkChannelGeometry.ts,
 * canalMaskSections.ts, localTerrainFrame.ts, localWgs84Metric.ts, constants.ts.
 * Consumer scripts/validateGeometry.mjs. Real source coordinates with provisional
 * constant elevation fixture; not a survey or full production route. Local metres,
 * WGS84 degrees. No writes, network or persistent state; fails on corner mismatch.
 * R248 candidate; artifacts/r248-breakline-audit.md.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveChannelTopology} from '../src/planet/channelTopology.ts';
import {emitChannelGeometry} from '../src/planet/chunkChannelGeometry.ts';
import {canalGradeSections} from '../src/planet/canalMaskSections.ts';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const pack=JSON.parse(readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunk=pack.bz_r89_c58,waterways=chunk.waterways.filter(w=>w.id==='rw_947451685');
assert.equal(waterways.length,1);
const lat=(chunk.bounds.minLat+chunk.bounds.maxLat)/2,lon=(chunk.bounds.minLon+chunk.bounds.maxLon)/2;
const {metersPerLat,metersPerLon}=localWgs84Metric(lat);
const toLocal=(la:number,lo:number)=>{const east=(lo-lon)*metersPerLon,south=(lat-la)*metersPerLat,curveDrop=(east*east+south*south)/(2*WGS84_MEAN_RADIUS);return {east,south,curveDrop,elev:1.5-curveDrop};};
const {waterwaySegments}=resolveChannelTopology({...chunk,waterways},metersPerLat,metersPerLon,{sampleElevation:()=>1.5},toLocal);
assert.ok(waterwaySegments.length>=6);
const frame=new LocalTerrainFrame(17.4955,-88.1869);
const rings=[...canalGradeSections(waterwaySegments,frame)].filter(s=>s.bed);
assert.equal(rings.length,waterwaySegments.length);
const buf=()=>({pos:[] as number[],norm:[] as number[],uv:[] as number[]});
const ctx={waterBuf:buf(),bankBuf:buf(),riverBedBuf:buf(),coverBuf:buf(),railBuf:buf(),steelRailBuf:buf(),promenadeStrips:[],barriers:[],metersPerLat,metersPerLon,ownsWaterway:()=>true};
emitChannelGeometry(waterwaySegments,ctx);
assert.equal(ctx.waterBuf.pos.length,rings.length*18);
let corners=0,worst=0;
// Invert the actual emitted legacy mesh x/z using the original chunk metric,
// then project at the same reference ellipsoid height as the terrain chart.
for(let s=0;s<rings.length;s++)for(let i=s*18;i<(s+1)*18;i+=3){
 const x=ctx.waterBuf.pos[i],z=ctx.waterBuf.pos[i+2],p={x:0,y:0,z:0};
 frame.point(lat-z/metersPerLat,lon+x/metersPerLon,0,p);
 const distance=Math.min(...rings[s].ring.map(q=>Math.hypot(p.x-q[0],p.z-q[1])));
 assert.ok(distance<1e-6,'projected actual water corner mismatch');worst=Math.max(worst,distance);corners++;
}
console.log('R248 ARCHIVED WATERWAY PROJECTION PASS',JSON.stringify({source:waterways[0].id,segments:rings.length,corners,worst}));

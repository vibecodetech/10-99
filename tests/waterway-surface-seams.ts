/**
 * tests/waterway-surface-seams.ts — R247 same-way contact, mesh and diagnostic parity.
 * Depends on node:assert, channelRibbonJoins.ts, channelBankSections.ts,
 * chunkChannelGeometry.ts, waterwayBoundaryLines.ts, canalTerrainGrade.ts,
 * continuousChannelTerrain.ts and chunkCorridorTypes.ts.
 * Consumer validateGeometry.mjs. Synthetic local metres and provisional ASL.
 * Owns temporary buffers only. No GPU, survey, runtime or collision claim.
 * Throws on lost same-way seams, wet containment or ownership. R247 candidate.
 * See artifacts/r247-surface-precision-audit.md and CHANGELOG.md.
 */
import assert from 'node:assert/strict';
import {planChannelRibbonJoins} from '../src/planet/channelRibbonJoins.ts';
import {planBankSections} from '../src/planet/channelBankSections.ts';
import {emitChannelGeometry} from '../src/planet/chunkChannelGeometry.ts';
import {waterwayBoundaryLines} from '../src/planet/waterwayBoundaryLines.ts';
import {CanalTerrainGradeField,type CanalGradeSection} from '../src/planet/canalTerrainGrade.ts';
import type {ResolvedWaterwaySegment as Segment} from '../src/planet/chunkCorridorTypes.ts';

const pt=(e:number,s:number)=>({e,s,lat:17-s/110675,lon:-88+e/106200,elev:0});
const a:Segment={waterwayId:'seam',kind:'river',a:pt(0,0),b:pt(20,0),len:20,ux:1,uz:0,nx:0,nz:1,
 halfW:2,waterY:.03,curveDrop:.01,bankTopY:1.4,bankTopAsl:1.4,crossingBreaks:[],
 bankProfile:{startTopY:1.4,endTopY:1.399,startTopAsl:1.4,endTopAsl:1.4}};
const b:Segment={...a,a:a.b,b:pt(36,12),ux:.8,uz:.6,nx:-.6,nz:.8,waterY:.02,curveDrop:.02,
 bankProfile:{startTopY:1.399,endTopY:1.398,startTopAsl:1.4,endTopAsl:1.4}};
const buf=()=>({pos:[] as number[],norm:[] as number[],uv:[] as number[]});
const ctx={waterBuf:buf(),bankBuf:buf(),riverBedBuf:buf(),coverBuf:buf(),railBuf:buf(),promenadeStrips:[],barriers:[],metersPerLat:110675,metersPerLon:106200,ownsWaterway:()=>true};
emitChannelGeometry([a,b],ctx);
// Inspect actual duplicated mesh corners from the two independently emitted quads.
for(const p of [ctx.waterBuf.pos,ctx.riverBedBuf.pos]){
 assert.equal(p.length,36);
 assert.deepEqual(p.slice(6,9),p.slice(21,24));
 assert.deepEqual(p.slice(15,18),p.slice(18,21));
}
const joins=planChannelRibbonJoins([a,b]);
assert.ok(joins.get(a)?.end&&joins.get(a)?.end===joins.get(b)?.start);
assert.ok(planBankSections([a,b],joins).get(a)?.end);
const lines=waterwayBoundaryLines([a,b]);
// Every diagnostic endpoint must be an actual wet mesh corner plus 15 mm.
for(let i=0;i<lines.length;i+=3){
 let best=Infinity;
 for(let j=0;j<ctx.waterBuf.pos.length;j+=3){
  const p=ctx.waterBuf.pos;
  best=Math.min(best,Math.hypot(p[j]-lines[i],p[j+1]+.015-lines[i+1],p[j+2]-lines[i+2]));
 }
 assert.ok(best<1e-9);
}
assert.equal(waterwayBoundaryLines([a,b],()=>false).length,0);
for(const peer of [{...b,waterwayId:'different'},{...b,halfW:3},{...b,waterY:2}]){
 assert.equal(planChannelRibbonJoins([a,peer]).size,0);
}
// Same-way exterior cap must not excavate a real dry contact, even though
// its bed profile has distinct object identity. Actual contained wet wins.
const bed={startStage:.04,endStage:.04,depth:2.04},other={...bed};
const own:CanalGradeSection={waterwayId:'seam',ring:[[0,-2],[10,-2],[10,2],[0,2]],ax:0,az:0,bx:10,bz:0,startTopAsl:1.5,endTopAsl:1.5,bed};
const neighbour:CanalGradeSection={...own,ring:[[10,-2],[20,-2],[20,2],[10,2]],ax:10,bx:20,bed:other};
const bank:CanalGradeSection={...own,bed:undefined,bank:true,ring:[[0,2],[10,2],[10,2.2],[0,2.2]],
 retained:{owner:bed,ring:[[0,2],[10,2],[10,2.8],[0,2.8]]}};
const f=new CanalTerrainGradeField([own,neighbour,bank],310,2048);
assert.equal(f.bedAt(9.9,2.15,1.42),null);
const legacy=new CanalTerrainGradeField([own,{...neighbour,waterwayId:'other'},bank],310,2048);
assert.ok(legacy.bedAt(9.9,2.15,1.42)!.elevation<1.42);
const overlap=new CanalTerrainGradeField([own,{...neighbour,ring:[[9,-2],[20,-2],[20,3],[9,3]]},bank],310,2048);
assert.ok(overlap.bedAt(9.9,2.15,1.42)?.inside);
assert.deepEqual(new CanalTerrainGradeField([bank,neighbour,own],310,2048).bedAt(9.9,2.15,1.42),null);
console.log('R247 SURFACE SEAMS PASS: tidal river wet and bed joins, diagnostic parity, ownership and same-way excavation controls');

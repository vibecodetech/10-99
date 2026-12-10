/**
 * File: tests/princess-margaret-terminal.ts — historical four-lane evidence
 * and observed terminal geometry/collision. Engineering; archived source
 * coordinates and synthetic flat grade; no survey, browser or source writes.
 * Depends on node assert/fs, three, reconstructionCorrections.ts,
 * princessMargaretCorridorEvidence.ts, roadMarkingPolicy.ts,
 * canalTerminalGeometry.ts, chunkChannelGeometry.ts, chunkGeometryUtils.ts,
 * worldCollisionSystem.ts types. Consumer validateGeometry.mjs.
 * Units SI/WGS84; deterministic. Exact end, positive/negative clearance gates.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.51. Candidate.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {reconstructWaterway} from '../src/world/reconstructionCorrections.ts';
import {princessMargaretDividedCarriageway,observedPrincessMargaretTerminal} from '../src/world/princessMargaretCorridorEvidence.ts';
import {shouldDrawOpposingCenterline} from '../src/planet/roadMarkingPolicy.ts';
import {emitObservedCanalTerminal} from '../src/planet/canalTerminalGeometry.ts';
import {emitChannelGeometry} from '../src/planet/chunkChannelGeometry.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import type {ResolvedWaterwaySegment} from '../src/planet/chunkCorridorTypes.ts';
import type {BarrierSegmentCollider,SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const c=pack.bz_r90_c57;
for(const id of ['w_25977641','w_376125506']){
 const r=c.roads.find(r=>r.id===id);assert.ok(r);assert.ok(princessMargaretDividedCarriageway(r));assert.equal(shouldDrawOpposingCenterline(r),false);
 assert.equal(princessMargaretDividedCarriageway({...r,lanes:1}),false);
 assert.equal(princessMargaretDividedCarriageway({...r,oneway:'no'}),false);
}
const raw=c.waterways.find(w=>w.id==='rw_553113466');assert.ok(raw);
const fixed=reconstructWaterway(raw),[lat,lon]=fixed.coords.at(-1)!;
assert.ok(observedPrincessMargaretTerminal(fixed.id,lat,lon));
const my=110675,mx=106200;
const loc=([la,lo]:[number,number])=>({lat:la,lon:lo,e:(lo-lon)*mx,s:-(la-lat)*my,elev:0});
const a=loc(fixed.coords.at(-2)!),b=loc(fixed.coords.at(-1)!),len=Math.hypot(b.e-a.e,b.s-a.s);
const ux=(b.e-a.e)/len,uz=(b.s-a.s)/len;
const seg:ResolvedWaterwaySegment={waterwayId:fixed.id,kind:'canal',a,b,len,ux,uz,nx:-uz,nz:ux,halfW:fixed.width/2,bankTopY:1.8,bankTopAsl:1.8,waterY:.04,curveDrop:0,crossingBreaks:[]};
const make=()=>({waterBuf:createPosNormUvBuf(),bankBuf:createPosNormUvBuf(),coverBuf:createPosNormUvBuf(),railBuf:createPosNormUvBuf(),barriers:[] as BarrierSegmentCollider[],promenadeStrips:[] as SurfaceStripCollider[],metersPerLat:my,metersPerLon:mx,ownsWaterway:()=>true});
const ctx=make();assert.ok(emitObservedCanalTerminal(seg,ctx));
assert.equal(ctx.barriers.length,2);assert.equal(ctx.barriers[0].kind,'seawall');assert.equal(ctx.barriers[1].kind,'canal_railing');
assert.equal(ctx.promenadeStrips.length,1);assert.equal(ctx.promenadeStrips[0].triangles?.length,2);
const mesh=new T.Mesh(toBufferGeometry(ctx.bankBuf)!,new T.MeshBasicMaterial({side:T.DoubleSide}));
const ray=new T.Raycaster(new T.Vector3(0,8,0),new T.Vector3(0,-1,0));
const hits=ray.intersectObject(mesh);assert.ok(hits.length);assert.ok(Math.abs(hits[0].point.y-1.92)<.001);
mesh.geometry.dispose();mesh.material.dispose();
const full=make();emitChannelGeometry([seg],full);assert.ok(full.promenadeStrips.some(s=>s.roadName==='Observed canal terminal coping'));
for(const s of [{...seg,waterwayId:'unknown'},{...seg,crossingBreaks:[[.9,1]] as [number,number][]},{...seg,bankBreaks:{left:[[.8,1]] as [number,number][],right:[]}}]){
 const denied=make();assert.equal(emitObservedCanalTerminal(s,denied),false);assert.equal(denied.bankBuf.pos.length,0);assert.equal(denied.barriers.length,0);
}
console.log('Exact four-lane source pair, observed canal end retaining top and transverse rail, crossing-clearance negative controls PASS; live terminal clearance OPEN');

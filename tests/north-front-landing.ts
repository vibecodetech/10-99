/**
 * File: tests/north-front-landing.ts — shared endpoint and lowered apron contracts.
 * Purpose: exact source joins, finite ramp coverage, independent geometry checks.
 * Depends on northFrontLanding.ts, roadSidewalkSpans.ts, chunkRoadMarkings.ts,
 * actual Belize source pack, Three.js geometry. Consumer validateGeometry.mjs.
 * Units: metres, WGS84 degrees, normalized intervals. Deterministic read-only.
 * Failure: assertion blocks release; not actual-player or survey acceptance.
 * Knowledge: recording-audit-register.md, CHANGELOG.md. Status CI pending.
 */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {northFrontLandingSections,isNorthFrontLandingSegment,NORTH_FRONT_BEFORE,NORTH_FRONT_AFTER} from '../src/planet/northFrontLanding.ts';
import {landingSidewalkSpans} from '../src/planet/roadSidewalkSpans.ts';
import {emitContinuousSidewalkRibbon} from '../src/planet/chunkRoadMarkings.ts';
import {createPosNormUvBuf} from '../src/planet/chunkGeometryUtils.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunk=pack.bz_r89_c58;
const sections=northFrontLandingSections(chunk.roads,111132,106200);
assert.equal(sections.size,2);
for(const s of sections.values()){assert.ok(Math.abs(Math.hypot(s.nx,s.nz)-1)<1e-12);assert.ok(s.scale>=1&&s.scale<1.01);}
assert.equal(northFrontLandingSections(chunk.roads.filter(r=>r.id!==NORTH_FRONT_AFTER),111132,106200).size,0);
assert.equal(isNorthFrontLandingSegment(NORTH_FRONT_BEFORE,4,5,sections),true);
assert.equal(isNorthFrontLandingSegment(NORTH_FRONT_BEFORE,3,5,sections),false);
assert.equal(isNorthFrontLandingSegment(NORTH_FRONT_AFTER,0,5,sections),true);
assert.equal(isNorthFrontLandingSegment('unrelated',0,5,sections),false);
// A driveway crossing does not delete any of the designated walkway footprint.
const spans=landingSidewalkSpans([[0,.25],[.6,.7]],8,.16);
assert.equal(spans[0].u0,0);assert.equal(spans.at(-1)!.u1,1);
for(let i=0;i<spans.length;i++){
 const s=spans[i];assert.ok(s.step0>=0&&s.step0<=.16&&s.step1>=0&&s.step1<=.16);
 if(i){assert.equal(spans[i-1].u1,s.u0);assert.equal(spans[i-1].step1,s.step0);}
}
assert.equal(spans[0].step0,0);assert.equal(spans.at(-1)!.step1,.16);
const buf=createPosNormUvBuf(),p=(x:number,y:number,z:number)=>({x,y,z});
const quad=emitContinuousSidewalkRibbon(buf,p(1,2,0),p(1,2,1),p(2,2,0),p(2,2.16,1),0,0,1,false,.16);
assert.equal(quad[0].y,2);assert.equal(quad[2].y,2.16);assert.equal(quad[3].y,2.16);
console.log('North Front shared miters and full lowered apron span coverage verified');

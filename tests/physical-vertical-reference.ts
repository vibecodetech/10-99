/**
 * File: tests/physical-vertical-reference.ts — shared datum arithmetic and candidate boundary.
 * L3 independent fixtures. Depends on physicalVerticalReference.ts, LocalTerrainFrame,
 * nativeTerrainPatch.ts, playerTerrainPatchReview.ts; registered by validateGeometry.mjs.
 * Positive-up metres; actual same-location clearance is invariant to matching signed N.
 * Test cross-datum rejection, immutable records, unsupported source, no partial publication,
 * reference-aware candidate copies, and runtime use of the detailed session method.
 * No network, source mutation, physical water inference or gameplay acceptance. R68 register.
 */
import assert from 'node:assert/strict';
import {normalizeReferencedHeight,readNormalizedTerrainHeight,offsetReferencedHeight,differenceReferencedHeights,type PhysicalVerticalDatum} from '../src/geodesy/physicalVerticalReference.ts';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';
import {buildReferencedNativeTerrainPatch,buildNativeTerrainPatch} from '../src/planet/nativeTerrainPatch.ts';
import {PlayerTerrainPatchReview} from '../src/planet/playerTerrainPatchReview.ts';
let controls=0,negatives=0;
for(const datum of ['EPSG:3855','EPSG:5773'] as const)for(const H of [-40,0,.25,1,100,5000])for(const N of [-100,-8,0,5,85]){
 // Independent clearance oracle: both co-located surfaces shift by the same N.
 const r=normalizeReferencedHeight(datum,H,N);assert.equal(r.ellipsoidHeightM,H+N);assert.equal(r.undulationM,N);assert.equal(r.sourceHeightM,H);assert.ok(Object.isFrozen(r));
 const road=offsetReferencedHeight({datum,metres:H},.25),ellipsoidRoad=normalizeReferencedHeight(datum,road.metres,N);
 assert.equal(differenceReferencedHeights(road,{datum,metres:H}),.25);
 assert.equal(differenceReferencedHeights({datum:'EPSG:4979',metres:ellipsoidRoad.ellipsoidHeightM},{datum:'EPSG:4979',metres:r.ellipsoidHeightM}),.25);
 // Reference zero is not measured water stage: negative h can coexist with positive source H.
 assert.equal(readNormalizedTerrainHeight(r).sourceHeightM,H);controls++;
}
const negative=(fn:()=>unknown)=>{assert.throws(fn);negatives++;};
negative(()=>normalizeReferencedHeight('EPSG:4979',4,0));negative(()=>normalizeReferencedHeight('EPSG:3855',4,null));
negative(()=>normalizeReferencedHeight('legacy-unverified' as PhysicalVerticalDatum,4,null));
negative(()=>normalizeReferencedHeight('EPSG:5773',NaN,0));negative(()=>normalizeReferencedHeight('EPSG:5773',1,Infinity));
negative(()=>normalizeReferencedHeight('EPSG:5773',Number.MAX_VALUE,Number.MAX_VALUE));
negative(()=>differenceReferencedHeights({datum:'EPSG:4979',metres:1},{datum:'EPSG:3855',metres:1}));
negative(()=>offsetReferencedHeight({datum:'EPSG:3855',metres:1},Infinity));
negative(()=>readNormalizedTerrainHeight({...normalizeReferencedHeight('EPSG:3855',1,-8),ellipsoidHeightM:1}));
const frame=new LocalTerrainFrame(17,-88),out={x:0,y:0,z:0};
negative(()=>frame.pointEllipsoidal(17,-88,{datum:'EPSG:3855',metres:1},out));
frame.pointEllipsoidal(17,-88,{datum:'EPSG:4979',metres:-7},out);assert.ok(Math.abs(out.y+7)<1e-8);
const grid=Float32Array.of(0,0,5,0,0,5,5,5),legacy=new Float32Array(12),input={lat:17,lon:-88,grid,legacyPositions:legacy},signal=new AbortController().signal;
const records=[normalizeReferencedHeight('EPSG:3855',1,-8),normalizeReferencedHeight('EPSG:3855',2,-8),normalizeReferencedHeight('EPSG:3855',3,-8),normalizeReferencedHeight('EPSG:3855',4,-8)];
const candidate=await buildReferencedNativeTerrainPatch(input,async()=>records,signal);assert.ok(candidate.reference&&candidate.positions);
assert.deepEqual(candidate.positions,(await buildNativeTerrainPatch(input,async()=>records.map(r=>r.ellipsoidHeightM),signal)).positions);
assert.deepEqual([...candidate.reference.sourceHeightsM],[1,2,3,4]);assert.deepEqual([...candidate.reference.undulationsM!],[-8,-8,-8,-8]);assert.deepEqual([...candidate.reference.ellipsoidHeightsM],[-7,-6,-5,-4]);
const missing=await buildReferencedNativeTerrainPatch(input,async()=>[records[0],null,...records.slice(2)],signal);assert.equal(missing.positions,null);assert.equal(missing.reference,null);
await assert.rejects(buildReferencedNativeTerrainPatch(input,async()=>[...records.slice(0,3),normalizeReferencedHeight('EPSG:5773',4,-8)],signal),/Mixed native patch/);negatives++;
await assert.rejects(buildReferencedNativeTerrainPatch(input,async()=>[...records.slice(0,3),{...records[3],ellipsoidHeightM:10}],signal),/inconsistent normalized/);negatives++;
const ell=await buildReferencedNativeTerrainPatch(input,async()=>records.map(r=>normalizeReferencedHeight('EPSG:4979',r.ellipsoidHeightM,null)),signal);assert.equal(ell.reference!.undulationsM,null);assert.deepEqual(ell.positions,candidate.positions);
// Actual session contract uses the detailed method exactly once, never the numeric fallback.
let detailed=0,numeric=0,closed=0;
const review=new PlayerTerrainPatchReview(async()=>({async sampleReferenceBatch(){detailed++;return records;},async sampleBatch(){numeric++;throw Error('numeric fallback forbidden');},close(){closed++;}}));
review.request('fixture',17,-88,grid,legacy);
for(let i=0;i<100&&review.status().state==='loading';i++)await new Promise(r=>setTimeout(r,1));
assert.equal(review.status().state,'ready');assert.equal(detailed,1);assert.equal(numeric,0);assert.match(review.status().detail,/source datum EPSG:3855/);
const copy=review.copyCandidateReference()!;copy.sourceHeightsM[0]=999;assert.equal(review.copyCandidateReference()!.sourceHeightsM[0],1);
review.dispose();assert.equal(closed,1);assert.equal(review.copyCandidateReference(),null);
console.log('PHYSICAL_VERTICAL_REFERENCE_PASS',JSON.stringify({controls,negatives,completeReferenceVertices:4,referenceCopyIsolation:true,detailedCalls:detailed,numericCalls:numeric}));

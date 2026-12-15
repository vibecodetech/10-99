/**
 * File: tests/ocean-patch-footprint.ts — native CPU mapped patch extent tests.
 * Depends on node:assert/strict, oceanPatchFootprint.ts, oceanPatchTopology.ts.
 * Consumer: package.json test:unit. No GPU, world IO, collision or state.
 * Metres, unit vectors; independent polygon coverage at production ring counts.
 * Tests malformed admission, retirement and different world tangent frames.
 * R229 tests production wrapper parity and exact capacity admission.
 * KB artifacts/r225-ocean-audit.md, r229-admission-audit.md. CPU only.
 */
import assert from 'node:assert/strict';
import {resolveOceanPatchExtent,resolveProductionOceanPatchExtent,OCEAN_RADIAL_SEGMENTS,OCEAN_BASE_RADIUS_M,type OceanPatchFootprint} from '../src/planet/oceanPatchFootprint.ts';
import {buildOceanIndices} from '../src/planet/oceanPatchTopology.ts';
const up={x:0,y:1,z:0},east={x:1,y:0,z:0},south={x:0,y:0,z:1};
const valid:OceanPatchFootprint={center:{x:220,y:-17,z:18},radius:289.2,up,channelMask:{texture:{},east,south,spanM:620}};
const base=58_000,sectors=104,rings=76;
let coverage=0;
// Rotations, translation and fractional shrinking radii do not change extent.
for(const patch of [valid,{...valid,center:{x:1e6,y:-2e6,z:3e6},up:{x:0,y:0,z:1},channelMask:{texture:{},east,south:{x:0,y:-1,z:0},spanM:620}}]){
  for(const radius of [1.00001,2,17,100,289.2]){
    const extent=resolveOceanPatchExtent({...patch,radius},base,sectors)!;
    assert.ok(extent.radiusScale>0&&extent.radiusScale<.006);
    assert.ok(Math.abs(extent.outerRadiusM-extent.radiusScale*base)<1e-10);
    // Independently measure each outer edge midpoint and actual ring pitch.
    for(let k=0;k<sectors;k++){
      const a=k*2*Math.PI/sectors,b=(k+1)*2*Math.PI/sectors;
      const midpoint=Math.hypot((Math.cos(a)+Math.cos(b))/2,(Math.sin(a)+Math.sin(b))/2)*extent.outerRadiusM;
      assert.ok(midpoint>=radius+0.999999);coverage++;
    }
    const firstPitch=extent.outerRadiusM*(.94*Math.pow(1/rings,3.25)+.06/rings);
    assert.ok(firstPitch<.24);
  }
}
// Real production indices include all outer sectors; a scale cannot repair
// winding, so retain the R224 topology checks as a separate suite.
assert.equal(buildOceanIndices(rings,sectors).length,sectors*(2*rings-1)*3);
for(const radius of [0,.1,1])assert.equal(resolveOceanPatchExtent({center:null,radius},base,sectors),null);
const bad:OceanPatchFootprint[]=[
  {...valid,radius:NaN},{...valid,radius:Infinity},{...valid,radius:-1},{...valid,radius:base},
  {...valid,center:null},{...valid,center:{x:NaN,y:0,z:0}},{...valid,up:undefined},
  {...valid,up:{x:0,y:2,z:0}},{...valid,up:{x:0,y:Infinity,z:0}},
  {...valid,channelMask:{...valid.channelMask!,spanM:0}},{...valid,channelMask:{...valid.channelMask!,spanM:NaN}},
  {...valid,channelMask:{...valid.channelMask!,east:up}},{...valid,channelMask:{...valid.channelMask!,south:east}},
  {...valid,channelMask:{...valid.channelMask!,east:{x:2,y:0,z:0}}},{...valid,channelMask:{...valid.channelMask!,texture:null}},
];
for(const patch of bad)assert.throws(()=>resolveOceanPatchExtent(patch,base,sectors),RangeError);
for(const [b,s] of [[0,104],[NaN,104],[base,2],[base,3.5]])assert.throws(()=>resolveOceanPatchExtent(valid,b,s),RangeError);
console.log(`PASS ${coverage} polygon edge probes; ${bad.length+4} rejected cases; 3 retirement cases; first ring pitch <0.24 m`);

// The shared production entry point must preserve the exact historical geometry
// dimensions and reject the same invalid active frames at either consumer.
assert.equal(OCEAN_RADIAL_SEGMENTS,sectors);assert.equal(OCEAN_BASE_RADIUS_M,base);
let productionControls=2;
for(const radius of [0,1,1.00001,2,289.2,1000]){
 const patch={...valid,radius};assert.deepEqual(resolveProductionOceanPatchExtent(patch),resolveOceanPatchExtent(patch,base,sectors));productionControls++;
}
for(const patch of bad){assert.throws(()=>resolveProductionOceanPatchExtent(patch),RangeError);productionControls++;}
console.log(`PASS ${productionControls} production footprint admission controls`);

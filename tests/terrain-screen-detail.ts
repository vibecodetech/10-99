/**
 * File: tests/terrain-screen-detail.ts — projected grid and marine color controls.
 * L3 scoped regression; owns deterministic numerical fixtures, not GPU,
 * surveyed geography or scene lifecycle. Depends on node:assert/strict,
 * terrainScreenDetail.ts and terrainTileColor.ts; consumer terrain-coverage.ts.
 * Pixels, metres and linear RGB; no IO or external network. Failures propagate.
 * KB r180-terrain-audit.md, r181-release-audit.md; CHANGELOG v0.1.142-alpha. Candidate.
 */
import assert from 'node:assert/strict';
import {terrainProjectionScalePx,terrainGridPitchPx,shouldRefineTerrain,resolveTerrainViewportHeight} from '../src/planet/terrainScreenDetail.ts';
import {terrainTileColor,type TerrainColorSample} from '../src/planet/terrainTileColor.ts';
let checks=0;
const check=(name:string,run:()=>void)=>{run();checks++;console.log('PASS '+name);};
const focal=(height:number,fov:number)=>terrainProjectionScalePx(height,1/Math.tan(fov*Math.PI/360));
// Independent pinhole equation checks across camera field of view and resolution.
for(const h of [480,960,1080,2160])for(const fov of [30,60,90])for(const d of [250,1000,1_362_365]){
 check('projection '+h+'/'+fov+'/'+d,()=>{
  const span=1200,expected=(span/20)*(h/2)/(d*Math.tan(fov*Math.PI/360));
  assert.ok(Math.abs(terrainGridPitchPx(d,span,focal(h,fov),20)-expected)<Math.max(1,expected)*1e-12);
 });
}
check('recorded 960px view requests detail earlier',()=>{
 const span=1e6,d=2.6e6;
 assert.equal(d<span*2.45,false);
 assert.equal(shouldRefineTerrain(d,span,false,focal(960,60),20),true);
});
check('resolution responds to real pixel count',()=>{
 assert.equal(shouldRefineTerrain(3e6,1e6,false,focal(480,60),20),false);
 assert.equal(shouldRefineTerrain(3e6,1e6,false,focal(2160,60),20),true);
});
check('narrow FOV refines earlier',()=>{
 assert.equal(shouldRefineTerrain(4e6,1e6,false,focal(960,90),20),false);
 assert.equal(shouldRefineTerrain(4e6,1e6,false,focal(960,30),20),true);
});
check('hysteresis and merge',()=>{
 assert.equal(shouldRefineTerrain(100,100,false,220,20),false);
 assert.equal(shouldRefineTerrain(100,100,true,220,20),true);
 assert.equal(shouldRefineTerrain(100,100,true,200,20),false);
 assert.equal(shouldRefineTerrain(100,100,false,250,20),true);
});
check('children halve projected pitch',()=>assert.equal(terrainGridPitchPx(100,50,500,20),terrainGridPitchPx(100,100,500,20)/2));
check('zero distance refines',()=>assert.equal(shouldRefineTerrain(0,100,false,100,20),true));
// A temporarily hidden canvas must not throw or reset the last valid viewport.
check('zero-height framebuffer preserves previous height',()=>assert.equal(resolveTerrainViewportHeight(0,2160),2160));
check('restored framebuffer adopts new height',()=>assert.equal(resolveTerrainViewportHeight(960,2160),960));
for(const [h,p] of [[-1,1080],[NaN,1080],[1.5,1080],[Infinity,1080],[0,0],[0,NaN]])
 check('invalid framebuffer height',()=>assert.throws(()=>resolveTerrainViewportHeight(h,p),RangeError));
for(const [h,p] of [[0,1],[NaN,1],[1080,0],[1080,Infinity]])check('bad projection',()=>assert.throws(()=>terrainProjectionScalePx(h,p),RangeError));
for(const [d,s,f,n] of [[-1,100,200,20],[0,0,200,20],[1,100,NaN,20],[1,100,200,0],[1,100,200,1.5]])check('bad pitch',()=>assert.throws(()=>terrainGridPitchPx(d,s,f,n),RangeError));
// Different synthetic marine colors/depth classes must no longer imply known reefs or shelves.
const sample:TerrainColorSample={colorR:.2,colorG:.3,colorB:.4,biome:'continental_shelf',isInlandWaterway:false};
for(const biome of ['coral_reef','continental_shelf','abyssal_ocean','ocean_trench'] as const)check('uniform marine '+biome,()=>{
 assert.deepEqual(terrainTileColor({...sample,biome,colorR:.8,colorG:.7,colorB:.6},0),terrainTileColor(sample,0));
});
for(const [label,s,stage] of [
 ['dry',sample,null],['mapped river',{...sample,isInlandWaterway:true},0],
 ['elevated lake',sample,120],['ice',{...sample,biome:'glacier_ice'},0],
] as const)check('preserve '+label,()=>assert.deepEqual(terrainTileColor(s,stage),[.2,.3,.4]));
check('invalid stage',()=>assert.throws(()=>terrainTileColor(sample,NaN),RangeError));
check('invalid retained color',()=>assert.throws(()=>terrainTileColor({...sample,colorR:NaN},null),RangeError));
console.log(JSON.stringify({suite:'R180 screen detail and marine palette',checks,status:'PASS'}));

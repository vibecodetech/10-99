/**
 * tests/continuous-channel-terrain.ts — R242 terrain coverage and foundation regression.
 * Depends on node:assert/fs, three, src/types.ts, continuousChannelTerrain.ts,
 * canalTerrainGrade.ts, channelFoundationTransitions.ts, waterwayJunctionOpenings.ts,
 * microTerrainGrid.ts, microTerrainGeometry.ts, terrainBoundaryMesh.ts, localTerrainFrame.ts,
 * chunkChannelGeometry.ts and chunkCorridorTypes.ts.
 * Consumer scripts/validateGeometry.mjs. Owns synthetic local fixtures and CPU meshes.
 * WGS84, chart metres, legacy ASL, triangle indices. No IO except source checks/log.
 * Tests true ground triangles without any water, wall or floor mesh in the scene.
 * Deterministic, fails on missing rays, area loss, incorrect depth or wet opening.
 * No browser/GPU, survey or underwater collision claim. R245 implemented. See artifacts/r245-audit.md.
 * See artifacts/r242-terrain-integrity-audit.md and CHANGELOG.md.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {channelBedConstraint,continuousChannelSample,junctionFoundationBottom} from '../src/planet/continuousChannelTerrain.ts';
import {foundationStations,foundationBottomAt} from '../src/planet/channelFoundationTransitions.ts';
import {channelJunctionBreaks,channelJunctionFoundationDepths,type WaterwayFootprint} from '../src/planet/waterwayJunctionOpenings.ts';
import {emitChannelGeometry} from '../src/planet/chunkChannelGeometry.ts';
import type {ResolvedWaterwaySegment} from '../src/planet/chunkCorridorTypes.ts';
import {CanalTerrainGradeField,type CanalGradeSection} from '../src/planet/canalTerrainGrade.ts';
import {createMicroTerrainGrid} from '../src/planet/microTerrainGrid.ts';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';
import {rebuildMicroTerrainGeometry,terrainVertex} from '../src/planet/microTerrainGeometry.ts';
import {refineTerrainBoundaries} from '../src/planet/terrainBoundaryMesh.ts';
import type {TerrainSample} from '../src/types.ts';

const river={startStage:.04,endStage:.04,depth:3.44};
const canal={startStage:.04,endStage:.04,depth:2.04};
const raw:TerrainSample={isLand:true,elevationMeters:1.5,landMask:1,colorR:.2,colorG:.5,colorB:.2,
 temperatureC:28,moisture:.5,vegetationDensity:1,biome:'grassland',provenance:'procedural-detail'};
let scalar=0;
for(const height of [-6,-2,1.5,10])for(const t of [0,.1,.5,.9,1]){
 let last=-Infinity;
 // A bed contribution approaches the original surface monotonically, never
 // raises deep source terrain, and becomes exactly zero at the outer limit.
 for(let i=0;i<=80;i++){
  const cut=channelBedConstraint(height,river,t,i*.01),v=cut?.elevation??height;
  assert.ok(v<=height+1e-12&&v>=last-1e-12);last=v;scalar++;
 }
 assert.ok(Math.abs(channelBedConstraint(height,river,t,0)!.elevation-Math.min(height,-3.45))<1e-12);scalar++;
}
const wet=continuousChannelSample(raw,channelBedConstraint(1.5,river,.5,0));
assert.ok(!wet.isLand&&wet.elevationMeters<wet.waterSurfaceElevM!&&wet.vegetationDensity===0);
assert.equal(raw.elevationMeters,1.5);assert.equal(continuousChannelSample(raw,null),raw);scalar+=3;
const outside=continuousChannelSample(raw,channelBedConstraint(1.5,river,.5,.4));
assert.equal(outside.isLand,true);assert.equal(outside.waterSurfaceElevM,undefined);
assert.throws(()=>channelBedConstraint(1,river,.5,-1));scalar+=3;
// Two finite wet rectangles form a T contact. A separately generated bank
// polygon must not raise the underlying riverbed or own water classification.
const main:CanalGradeSection={ring:[[-50,-10],[-50,10],[50,10],[50,-10]],ax:-50,az:0,bx:50,bz:0,startTopAsl:1.5,endTopAsl:1.5,bed:river};
const branch:CanalGradeSection={ring:[[-4,-50],[4,-50],[4,0],[-4,0]],ax:0,az:-50,bx:0,bz:0,startTopAsl:1.5,endTopAsl:1.5,bed:canal};
const bank:CanalGradeSection={ring:[[-5,-50],[-4,-50],[-4,-12],[-5,-12]],ax:-4.5,az:-50,bx:-4.5,bz:-12,startTopAsl:2,endTopAsl:2,bank:true};
const fields=[new CanalTerrainGradeField([main,branch,bank],310,2048),new CanalTerrainGradeField([bank,branch,main],310,2048)];
for(const f of fields){
 assert.ok(Math.abs(f.bedAt(0,-5,1.5)!.elevation+3.45)<1e-10);
 assert.ok(Math.abs(f.bedAt(0,-30,1.5)!.elevation+2.05)<1e-10);
 assert.equal(f.bedAt(100,100,1.5),null);
 assert.equal(f.bedAt(-4.5,-20,1.5)!.inside,false);
}
for(let x=-12;x<=12;x++)for(let z=-12;z<=12;z++)assert.deepEqual(fields[0].bedAt(x,z,1.5),fields[1].bedAt(x,z,1.5));
// Probe the composed bank and source at a synthetic raised canal. Check
// exact endpoints, a micrometre outside and every centimetre of falloff.
const raised={...branch,bed:{...canal,startStage:8,endStage:8}};
const raisedBank={...raw,elevationMeters:9};
const peer={...raised,ring:branch.ring.map(([x,z])=>[x-.2,z] as const),bed:{...raised.bed,startStage:10,endStage:10}};
for(const sections of [[raised],[raised,peer],[peer,raised,raised]]){
 const field=new CanalTerrainGradeField(sections,310,2048);
 let prior=1.25;
 for(const d of [0,.000001,...Array.from({length:80},(_,i)=>(i+1)/100)]){
  const cut=field.bedAt(4+d,-30,9);
  const sample=continuousChannelSample(raisedBank,cut,1.25);
  // Nearest ribbon supplies the strongest source ceiling in either order.
  const u=d/.8,expected=1.25+7.75*u*u*(3-2*u);
  assert.ok(Math.abs(sample.elevationMeters-expected)<1e-9);
  assert.ok(sample.elevationMeters>=prior-1e-12);
  assert.equal(sample.isLand,d>0);
  assert.equal(sample.waterSurfaceElevM,d===0?8:undefined);
  prior=sample.elevationMeters;
 }
}
const contact=channelBedConstraint(9,raised.bed,.5,0)!;
// Malformed constraints must fail before contaminating a shared mesh.
assert.throws(()=>continuousChannelSample(raisedBank,{...contact,weight:NaN},1.25),RangeError);
assert.throws(()=>continuousChannelSample(raisedBank,{...contact,weight:.5},1.25),RangeError);
console.log('R245 bank edge PASS: 246 samples, 2 negative controls');
// The retained canal foundation tapers to the actual deeper river policy;
// no foundation station may enter the wet opening or deepen remote banks.
const way=(id:string,kind:WaterwayFootprint['kind'],a:number,b:number,c:number,d:number,w:number):WaterwayFootprint=>
 ({waterwayId:id,kind,a:{e:a,s:b},b:{e:c,s:d},halfW:w,waterY:.04,curveDrop:0});
const r=way('river','river',-20,0,20,0,5),c=way('canal','canal',0,-20,0,0,2);
const cuts=channelJunctionBreaks(c,[r],.48),depths=channelJunctionFoundationDepths(c,[r],.48);
for(const side of ['left','right'] as const){
 assert.equal(cuts[side].length,1);assert.equal(depths[side].length,1);
 const end=cuts[side][0][0],stations=foundationStations(0,end,20,depths[side]);
 assert.equal(stations[0],0);assert.equal(stations.at(-1),end);
 assert.ok(stations.every(t=>t<=end));
 assert.ok(Math.abs(foundationBottomAt(-2.05,end,20,0,depths[side])+3.45)<1e-12);
 assert.equal(foundationBottomAt(-2.05,0,20,0,depths[side]),-2.05);
}
// Independently inspect the actual concrete vertices of the surviving
// foundation, not just its depth plan. The canal floor is still at its
// own datum; only retained foundations may reach the deeper riverbed.
const point=(e:number,s:number)=>({e,s,lat:17.49-s/111132,lon:-88.18+e/106200,elev:0});
const seg:ResolvedWaterwaySegment={waterwayId:'canal-fixture',kind:'canal',a:point(0,-20),b:point(0,0),
 len:20,ux:0,uz:1,nx:-1,nz:0,halfW:2,waterY:.04,curveDrop:0,bankTopY:1.5,bankTopAsl:1.5,
 crossingBreaks:[],bankBreaks:{left:[],right:[]},waterwayJunctionBreaks:cuts,junctionFoundationDepths:depths};
const buf=()=>({pos:[] as number[],norm:[] as number[],uv:[] as number[]});
const ctx={waterBuf:buf(),bankBuf:buf(),coverBuf:buf(),railBuf:buf(),promenadeStrips:[],barriers:[],
 metersPerLat:111132,metersPerLon:106200,ownsWaterway:()=>true};
emitChannelGeometry([seg],ctx);
let deep=0;
for(let i=0;i<ctx.bankBuf.pos.length;i+=3){
 const y=ctx.bankBuf.pos[i+1],z=ctx.bankBuf.pos[i+2];
 if(y<-2.06){
  assert.ok(z<=-5+1e-8,'foundation intrudes into connected water');
  if(Math.abs(y+3.45)<1e-8){assert.ok(Math.abs(z+5)<1e-8);deep++;}
 }
}
assert.ok(deep>0,'no actual foundation vertices reach adjacent riverbed');
assert.deepEqual(channelJunctionFoundationDepths(r,[c],.85),{left:[],right:[]});
assert.deepEqual(channelJunctionFoundationDepths(c,[{...r,waterY:3}],.48),{left:[],right:[]});
assert.equal(junctionFoundationBottom(-2.05,-1,0),-2.05);
assert.equal(junctionFoundationBottom(-2.05,-3.4,2),-2.05);
assert.throws(()=>foundationStations(0,1,0,depths.left));
// Render and ray-test only the terrain triangles. No separate water surface,
// retaining wall or floor can conceal a missing terrain polygon in this fixture.
let rays=0;
for(const software of [true,false]){
 const frame=new LocalTerrainFrame(17.493786,-88.185392),base=createMicroTerrainGrid(software);
 const labels=new Uint8Array(base.getAttribute('position').count),field=fields[0];
 const sample=(_lat:number,_lon:number,x:number,z:number)=>continuousChannelSample(raw,field.bedAt(x,z,raw.elevationMeters));
 const dry=rebuildMicroTerrainGeometry(base,frame,sample,undefined,labels);
 const next=refineTerrainBoundaries(base,frame,labels,dry,(x,z)=>terrainVertex(frame,x,z,sample),t=>field.touchesBoundary(t));
 const g=next.geometry,grid=g.getAttribute('aMicroXZ'),ix=g.index!.array;
 const edges=new Map<number,number>();let area=0;
 for(let i=0;i<ix.length;i+=3){
  const a=ix[i],b=ix[i+1],c=ix[i+2];
  const twice=(grid.getX(c)-grid.getX(a))*(grid.getY(b)-grid.getY(a))-(grid.getY(c)-grid.getY(a))*(grid.getX(b)-grid.getX(a));
  assert.ok(twice>0,'terrain winding or degenerate face');area+=twice/2;
  for(const [j,k] of [[a,b],[b,c],[c,a]]){const key=Math.min(j,k)*grid.count+Math.max(j,k);edges.set(key,(edges.get(key)??0)+1);}
 }
 assert.ok(Math.abs(area-620*620)<.001,'terrain chart lost area');
 for(const [key,n] of edges){
  const a=Math.floor(key/grid.count),b=key%grid.count;
  const boundary=(x:number,y:number)=>x===y&&Math.abs(x)===310;
  assert.equal(n,boundary(grid.getX(a),grid.getX(b))||boundary(grid.getY(a),grid.getY(b))?1:2);
 }
 const mat=new MeshBasicMaterial({side:DoubleSide}),mesh=new Mesh(g,mat);
 const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
 for(let x=-16;x<=16;x+=2)for(let z=-46;z<=16;z+=2){
  ray.ray.origin.set(x+.17,20,z+.13);ray.ray.direction.set(0,-1,0);
  const above=ray.intersectObject(mesh,false)[0];assert.ok(above,'missing terrain from above');
  ray.ray.origin.set(x+.17,-20,z+.13);ray.ray.direction.set(0,1,0);
  const below=ray.intersectObject(mesh,false)[0];assert.ok(below,'missing terrain from below');
  assert.ok(Math.abs(above.point.y-below.point.y)<1e-6,'nonmatching terrain surface');rays+=2;
 }
 if(g!==base)g.dispose();base.dispose();mat.dispose();
}
// Production ground shader must not discard the channel mask, and must
// continue sampling the unmasked source. Ocean exclusion remains independent.
const environment=readFileSync('src/planet/localEnvironment.ts','utf8');
assert.doesNotMatch(environment,/if\s*\(\s*texture2D\(uCanalMask[^\n]*discard/);
assert.doesNotMatch(environment,/canalGradeSample\(/);
assert.match(environment,/continuousChannelSample\(bank,this\.canalMask\.bedAt/);
assert.match(environment,/side:\s*THREE\.DoubleSide/);
console.log('R242 CONTINUOUS TERRAIN PASS',JSON.stringify({scalar,rays,qualityModes:2}));

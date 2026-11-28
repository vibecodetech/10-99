/**
 * File: tests/building-ridge-roofs.ts — architectural roof profile and connection regression.
 * Engineering layer; synthetic local metre and WGS84 fixtures, independent mesh rays.
 * Depends on node:assert/strict, three, buildingRidgeRoofPlan.ts, buildingRoofGeometry.ts,
 * chunkBuildingSurfaces.ts, chunkGeometryUtils.ts, chunkGeodeticProjection.ts,
 * chunkBuildingDetails.ts, buildingRoofSupport.ts, constants.ts and worldRegistryTypes.ts.
 * Consumer scripts/validateGeometry.mjs. No writes, no real building survey.
 * Invariant: ridge and actual walls share vertices, end infill excluded from
 * support, height not inflated, no bounding-box substitution or phantom support.
 * Knowledge architectural-reference-standard.md, world-reconstruction.md;
 * CHANGELOG v0.1.28-alpha. Status CI pending.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {planRidgeRoof} from '../src/planet/buildingRidgeRoofPlan.ts';
import {emitBuildingRoof} from '../src/planet/buildingRoofGeometry.ts';
import {createPosNormUvColBuf,toColoredBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {ChunkGeodeticProjection} from '../src/planet/chunkGeodeticProjection.ts';
import {getArchitecturalSpec} from '../src/planet/chunkBuildingDetails.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {NarcoBuilding} from '../src/world/worldRegistryTypes.ts';
const ring=[{e:0,s:0},{e:0,s:8},{e:20,s:8},{e:20,s:0}];
const gable=planRidgeRoof(ring,4,7,'gabled');assert.ok(gable);
assert.equal(gable.top.length,4);assert.equal(gable.ends.length,2);
const hip=planRidgeRoof(ring,4,7,'hipped');assert.ok(hip);assert.equal(hip.top.length,6);assert.equal(hip.ends.length,0);
assert.equal(planRidgeRoof(ring.map((p,i)=>i===1?{e:4,s:8}:p),4,7,'gabled'),null);
assert.equal(planRidgeRoof(ring,7,4,'gabled'),null);
const square=planRidgeRoof(ring.map(p=>({e:p.e*.4,s:p.s})),4,7,'hipped');assert.equal(square?.top.length,4);
for(const profile of ['gabled','hipped'] as const)for(const footprint of [ring,[...ring].reverse()]){
 const lat=17.5,lon=-88.2,my=111132,mx=111320*Math.cos(lat*Math.PI/180);
 const roofBuf=createPosNormUvColBuf(),endBuf=createPosNormUvColBuf();
 const result=emitBuildingRoof(roofBuf,{ring:footprint,eaves:footprint,center:{e:10,s:4},flat:false,
  baseY:4,peakY:7,lat,lon,my,mx,rgb:[.5,.5,.5],profile,profileEvidence:'source-tag',
  endBuffer:endBuf,wallRgb:[.8,.75,.7]});
 assert.ok(result.note.includes('source roof-shape tag'));
 assert.equal(result.triangles.length,profile==='gabled'?4:6);
 assert.ok(roofBuf.norm.every((n,i)=>i%3!==1||n>0));
 const projection=new ChunkGeodeticProjection(lat,lon,my,mx);
 const geometry=toColoredBufferGeometry(roofBuf);assert.ok(geometry);projection.geometry(geometry);
 const mat=new T.MeshBasicMaterial({side:T.FrontSide}),mesh=new T.Mesh(geometry,mat);mesh.updateMatrixWorld(true);
 const point=(e:number,y:number,s:number)=>{const v=new T.Vector3();projection.point(e,y,s,v);return v;};
 const check=(e:number,s:number,expected:number)=>{
  const top=point(e,10,s),bottom=point(e,0,s);
  const hit=new T.Raycaster(top,bottom.clone().sub(top).normalize()).intersectObject(mesh)[0];assert.ok(hit);
  assert.ok(hit.point.distanceTo(point(e,expected,s))<.015);
  const support=deckTriangleElevation(result.triangles,lat-s/my,lon+e/mx);assert.notEqual(support,null);
  assert.ok(Math.abs(support!-expected-(e*e+s*s)/(2*WGS84_MEAN_RADIUS))<.002);
 };
 // True extended ridge (not a pyramid) and equal-pitch hip ends.
 check(10,4,7);check(10,2,5.5);check(2,4,profile==='gabled'?7:5.5);
 assert.equal(deckTriangleElevation(result.triangles,lat-4/my,lon-1/mx),null);
 const end=toColoredBufferGeometry(endBuf);
 if(profile==='gabled'){
  assert.ok(end);projection.geometry(end);
  const wall=new T.Mesh(end,mat);wall.updateMatrixWorld(true);
  const from=point(-1,5.5,4),to=point(1,5.5,4);
  assert.ok(new T.Raycaster(from,to.clone().sub(from).normalize(),0,from.distanceTo(to)).intersectObject(wall).length);
  end.dispose();
 }else assert.equal(end,null);
 geometry.dispose();mat.dispose();
}
// Explicit roof form wins over the generic flat-commercial heuristic.
const fixture:NarcoBuilding={id:'fixture',name:'Fixture',kind:'retail',height:12,roofShape:'gabled',center:[0,0],
 footprint:[[0,0],[0,.0001],[.0001,.0001],[.0001,0]]};
assert.equal(getArchitecturalSpec(fixture,800,4,.5,.5).isFlatParapet,false);
assert.equal(getArchitecturalSpec({...fixture,roofShape:'hipped'},800,4,.5,.5).isFlatParapet,false);
assert.equal(getArchitecturalSpec({...fixture,roofShape:'flat',kind:'church'},800,4,.5,.5).isFlatParapet,true);
console.log('Source-aware ridge roofs, connected gable ends and mesh/support parity PASS');

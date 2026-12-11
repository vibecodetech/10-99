/**
 * File: tests/direct-physical-query-admission.ts — direct L3 helper admission.
 * Responsibility: controlled empty, populated, miss and valid-contact fixtures;
 * no registry, survey, rendered mesh, player input or GPU acceptance.
 * Dependencies: node:assert/strict and src/planet/{pedestrianDeckSupport,
 * surfaceTopElevation,buildingRoofSupport,buildingSlabCollision}.ts;
 * type contracts from worldCollisionSystem.ts. Consumer: scripts/validateGeometry.mjs.
 * Units: canonical WGS84 degrees and legacy game ASL/SI metres.
 * Deterministic, ephemeral fixtures only; invalid input must throw RangeError
 * before lookup/early return, valid misses remain null or false.
 * Knowledge: artifacts/r171-direct-query-audit.md, r171-dependency-delta.md;
 * release CHANGELOG.md pending fifth-round publication. Status: scoped R171 fixture.
 */
import assert from 'node:assert/strict';
import {deckTriangleElevation,type DeckTriangle} from '../src/planet/pedestrianDeckSupport.ts';
import {diskTopElevation,stripTopElevation} from '../src/planet/surfaceTopElevation.ts';
import {roofSupportAt,roofVolumeTopAt} from '../src/planet/buildingRoofSupport.ts';
import {slabBlocksCamera,ceilingCrossing} from '../src/planet/buildingSlabCollision.ts';
import type {SurfaceStripCollider,SurfaceDiskCollider,BuildingCollider} from '../src/planet/worldCollisionSystem.ts';
let checks=0;
const failures:string[]=[];
/** Track every positive and negative control rather than stop at first failure. */
function equal(label:string,fn:()=>unknown,expected:unknown):void{
 checks++;try{if(!Object.is(fn(),expected))failures.push(label);}catch(e){failures.push(`${label}: ${String(e)}`);}
}
function reject(label:string,fn:()=>unknown):void{
 checks++;try{fn();failures.push(label);}catch(e){if(!(e instanceof RangeError))failures.push(`${label}: ${String(e)}`);}
}
// Identical local geometry in three widely separated, nonpolar charts.
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const scale=100000;
 const p=(east:number,north:number)=>[lat+north/scale,lon+east/scale] as const;
 const tri:DeckTriangle=[[...p(-2,-2),2],[...p(2,-2),2],[...p(0,2),2]];
 const strip:SurfaceStripCollider={lat1:lat-.00002,lon1:lon,lat2:lat+.00002,lon2:lon,halfWidthM:3,startElevM:2,endElevM:2,kind:'road',roadName:'controlled',roadWidthM:6};
 const disk:SurfaceDiskCollider={centerLat:lat,centerLon:lon,outerRadiusM:4,innerRadiusM:0,elevM:2,kind:'junction',name:'controlled'};
 const roof:BuildingCollider={id:'roof',name:'controlled',ring:[p(-2,-2),p(2,-2),p(0,2)],minLat:lat-.0001,maxLat:lat+.0001,minLon:lon-.0001,maxLon:lon+.0001,baseElevM:0,roofElevM:2};
 const slab={...strip,triangles:[tri],solidThicknessM:.25};
 const roofTri={...roof,roofTriangles:[tri]};
 const diskTri={...disk,triangles:[tri]};
 const direct=[(a:number,b:number)=>deckTriangleElevation([],a,b),(a:number,b:number)=>deckTriangleElevation([tri],a,b),
  (a:number,b:number)=>stripTopElevation(strip,a,b,scale,scale),(a:number,b:number)=>stripTopElevation(slab,a,b,scale,scale),
  (a:number,b:number)=>diskTopElevation(disk,a,b,scale,scale),(a:number,b:number)=>diskTopElevation(diskTri,a,b,scale,scale),
  (a:number,b:number)=>roofSupportAt(roof,a,b),(a:number,b:number)=>roofSupportAt(roofTri,a,b),
  (a:number,b:number)=>roofVolumeTopAt(roof,a,b),(a:number,b:number)=>slabBlocksCamera([],a,b,1.9,.05),
  (a:number,b:number)=>slabBlocksCamera([slab],a,b,1.9,.05),(a:number,b:number)=>ceilingCrossing([],[],a,b,1,3),
  (a:number,b:number)=>ceilingCrossing([slab],[],a,b,1,3)];
 // Invalid coordinates must reject independently of geometry availability.
 for(const fn of direct){
  for(const bad of [NaN,Infinity,-Infinity,91,-91])reject('invalid latitude',()=>fn(bad,lon));
  for(const bad of [NaN,Infinity,-Infinity,181,-181])reject('invalid longitude',()=>fn(lat,bad));
 }
 // Scalar footprint misses must not skip the existing finite ordered interval contract.
 for(const selection of [{minElevM:NaN},{maxElevM:Infinity},{minElevM:3,maxElevM:2}]){
  const [a,b]=p(20,20);
  reject('strip miss interval',()=>stripTopElevation(strip,a,b,scale,scale,selection));
  reject('disk miss interval',()=>diskTopElevation(disk,a,b,scale,scale,selection));
  reject('roof miss interval',()=>roofSupportAt(roof,a,b,selection));
 }
 // Empty and occupied slabs, even non-rising head queries, reject invalid operands.
 for(const strips of [[],[slab]]){
  for(const bad of [NaN,Infinity,-Infinity]){
   reject('camera altitude',()=>slabBlocksCamera(strips,lat,lon,bad,0));
   reject('camera radius',()=>slabBlocksCamera(strips,lat,lon,2,bad));
   reject('from head',()=>ceilingCrossing(strips,[],lat,lon,bad,0));
   reject('to head',()=>ceilingCrossing(strips,[],lat,lon,1,bad));
  }
  reject('negative radius',()=>slabBlocksCamera(strips,lat,lon,2,-1));
 }
 // Preserve positive support, valid no-hit, scalar volume fallback and direction.
 equal('triangle top',()=>deckTriangleElevation([tri],lat,lon),2);
 equal('strip top',()=>stripTopElevation(strip,lat,lon,scale,scale),2);
 equal('disk top',()=>diskTopElevation(disk,lat,lon,scale,scale),2);
 equal('roof top',()=>roofSupportAt(roof,lat,lon),2);
 equal('roof miss',()=>roofSupportAt(roof,...p(20,20)),null);
 equal('roof volume fallback',()=>roofVolumeTopAt(roof,...p(20,20)),2);
 equal('camera occupied',()=>slabBlocksCamera([slab],lat,lon,1.9,.05),true);
 equal('camera clear',()=>slabBlocksCamera([slab],lat,lon,4,.05),false);
 equal('ceiling first underside',()=>ceilingCrossing([slab],[],lat,lon,1,3),1.75);
 equal('descending head',()=>ceilingCrossing([slab],[],lat,lon,3,1),null);
 equal('empty triangle',()=>deckTriangleElevation([],lat,lon),null);
}
console.log('DIRECT_PHYSICAL_QUERY_ADMISSION',JSON.stringify({checks,failures:failures.length,examples:failures.slice(0,12)}));
assert.deepEqual(failures,[],'Direct physical queries must reject invalid operands before lookup');

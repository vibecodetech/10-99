/**
 * File: tests/terrain-boundary-mesh.ts — CPU contour and connectivity regression.
 * Owns synthetic chart samples, mesh edge counts and independent ray checks.
 * Depends on node:assert/strict, three, ../src/types.ts, ../src/planet/
 * {localTerrainFrame,microTerrainGrid,microTerrainGeometry,terrainBoundaryMesh,
 * localTerrainSurface}.ts. Imported by tests/local-terrain-surface.ts.
 * No exports or IO. Deterministic local metres, WGS84, throw on drift or cracks.
 * No WebGL or source survey. R222 implemented. See artifacts/r222-terrain-audit.md
 * and pending CHANGELOG.md. Geometry is disposed after each run.
 */
import assert from 'node:assert/strict';
import {Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {createMicroTerrainGrid} from '../src/planet/microTerrainGrid.ts';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';
import {LocalTerrainSurface} from '../src/planet/localTerrainSurface.ts';
import {rebuildMicroTerrainGeometry,terrainVertex} from '../src/planet/microTerrainGeometry.ts';
import {refineTerrainBoundaries} from '../src/planet/terrainBoundaryMesh.ts';
import type {TerrainSample} from '../src/types.ts';

// A deliberately asymmetric height step moves the unrefined intersection away
// from its actual line. Vary grid scale, latitude and wrapped chart longitude.
for(const software of [true,false])for(const seat of [false,true]){
 const frame=new LocalTerrainFrame(software?17.502:-48,software?-88.187:179.9999);
 const base=createMicroTerrainGrid(software),labels=new Uint8Array(base.getAttribute('position').count);
 const local=new Vector3();
 const distance=(lat:number,lon:number)=>{
  frame.point(lat,lon,0,local);
  return local.x-.413*local.z-1.29;
 };
 // Test dry seating independently of the coastline. The wet bed remains -4 m.
 const sample=(lat:number,lon:number):TerrainSample=>{
  const land=seat||distance(lat,lon)<0;
  return {isLand:land,elevationMeters:land?1:-4,landMask:land?1:-1,
   colorR:.3,colorG:.4,colorB:.2,temperatureC:20,moisture:.5,vegetationDensity:0,
   biome:'grassland',provenance:'procedural-detail'};
 };
 const support=seat?(a:number,b:number)=>distance(a,b)>=0?-.92:null:undefined;
 const dry=rebuildMicroTerrainGeometry(base,frame,sample,support,labels);
 const probe=(x:number,z:number)=>terrainVertex(frame,x,z,sample,support);
 const before=base.index!.array.slice();
 assert.throws(()=>refineTerrainBoundaries(base,frame,labels,dry,()=>{throw Error('probe failed');}),/probe failed/);
 assert.deepEqual(base.index!.array,before);
 const next=refineTerrainBoundaries(base,frame,labels,dry,probe);
 const g=next.geometry,grid=g.getAttribute('aMicroXZ'),indices=g.index!.array;
 const surface=new LocalTerrainSurface(g,frame,next.dry);
 const edges=new Map<number,number>();
 let area=0;
 // A fully conforming interior has two incident faces per edge. Measure
 // oriented area independently to catch flipped faces and holes.
 for(let k=0;k<indices.length;k+=3){
  const a=indices[k],b=indices[k+1],c=indices[k+2];
  const twice=(grid.getX(c)-grid.getX(a))*(grid.getY(b)-grid.getY(a))-
   (grid.getY(c)-grid.getY(a))*(grid.getX(b)-grid.getX(a));
  assert.ok(twice>0,'degenerate or reversed face '+JSON.stringify([a,b,c].map(i=>[i,grid.getX(i),grid.getY(i)])));area+=twice/2;
  for(const [i,j] of [[a,b],[b,c],[c,a]]){
   const key=Math.min(i,j)*grid.count+Math.max(i,j);
   edges.set(key,(edges.get(key)??0)+1);
  }
 }
 assert.ok(Math.abs(area-620*620)<.001);
 for(const [key,count] of edges){
  const i=Math.floor(key/grid.count),j=key%grid.count;
  const outer=(a:number,b:number)=>a===b&&Math.abs(a)===310;
  assert.equal(count,outer(grid.getX(i),grid.getX(j))||outer(grid.getY(i),grid.getY(j))?1:2);
 }
 // Cast through the actual visible triangles along 41 independent transects.
 // Solve for the height midpoint and compare to the analytical crossing.
 const mat=new MeshBasicMaterial(),mesh=new Mesh(g,mat),original=new Mesh(base,mat);
 const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
 function error(target:Mesh,z:number):number{
  const crossing=.413*z+1.29;
  let a=crossing-15,b=crossing+15;
  for(let k=0;k<14;k++){
   const mid=(a+b)/2;ray.ray.origin.set(mid,20,z);
   const hit=ray.intersectObject(target,false)[0];assert.ok(hit);
   if(hit.point.y>(seat?0:-1.5))a=mid;else b=mid;
  }
  return Math.abs((a+b)/2-crossing);
 }
 let raw=0,refined=0;
 for(let i=-20;i<=20;i++){
  const z=i*9.97+.17;
  raw=Math.max(raw,error(original,z));refined=Math.max(refined,error(mesh,z));
  const land=frame.coordinate(.413*z+1.29-.2,z);
  const height=surface.elevation(land.latDeg,land.lonDeg,289,()=>false);
  assert.ok(height!==null&&Math.abs(height-1)<.001);
 }
 assert.ok(raw>.3&&refined<.06);
 console.log('R222 BOUNDARY PASS',JSON.stringify({software,seat,raw,refined,vertices:grid.count,area}));
 g.dispose();base.dispose();mat.dispose();
}

// Three-way land/bed/road contact at a non-grid-aligned junction. Sweep
// several offsets including almost coincident endpoints and seam coordinates.
for(const offset of [0,.0001,.043,1.35]){
 const frame=new LocalTerrainFrame(0,179.999),base=createMicroTerrainGrid(true);
 const labels=new Uint8Array(base.getAttribute('position').count);
 const q=new Vector3();
 const sample=(lat:number,lon:number):TerrainSample=>{
  frame.point(lat,lon,0,q);
  const land=q.x+q.z*.17<offset;
  return {isLand:land,elevationMeters:land?1:-1,landMask:land?1:-1,
   colorR:.3,colorG:.4,colorB:.2,temperatureC:20,moisture:.5,vegetationDensity:0,
   biome:'grassland',provenance:'procedural-detail'};
 };
 const support=(lat:number,lon:number)=>{
  frame.point(lat,lon,0,q);
  return q.z<offset ? .8 : null;
 };
 const dry=rebuildMicroTerrainGeometry(base,frame,sample,support,labels);
 const {geometry:g}=refineTerrainBoundaries(base,frame,labels,dry,(x,z)=>terrainVertex(frame,x,z,sample,support));
 const grid=g.getAttribute('aMicroXZ'),ix=g.index!.array;
 let total=0;
 for(let k=0;k<ix.length;k+=3){
  const a=ix[k],b=ix[k+1],c=ix[k+2];
  const area=((grid.getX(c)-grid.getX(a))*(grid.getY(b)-grid.getY(a))-
    (grid.getY(c)-grid.getY(a))*(grid.getX(b)-grid.getX(a)))/2;
  assert.ok(area>0,'three-way triangle orientation');total+=area;
 }
 assert.ok(Math.abs(total-384400)<.001);
 g.dispose();base.dispose();
}
console.log('R222 THREE-WAY PASS 4 offsets');

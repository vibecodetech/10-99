/**
 * File: tests/road-surface-parity.ts — top quad, mesh ray and collider parity.
 * Tests miter extension, negative outside footprint, both sidewalk sides and
 * registry/drape queries. No claim of surveyed streets or deployed acceptance.
 * Dependencies: three, roadSurfaceTriangles.ts, chunkGeometryUtils.ts,
 * chunkRoadMarkings.ts, worldCollisionSystem.ts. Consumer: validateGeometry.mjs.
 * Local metres, WGS84 degrees. Deterministic assertions; failures fail CI.
 * Knowledge: artifacts/dump-truck.md. Status: execution pending.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createRoadSurfaceProjector,type RoadSurfaceQuad} from '../src/planet/roadSurfaceTriangles.ts';
import {createPosNormUvBuf,pushQuadUV,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {emitContinuousSidewalkRibbon} from '../src/planet/chunkRoadMarkings.ts';
import {WorldCollisionSystem,type SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
const lat=17.4963,lon=-88.1873,my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const project=createRoadSurfaceProjector(lat,lon,my,mx);
const at=(x:number,z:number)=>[lat-z/my,lon+x/mx] as const;
const point=(x:number,y:number,z:number)=>({x,y,z});
const quad:RoadSurfaceQuad=[point(-2,1,0),point(2,1,0),point(9,1.1,10),point(-2,1.1,10)];
const buf=createPosNormUvBuf();const [a,b,c,d]=quad;
pushQuadUV(buf,a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z,d.x,d.y,d.z,0,0,1,1);
const strip=(top:RoadSurfaceQuad):SurfaceStripCollider=>({lat1:lat,lon1:lon,lat2:lat-10/my,lon2:lon,halfWidthM:2,startElevM:1,endElevM:1.1,kind:'road',roadName:'fixture',roadWidthM:4,triangles:project(...top)});
function verify(top:RoadSurfaceQuad,geometry:THREE.BufferGeometry,x:number,z:number,inside:boolean){
  const sys=new WorldCollisionSystem();
  sys.registerChunk({chunkId:'fixture',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,strips:[strip(top)],disks:[],barriers:[],buildings:[],culvertCount:0});
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  mesh.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(new THREE.Vector3(x,20,z),new THREE.Vector3(0,-1,0));
  const hit=ray.intersectObject(mesh)[0];
  const [la,lo]=at(x,z),surface=sys.querySurface(la,lo,2,-2,true);
  const drape=sys.queryInfrastructureSupportElev(la,lo);
  if(inside){
    assert.ok(hit);assert.equal(surface.surfaceKind,'road');
    assert.ok(Math.abs(surface.elevM-hit.point.y)<0.002);
    assert.ok(drape!==null&&Math.abs(drape-surface.elevM)<1e-9);
  }else{
    assert.equal(hit,undefined);assert.equal(drape,null);
    assert.equal(surface.elevM,-2);
  }
  mesh.material.dispose();
}
const geometry=toBufferGeometry(buf)!;
verify(quad,geometry,5,8,true);verify(quad,geometry,-2.1,5,false);geometry.dispose();
// Top-quad return contract from the real sidewalk mesh emitter.
for(const left of [true,false]){
  const side=left?-1:1,b=createPosNormUvBuf();
  const top=emitContinuousSidewalkRibbon(b,point(2*side,1,0),point(3*side,1.2,10),point(4*side,1.18,0),point(6*side,1.38,10),.18,0,1,left);
  const g=toBufferGeometry(b)!;
  verify(top,g,4*side,5,true);verify(top,g,7*side,5,false);g.dispose();
}
console.log('Road miter and both sidewalk top quads: ray/registry/drape parity and negative exterior support');

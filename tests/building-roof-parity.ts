/**
 * File: tests/building-roof-parity.ts — independent roof mesh/support checks.
 * Engineering layer; owns synthetic convex/concave roof fixtures, no world mutation.
 * Depends on three, node:assert/strict, buildingRoofGeometry.ts, chunkGeometryUtils.ts,
 * chunkGeodeticProjection.ts, worldCollisionSystem.ts, constants.ts.
 * Consumer scripts/validateGeometry.mjs. WGS84 degrees, local metres, ASL.
 * Deterministic; verifies real rays, slope elevation, concave void and no phantom
 * support, exact envelope and no automatic roof spawn. Not real-world roof survey.
 * Knowledge world-reconstruction.md/geodesy-physics.md; CHANGELOG.md v0.1.19-alpha.
 * Status CI pending.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {emitBuildingRoof} from '../src/planet/buildingRoofGeometry.ts';
import {createPosNormUvColBuf,toColoredBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {ChunkGeodeticProjection} from '../src/planet/chunkGeodeticProjection.ts';
import {WorldCollisionSystem,type BuildingCollider} from '../src/planet/worldCollisionSystem.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
for(const [lat,lon] of [[17.5,-88.2],[51.5,-.1],[-33,151]]){
 const my=111132,mx=111320*Math.cos(lat*Math.PI/180);
 const geo=(e:number,s:number):[number,number]=>[lat-s/my,lon+e/mx];
 const rect=[{e:0,s:0},{e:0,s:10},{e:10,s:10},{e:10,s:0}];
 const concave=[{e:0,s:0},{e:0,s:10},{e:3,s:10},{e:3,s:3},{e:7,s:3},{e:7,s:10},{e:10,s:10},{e:10,s:0}];
 for(const [ring,flat] of [[rect,false],[concave,false],[rect,true]] as const){
  const buf=createPosNormUvColBuf(),roof=emitBuildingRoof(buf,{ring,eaves:ring,center:{e:5,s:5},flat,baseY:4,peakY:7,lat,lon,my,mx,rgb:[.5,.5,.5]});
  const footprint=ring.map(p=>geo(p.e,p.s));
  const b:BuildingCollider={id:'fixture',name:'fixture',ring:footprint,minLat:lat-10/my,maxLat:lat,minLon:lon,maxLon:lon+10/mx,baseElevM:0,roofElevM:7.01,roofTriangles:roof.triangles};
  const collision=new WorldCollisionSystem();collision.registerChunk({chunkId:'fixture',minLat:lat-1,maxLat:lat+1,minLon:lon-1,maxLon:lon+1,strips:[],disks:[],barriers:[],buildings:[b],culvertCount:0});
  const g=toColoredBufferGeometry(buf);assert.ok(g);
  const projection=new ChunkGeodeticProjection(lat,lon,my,mx);projection.geometry(g);
  const material=new T.MeshBasicMaterial({side:T.DoubleSide}),mesh=new T.Mesh(g,material);mesh.updateMatrixWorld(true);
  const project=(e:number,y:number,s:number)=>{const p=new T.Vector3();projection.point(e,y,s,p);return p;};
  for(const [e,s] of [[1,1],[1,6],[5,1],[5,5],[9,9],[11,5]]){
   const [la,lo]=geo(e,s),top=project(e,10,s),bottom=project(e,0,s);
   const hit=new T.Raycaster(top,bottom.clone().sub(top).normalize()).intersectObject(mesh)[0];
   const support=collision.querySurface(la,lo,10,0);
   if(!hit){assert.equal(support.surfaceKind,'terrain');continue;}
   assert.equal(support.surfaceKind,'building_roof');
   const localY=support.elevM-(e*e+s*s)/(2*WGS84_MEAN_RADIUS);
   assert.ok(hit.point.distanceTo(project(e,localY,s))<.015);
   assert.equal(collision.querySpawnSurface(la,lo,0).surfaceKind,'terrain');
   if(ring===rect&&!flat&&e===1&&s===1){
    assert.ok(localY<5,'phantom apex support');
    assert.equal(collision.isCameraObstructed(la,lo,6.5,.1),false);
   }
  }
  if(ring===concave){
   assert.ok(roof.note.includes('bounded flat proxy'));const [la,lo]=geo(5,5);assert.equal(collision.querySurface(la,lo,10,0).surfaceKind,'terrain');
   // The former floating flat fallback left this lateral ray unobstructed.
   const a=project(-1,5.5,5),b=project(1,5.5,5);
   assert.ok(new T.Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b)).intersectObject(mesh).length>0,'roof-to-wall gap');
   // Closure faces must not enter the upward support triangle list.
   assert.ok(roof.triangles.every(t=>t.every(v=>v[2]>=7)));
  }
  g.dispose();material.dispose();
 }
}
console.log('Footprint-constrained roof and independent physical support parity PASS');

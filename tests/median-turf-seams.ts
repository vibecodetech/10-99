/**
 * File: tests/median-turf-seams.ts — reciprocal landscape seam coverage.
 * Node assert/Three.js; consumer scripts/validateGeometry.mjs.
 * Depends on medianEndCaps.ts, legacy/legacyMedianGeometry.ts, medianTaperProfile.ts,
 * chunkGeometryUtils.ts, roadSurfaceTriangles.ts, pedestrianDeckSupport.ts.
 * Local metre geometry / WGS84 degrees; independent mesh rays and support
 * probes; no source data changes, browser profiling, or surveyed claims.
 * Tests narrowed shared sections between two landscaped profiles and a
 * genuine bare neighbor. Knowledge recording-audit-register.md; v0.1.99.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {markExposedMedianEnds} from '../src/planet/medianEndCaps.ts';
import {emitMedianGeometry} from './legacy/legacyMedianGeometry.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import type {MedianStripSpec} from '../src/planet/chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
const my=111132,mx=111320,mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const station=(t:number)=>({opponentId:'opposite',station:t,e:t*10,s:0,side:1 as const,nx:0,nz:1});
const span=(a:number,b:number,z:number,w:number):MedianStripSpec=>({roadId:'owner',roadName:'Fixture Median',ax:a,az:z,bx:b,bz:z,lat1:-z/my,lon1:a/mx,lat2:-z/my,lon2:b/mx,widthM:w,yStart:1,yEnd:1,aslStart:1,aslEnd:1,startStation:station(a/10),endStation:station(b/10)});
function build(ms:MedianStripSpec[]){
 const c=createPosNormUvBuf(),t=createPosNormUvBuf(),s:SurfaceStripCollider[]=[];
 for(const m of ms)emitMedianGeometry(m,c,t,s,createRoadSurfaceProjector(0,0,my,mx));
 return {meshes:[c,t].filter(b=>b.pos.length).map(b=>new T.Mesh(toBufferGeometry(b)!,mat)),support:s};
}
let probes=0;
function check(v:ReturnType<typeof build>,x:number,z:number,expected:number){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObjects(v.meshes).find(h=>h.face&&h.face.normal.y>.5);
 const h=Math.max(...v.support.map(s=>deckTriangleElevation(s.triangles??[],-z/my,x/mx)??-Infinity));
 assert.ok(hit,'missing top '+x+','+z);assert.ok(Math.abs(hit.point.y-expected)<.001,'material height '+x+','+z+' '+hit.point.y);
 assert.ok(Math.abs(h-hit.point.y)<.001,'support parity');probes++;
}
for(const shift of [1.2,-1.2]){
 // Both profiles are wide, but their shared section is only 1.3m.
 const pair=markExposedMedianEnds([span(0,10,0,2.5),span(10,20,shift,2.5)]);
 assert.equal(pair[0].endJoin,pair[1].startJoin);assert.ok(pair[0].endJoin);
 assert.ok(Math.abs(pair[0].endJoin.widthM-1.3)<1e-8);
 assert.equal(pair[0].endTurfJoin,true);assert.equal(pair[1].startTurfJoin,true);
 const old=build(pair.map(m=>({...m,startTurfJoin:undefined,endTurfJoin:undefined}))),next=build(pair);
 // Former width-only test falsely capped two landscaped sections.
 check(old,9.98,shift/2,1.10);check(old,10.02,shift/2,1.10);
 for(const x of [9.8,9.95,9.98,10.02,10.05,10.2])check(next,x,shift/2,1.15);
 for(const mesh of [...old.meshes,...next.meshes])mesh.geometry.dispose();
 // A genuine narrow/bare endpoint still terminates its neighbor's turf.
 const bare=markExposedMedianEnds([span(0,10,0,2.5),span(10,20,0,1.3)]);
 assert.equal(bare[0].endTurfJoin,false);assert.equal(bare[1].startTurfJoin,false);
 const v=build(bare);check(v,5,0,1.15);check(v,9.98,0,1.10);check(v,10.02,0,1.10);
 for(const mesh of v.meshes)mesh.geometry.dispose();
}
mat.dispose();
console.log('Reciprocal median turf seams: '+probes+' independent mesh/support probes, bare-neighbor controls PASS');

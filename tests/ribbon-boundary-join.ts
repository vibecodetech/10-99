/**
 * File: tests/ribbon-boundary-join.ts — common ribbon seam and mesh parity.
 * Engineering fixture; node assert, three, ribbonBoundaryJoin.ts, medianEndCaps.ts,
 * legacy/legacyMedianGeometry.ts, roadSurfaceTriangles.ts, chunkGeometryUtils.ts,
 * pedestrianDeckSupport.ts. Consumer validateGeometry.mjs.
 * Metres/WGS84; deterministic synthetic bend and separated/ambiguous controls.
 * No browser or real-world survey. Knowledge world-reconstruction.md; v0.1.60.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {planRibbonBoundaryJoin,ribbonJoinEdge} from '../src/planet/ribbonBoundaryJoin.ts';
import {markExposedMedianEnds} from '../src/planet/medianEndCaps.ts';
import {emitMedianGeometry} from './legacy/legacyMedianGeometry.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import type {MedianStripSpec} from '../src/planet/chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
const my=111132,mx=111320;
const a:MedianStripSpec={roadId:'r',roadName:'Fixture Median',ax:0,az:0,bx:0,bz:10,lat1:0,lon1:0,lat2:-10/my,lon2:0,widthM:2,yStart:1,yEnd:1.2,aslStart:1,aslEnd:1.2};
const b:MedianStripSpec={...a,ax:0,az:10,bx:5,bz:20,lat1:-10/my,lat2:-20/my,lon2:5/mx,widthM:2.4,yStart:1.2,yEnd:1.5,aslStart:1.2,aslEnd:1.5};
const [l,r]=markExposedMedianEnds([a,b]);
assert.ok(l.endJoin);assert.equal(l.endJoin,r.startJoin);assert.equal(l.roundEnd,false);assert.equal(r.roundStart,false);
const j=l.endJoin;assert.equal(j.widthM,2);
const q=ribbonJoinEdge(j,1,0,.1),w=ribbonJoinEdge(j,-1,0,.1);
assert.ok(Math.abs(Math.hypot(q.x-w.x,q.z-w.z)-2)<1e-9);
// Both actual emitted meshes must contain both common seam vertices.
const project=createRoadSurfaceProjector(0,0,my,mx),parts=[l,r].map(m=>{
 const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
 emitMedianGeometry(m,curb,turf,strips,project);return {curb,turf,strips};
});
const contains=(pos:number[],p:{x:number;y:number;z:number})=>pos.some((x,i)=>i%3===0&&Math.hypot(x-p.x,pos[i+1]-p.y,pos[i+2]-p.z)<1e-8);
for(const p of parts){
 assert.ok(contains(p.curb.pos,q)&&contains(p.curb.pos,w));
 assert.ok(contains(p.turf.pos,ribbonJoinEdge(j,1,.21,.15)));
 assert.ok(contains(p.turf.pos,ribbonJoinEdge(j,-1,.21,.15)));
}
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const meshes=parts.flatMap(p=>[p.curb,p.turf].map(buf=>new T.Mesh(toBufferGeometry(buf)!,mat)));
const triangles=parts.flatMap(p=>p.strips.flatMap(s=>s.triangles??[]));
// Probe both sides of the seam and near its edges, not only centerline.
for(const t of [-.5,-.05,0,.05,.5])for(const f of [-.8,-.4,0,.4,.8]){
 const x=j.x+j.nx*f-j.nz*t,z=j.z+j.nz*f+j.nx*t;
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObjects(meshes).find(h=>h.face&&h.face.normal.y>.5);
 const y=deckTriangleElevation(triangles,-z/my,x/mx);
 assert.ok(hit&&y!==null,'missing seam support '+t+','+f);
 // deckTriangleElevation returns the first containing surface; at the
 // layered turf choose the highest individual collider's exact triangle.
 const highest=Math.max(...parts.flatMap(p=>p.strips.map(s=>deckTriangleElevation(s.triangles??[],-z/my,x/mx)??-Infinity)));
 assert.ok(Math.abs(highest-hit.point.y)<.001);
}
for(const m of meshes)m.geometry.dispose();mat.dispose();
for(const changed of [{...b,az:10.1},{...b,yStart:1.3},{...b,roadId:'other'},{...b,bx:10,bz:10}]){
 const pair=markExposedMedianEnds([a,changed]);assert.equal(pair[0].endJoin,undefined);assert.equal(pair[0].roundEnd,true);
}
assert.equal(markExposedMedianEnds([a,b,{...b,bx:6}])[0].endJoin,undefined);
assert.throws(()=>planRibbonBoundaryJoin({x:0,y:0,z:0,ux:1,uz:0,widthM:NaN},{x:0,y:0,z:0,ux:1,uz:0,widthM:2}));
console.log('Shared finite curved ribbon seam, actual curb/turf vertices, 25 mesh support probes and negative join controls PASS');

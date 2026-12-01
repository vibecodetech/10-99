/**
 * File: tests/complex-divider-polygons.ts — finite nonconvex divider residual.
 * Engineering fixture; node fs/assert, three, medianVehicleOpenings.ts,
 * medianEndCaps.ts, legacy/legacyMedianGeometry.ts, polygonResidualBoundary.ts,
 * medianPolygonMesh.ts, roadSurfaceTriangles.ts, chunkGeometryUtils.ts,
 * pedestrianDeckSupport.ts, chunkCorridorTopology.ts, localWgs84Metric.ts.
 * Consumer validateGeometry.mjs. Metres/WGS84, controlled flat grade.
 * Positive/negative actual mesh and support probes for deep side notch,
 * retained shoulder, true transverse opening and landscaped curb inset.
 * Explicit boundary T-junction cancellation and archived production diagnostics.
 * v0.1.91 independent concave outline/duplicate clip area and ray controls.
 * v0.1.92 bounded repeated/disjoint clip stress, explicit overflow and safe
 * fallback mesh/support. v0.1.93 sub-millimetre geographic support and
 * collapsed Float32 controls. Existing archive regression gate unchanged.
 * No survey, browser acceptance, or persistent source modification.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.90 candidate.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {cutMedianVehicleOpenings} from '../src/planet/medianVehicleOpenings.ts';
import {markExposedMedianEnds} from '../src/planet/medianEndCaps.ts';
import {emitMedianGeometry} from './legacy/legacyMedianGeometry.ts';
import {emitClippedMedianPolygon} from '../src/planet/medianPolygonMesh.ts';
import {subtractConvexPolygon,signedPolygonArea} from '../src/planet/finitePolygonDifference.ts';
import {boundedResidualFaces,MedianPolygonBudget,PolygonBudgetExceeded,polygonBounds} from '../src/planet/medianPolygonBudget.ts';
import {conservativeMedianPolygonSpans} from '../src/planet/medianPolygonFallback.ts';
import {residualBoundaryEdges} from '../src/planet/polygonResidualBoundary.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {resolveChunkCorridorTopology} from './legacy/legacyCorridorTopology.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {MedianStripSpec,ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

const my=111132,mx=111320,metric={metersPerLat:my,metersPerLon:mx},context={junctions:new Map(),landings:new Map(),metric};
function road(id:string,points:[number,number][],width:number):ResolvedRoadCorridor{
 const coords=points.map(([x,z]):[number,number]=>[-z/my,x/mx]),n=points.length-1;
 return {road:{id,name:id,highway:'primary',surface:'concrete',width,bridge:false,coords},
  pts:points.map(([e,s],i)=>({e,s,y:1,rawElev:1,curveDrop:0,lat:coords[i][0],lon:coords[i][1],key:id+i,overCanal:false})),
  width,halfW:width/2,layerY:.14,isFootway:false,isMajor:true,isResidential:false,roundabout:null,
  leftEdgeMode:Array(n).fill('none'),rightEdgeMode:Array(n).fill('none'),leftSidewalkBreaks:Array.from({length:n},()=>[]),rightSidewalkBreaks:Array.from({length:n},()=>[]),
  segIsCulvert:Array(n).fill(false),segInRoundaboutZone:Array(n).fill(false)};
}
const station=(t:number)=>({opponentId:'paired',station:t,e:t*40,s:-5,side:1 as const,nx:0,nz:1});
const m:MedianStripSpec={roadId:'owner',roadName:'Fixture Median',ax:0,az:0,bx:40,bz:0,lat1:0,lon1:0,lat2:0,lon2:40/mx,
 widthM:8,taper:{startWidthM:4,endWidthM:8,nx:0,nz:1},wideningDivider:true,yStart:1.26,yEnd:1.26,aslStart:1.26,aslEnd:1.26,startStation:station(0),endStation:station(1)};
const side=road('paired',[[10,3],[20,3]],3);
const legacy=cutMedianVehicleOpenings([m],[side]);
assert.ok(legacy.length>=2);
const planned=cutMedianVehicleOpenings([m],[side],context);
assert.equal(planned.length,1);assert.ok(planned[0].polygonClips?.length);
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
function built(ms:MedianStripSpec[]){
 const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
 for(const v of markExposedMedianEnds(ms))emitMedianGeometry(v,curb,turf,strips,createRoadSurfaceProjector(0,0,my,mx));
 const meshes=[curb,turf].filter(v=>v.pos.length).map(v=>new T.Mesh(toBufferGeometry(v)!,mat));
 return {meshes,strips};
}
const v=built(planned),old=built(legacy);
const probe=(v:ReturnType<typeof built>,x:number,z:number,expected:boolean)=>{
 const hit=new T.Raycaster(new T.Vector3(x,20,z),new T.Vector3(0,-1,0)).intersectObjects(v.meshes).find(h=>h.face&&h.face.normal.y>.5);
 const h=Math.max(...v.strips.map(s=>deckTriangleElevation(s.triangles??[],-z/my,x/mx)??-Infinity));
 assert.equal(!!hit,expected,'mesh '+x+','+z);assert.equal(Number.isFinite(h),expected,'support '+x+','+z);
 if(hit)assert.ok(Math.abs(hit.point.y-h)<.001);
};
// Deep nonconvex notch: keep the safe opposite shoulder and center even
// though the old full-width cut removed the whole longitudinal section.
for(const x of [11,15,19]){
 probe(old,x,0,false);probe(v,x,0,true);probe(v,x,-1.5,true);
 probe(v,x,2,false);probe(v,x,1.4,true);probe(v,x,5,false);
}
probe(v,8,2,true);probe(v,24,2.5,true);
// Turf remains inset beside the new road-facing perimeter, not over it.
assert.equal(deckTriangleElevation(v.strips[1].triangles!,-1.4/my,15/mx),null);
assert.ok(deckTriangleElevation(v.strips[1].triangles!,0,15/mx)!==null);
// An actual transverse street must cut the entire divider, not fill it.
const cross=road('cross',[[28,-10],[28,10]],3);
const opened=built(cutMedianVehicleOpenings([m],[side,cross],context));
for(const z of [-2,0,2])probe(opened,28,z,false);
probe(opened,24,0,true);probe(opened,34,0,true);
// Internal edge cancellation must handle a T-junction, not leave an
// artificial vertical curb wall across the middle of a continuous island.
const p=(x:number,z:number)=>({x,z,y:1});
const edges=residualBoundaryEdges([[p(0,0),p(0,2),p(2,2),p(2,0)],[p(2,0),p(2,1),p(4,1),p(4,0)],[p(2,1),p(2,2),p(4,2),p(4,1)]]);
assert.ok(edges.every(([a,b])=>!(Math.abs(a.x-2)<1e-8&&Math.abs(b.x-2)<1e-8)));
assert.ok(Math.abs(edges.reduce((s,[a,b])=>s+Math.hypot(b.x-a.x,b.z-a.z),0)-12)<1e-6);
// Numerical line-bin boundary: two source faces differ by 0.02 micrometres,
// but the previous rounded-offset key separated them. No artificial curb.
const xl=2.00000049,xr=2.00000051;
const almost=[ [p(0,0),p(0,2),p(xl,2),p(xl,0)], [p(xr,0),p(xr,2),p(4,2),p(4,0)] ];
const numerical=residualBoundaryEdges(almost);
assert.ok(numerical.every(([a,b])=>!(Math.abs(a.x-2)<1e-5&&Math.abs(b.x-2)<1e-5)),'numerical seam must not create transverse curb');
assert.ok(Math.abs(numerical.reduce((s,[a,b])=>s+Math.hypot(b.x-a.x,b.z-a.z),0)-12)<1e-5);
// Real 1cm opening must retain both physical ends, never be filled.
const genuine=residualBoundaryEdges([almost[0],[p(2.01,0),p(2.01,2),p(4,2),p(4,0)]]);
assert.equal(genuine.filter(([a,b])=>Math.abs(a.x-b.x)<1e-8&&a.x>1.99&&a.x<2.02).length,2);
// A concave L outline cannot be filled by a center fan. A repeated clip
// vertex must not duplicate faces. Independent analytical residual area: 12-1=11m².
const outline=[p(0,0),p(4,0),p(4,2),p(2,2),p(2,4),p(0,4)];
const duplicateClip=[p(.5,.5),p(1.5,.5),p(1.5,.5),p(1.5,1.5),p(.5,1.5),p(.5,.5)];
const square=[p(0,0),p(4,0),p(4,4),p(0,4)];
const residual=subtractConvexPolygon(square,duplicateClip);
assert.ok(Math.abs(residual.reduce((s,v)=>s+Math.abs(signedPolygonArea(v)),0)-15)<1e-8);
assert.deepEqual(subtractConvexPolygon(square,[p(4,1),p(5,1),p(5,3),p(4,3)]),[square]);
const concaveBuf=createPosNormUvBuf();
const concaveTriangles=emitClippedMedianPolygon(concaveBuf,outline,[duplicateClip],0,.24,[],createRoadSurfaceProjector(0,0,my,mx));
const concaveGeometry=toBufferGeometry(concaveBuf)!;
const pos=concaveGeometry.getAttribute('position'),norm=concaveGeometry.getAttribute('normal');
let area=0;
for(let i=0;i<pos.count;i+=3){if(norm.getY(i)>.5)area+=Math.abs((pos.getX(i+1)-pos.getX(i))*(pos.getZ(i+2)-pos.getZ(i))-(pos.getZ(i+1)-pos.getZ(i))*(pos.getX(i+2)-pos.getX(i)))/2;}
assert.ok(Math.abs(area-11)<1e-5,'concave residual area '+area);
const concaveMesh=new T.Mesh(concaveGeometry,mat);
for(const [x,z,expected] of [[1,1,false],[3,3,false],[3,1,true],[1,3,true],[1.8,1.8,true]] as const){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(concaveMesh).find(h=>h.face&&h.face.normal.y>.5);
 const support=deckTriangleElevation(concaveTriangles,-z/my,x/mx);
 assert.equal(!!hit,expected);assert.equal(support!==null,expected);
 if(hit&&support!==null)assert.ok(Math.abs(hit.point.y-support)<.001);
}
concaveGeometry.dispose();
// A real projected triangle with area below the previous fixed 1e-16
// degree² cutoff still has a visible, well-conditioned physical surface.
const tiny=[p(100,100),p(100.001,100),p(100,100.001)];
const tinyProject=createRoadSurfaceProjector(17.5043,-88.1964,my,mx);
const tinyBuf=createPosNormUvBuf(),tinySupport=emitClippedMedianPolygon(tinyBuf,tiny,[],0,.24,[],tinyProject);
assert.equal(tinySupport.length,1);
const tv=tinySupport[0],la=(tv[0][0]+tv[1][0]+tv[2][0])/3,lo=(tv[0][1]+tv[1][1]+tv[2][1])/3;
const th=deckTriangleElevation(tinySupport,la,lo);assert.ok(th!==null);
const tinyGeometry=toBufferGeometry(tinyBuf)!;
const tinyMesh=new T.Mesh(tinyGeometry,mat);
const tx=(lo+88.1964)*mx,tz=(17.5043-la)*my;
assert.ok(new T.Raycaster(new T.Vector3(tx,10,tz),new T.Vector3(0,-1,0)).intersectObject(tinyMesh).some(h=>h.face&&h.face.normal.y>.5));
assert.equal(deckTriangleElevation(tinySupport,la+.01,lo),null);
assert.equal(deckTriangleElevation([[tv[0],tv[0],tv[0]]],la,lo),null);
tinyGeometry.dispose();
// A finite double-precision face can collapse at a far local Float32
// origin. It must not register physical support absent from the GPU mesh.
const collapsed=createPosNormUvBuf();
assert.equal(emitClippedMedianPolygon(collapsed,[p(10000,10000),p(10000.0001,10000),p(10000,10000.0001)],[],0,.24,[],tinyProject).length,0);
// Repeated clips must not repeatedly subdivide safe faces. Hundreds of
// irrelevant rings must not increase the residual area or face count.
const obstacle={ring:duplicateClip,bounds:polygonBounds(duplicateClip)};
const far=[p(100,100),p(101,100),p(101,101),p(100,101)];
const many=Array.from({length:256},()=>[obstacle,{ring:far,bounds:polygonBounds(far)}]).flat();
const bounded=boundedResidualFaces(square,many,new MedianPolygonBudget());
assert.ok(bounded.length<=4);assert.ok(Math.abs(bounded.reduce((s,r)=>s+Math.abs(signedPolygonArea(r)),0)-15)<1e-8);
assert.throws(()=>boundedResidualFaces(square,[obstacle],new MedianPolygonBudget(1)),PolygonBudgetExceeded);
// Budget fallback remains inside the original footprint and never restores
// the removed full-width crossing. Both material layers use those spans.
const safe=conservativeMedianPolygonSpans(openedSource());
function openedSource(){return cutMedianVehicleOpenings([m],[side,cross],context)[0];}
assert.ok(safe.length>=2);assert.ok(safe.every(s=>!s.polygonClips&&!s.startJoin&&!s.endJoin));
const fallbackBuilt=built(safe);probe(fallbackBuilt,28,0,false);probe(fallbackBuilt,2,0,true);probe(fallbackBuilt,38,0,true);
for(const mesh of fallbackBuilt.meshes)mesh.geometry.dispose();
for(const q of [v,old,opened])for(const mesh of q.meshes)mesh.geometry.dispose();
// Production topology using the actual owner-route archive. Log locations
// and count nonempty emitted residuals; never call these surveyed shapes.
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const lat=17.5077,lon=-88.1972,q=localWgs84Metric(lat);
const top=resolveChunkCorridorTopology(pack.bz_r90_c57,lat,lon,q.metersPerLat,q.metersPerLon,{sampleElevation:()=>2});
const complex=top.medians.filter(m=>m.polygonClips?.length);
const records:object[]=[];
for(const m of complex){
 const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
 emitMedianGeometry(m,curb,turf,strips,createRoadSurfaceProjector(lat,lon,q.metersPerLat,q.metersPerLon));
 if(curb.pos.length)records.push({roadId:m.roadId,lat:m.lat1,lon:m.lon1,clips:m.polygonClips!.length,topTriangles:strips.reduce((s,v)=>s+(v.triangles?.length??0),0)});
}
assert.ok(records.length>0,'actual archive must exercise nonempty complex divider polygon emission');
console.log('Archived complex divider residuals '+JSON.stringify({candidates:complex.length,nonempty:records.length,inspection:records.slice(0,12)}));
mat.dispose();
console.log('Complex divider polygon difference: independent mesh/support notch and crossing probes, curb inset, T-junction boundary PASS');

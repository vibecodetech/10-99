/**
 * File: tests/ordinary-divider-polygons.ts — ordinary median residual coverage.
 * Node assert, Three.js, medianVehicleOpenings.ts, medianEndCaps.ts,
 * legacy/legacyMedianGeometry.ts, roadSurfaceTriangles.ts, pedestrianDeckSupport.ts,
 * chunkGeometryUtils.ts, corridor and collision types. Consumer validateGeometry.mjs.
 * Local metres/WGS84; deterministic flat fixture; no source changes or survey.
 * Independent ray/support probes on both sides of narrow concrete and grass.
 * Shallow fit, unrelated, centerline, transverse and provenance controls.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.94 candidate.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {cutMedianVehicleOpenings} from '../src/planet/medianVehicleOpenings.ts';
import {markExposedMedianEnds} from '../src/planet/medianEndCaps.ts';
import {emitMedianGeometry} from './legacy/legacyMedianGeometry.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import type {MedianStripSpec,ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
const my=111132,mx=111320,metric={metersPerLat:my,metersPerLon:mx},context={junctions:new Map(),landings:new Map(),metric};
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
function road(id:string,points:[number,number][],width:number):ResolvedRoadCorridor{
 const coords=points.map(([x,z]):[number,number]=>[-z/my,x/mx]),n=points.length-1;
 return {road:{id,name:id,ref:'',highway:'primary',surface:'concrete',width,bridge:false,coords},
  pts:points.map(([e,s],i)=>({e,s,y:1,rawElev:1,curveDrop:0,lat:coords[i][0],lon:coords[i][1],key:id+i,overCanal:false})),
  width,halfW:width/2,layerY:.14,isFootway:false,isMajor:true,isResidential:false,roundabout:null,
  leftEdgeMode:Array(n).fill('none'),rightEdgeMode:Array(n).fill('none'),leftSidewalkBreaks:Array.from({length:n},()=>[]),rightSidewalkBreaks:Array.from({length:n},()=>[]),
  segIsCulvert:Array(n).fill(false),segInRoundaboutZone:Array(n).fill(false)};
}
function build(ms:MedianStripSpec[]){
 const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
 for(const m of markExposedMedianEnds(ms))emitMedianGeometry(m,curb,turf,strips,createRoadSurfaceProjector(0,0,my,mx));
 return {meshes:[curb,turf].filter(v=>v.pos.length).map(v=>new T.Mesh(toBufferGeometry(v)!,mat)),strips};
}
let probes=0;
function probe(v:ReturnType<typeof build>,x:number,z:number,expected:boolean){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObjects(v.meshes).find(h=>h.face&&h.face.normal.y>.5);
 const h=Math.max(...v.strips.map(s=>deckTriangleElevation(s.triangles??[],-z/my,x/mx)??-Infinity));
 assert.equal(!!hit,expected,'mesh '+x+','+z);assert.equal(Number.isFinite(h),expected,'support '+x+','+z);
 if(hit)assert.ok(Math.abs(hit.point.y-h)<.001);probes++;
}
for(const width of [1.6,4])for(const side of [-1,1] as const){
 const station=(t:number)=>({opponentId:'paired',station:t,e:t*30,s:-side*5,side,nx:0,nz:1});
 const m:MedianStripSpec={roadId:'owner',roadName:'Ordinary divider',ax:0,az:0,bx:30,bz:0,lat1:0,lon1:0,lat2:0,lon2:30/mx,widthM:width,yStart:1.26,yEnd:1.26,aslStart:1.26,aslEnd:1.26,startStation:station(0),endStation:station(1)};
 const edge=width/2-.6;
 // Deep intrusion exceeds the 0.5m fit but remains entirely on one side.
 const sideRoad=road('paired',[[10,side*(edge+1)],[20,side*(edge+1)]],2);
 const old=cutMedianVehicleOpenings([m],[sideRoad]);
 assert.equal(old.length,2);
 const next=cutMedianVehicleOpenings([m],[sideRoad],context);
 assert.equal(next.length,1);assert.ok(next[0].polygonClips?.length);
 assert.equal(next[0].widthM,width);assert.equal(next[0].startStation,m.startStation);assert.equal(next[0].endStation,m.endStation);
 const before=build(old),after=build(next);
 for(const x of [11,15,19]){
  probe(before,x,0,false);probe(after,x,0,true);probe(after,x,-side*(width/2-.1),true);
  probe(after,x,side*(edge-.05),true);probe(after,x,side*(edge+.05),false);probe(after,x,-side*(width/2+.05),false);
 }
 // Non-conflicting tails keep original width; grass clears the new curb.
 for(const x of [5,25])probe(after,x,side*(width/2-.1),true);
 assert.equal(after.meshes.length,width>=1.65?2:1);
 if(width>=1.65){
  assert.ok(deckTriangleElevation(after.strips[1].triangles!,0,15/mx)!==null);
  assert.equal(deckTriangleElevation(after.strips[1].triangles!,-side*(edge-.05)/my,15/mx),null);
 }
 for(const v of [before,after])for(const mesh of v.meshes)mesh.geometry.dispose();
 // Preserve the existing bounded fit and conservative opening controls.
 const shallow=road('paired',[[10,side*(width/2+.9)],[20,side*(width/2+.9)]],2);
 const fit=cutMedianVehicleOpenings([m],[shallow],context);
 assert.equal(fit.length,1);assert.ok(!fit[0].polygonClips&&fit[0].widthM<width);
 const unrelated=road('unrelated',[[10,side*(edge+1)],[20,side*(edge+1)]],2);
 const middle=road('paired',[[10,0],[20,0]],2);
 const crossing=road('cross',[[15,-10],[15,10]],2);
 for(const [source,roads] of [[m,[unrelated]],[m,[middle]],[m,[sideRoad,crossing]],[{...m,startStation:undefined},[sideRoad]]] as const){
  const cut=cutMedianVehicleOpenings([source],roads,context);
  assert.ok(cut.length>=2&&cut.every(v=>!v.polygonClips));
  const v=build(cut);probe(v,15,0,false);
  for(const mesh of v.meshes)mesh.geometry.dispose();
 }
}
mat.dispose();
console.log('Ordinary divider polygons: '+probes+' independent concrete/grass mesh/support probes and opening controls PASS');

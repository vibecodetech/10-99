/**
 * File: tests/paired-median-edge-fit.ts — finite side overlap continuity.
 * Engineering fixtures: node assert/fs, three, medianPairedEdgeFit.ts,
 * medianVehicleOpenings.ts, medianEndCaps.ts, legacy/legacyMedianGeometry.ts,
 * roadSurfaceTriangles.ts, pedestrianDeckSupport.ts, chunkGeometryUtils.ts,
 * chunkCorridorTypes.ts, chunkCorridorTopology.ts, localWgs84Metric.ts.
 * Consumer validateGeometry.mjs. Local metres/WGS84, flat DEM fixture.
 * Verify actual paired-side overlap retains longitudinal coverage; unrelated
 * and transverse roads preserve cuts. Independent mesh and support probes
 * for narrow concrete and landscaped widths; actual archive comparison.
 * No survey, browser acceptance or persistent data changes.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.88 candidate.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {cutMedianVehicleOpenings} from '../src/planet/medianVehicleOpenings.ts';
import {markExposedMedianEnds} from '../src/planet/medianEndCaps.ts';
import {emitMedianGeometry} from './legacy/legacyMedianGeometry.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {resolveChunkCorridorTopology} from './legacy/legacyCorridorTopology.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {MedianStripSpec,ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

const my=111132,mx=111320,metric={metersPerLat:my,metersPerLon:mx};
const context={junctions:new Map(),landings:new Map(),metric};
function road(id:string,points:[number,number][],width:number):ResolvedRoadCorridor{
 const coords=points.map(([x,z]):[number,number]=>[-z/my,x/mx]),n=points.length-1;
 return {road:{id,name:id,ref:'',highway:'primary',surface:'concrete',width,bridge:false,coords},
  pts:points.map(([e,s],i)=>({e,s,y:1,rawElev:1,curveDrop:0,lat:coords[i][0],lon:coords[i][1],key:id+i,overCanal:false})),
  width,halfW:width/2,layerY:.14,isFootway:false,isMajor:true,isResidential:false,roundabout:null,
  leftEdgeMode:Array(n).fill('none'),rightEdgeMode:Array(n).fill('none'),leftSidewalkBreaks:Array.from({length:n},()=>[]),rightSidewalkBreaks:Array.from({length:n},()=>[]),
  segIsCulvert:Array(n).fill(false),segInRoundaboutZone:Array(n).fill(false)};
}
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
for(const width of [1.2,4]){
 const station=(t:number)=>({opponentId:'paired',station:t,e:t*20,s:-3,side:1 as const,nx:0,nz:1});
 const m:MedianStripSpec={roadId:'owner',roadName:'Median',ax:0,az:0,bx:20,bz:0,lat1:0,lon1:0,lat2:0,lon2:20/mx,widthM:width,yStart:1.26,yEnd:1.26,aslStart:1.26,aslEnd:1.26,startStation:station(0),endStation:station(1)};
 const edge=width/2-.1;
 // A short section of the actual defining carriageway intersects only
 // 10cm of the median's edge; the old policy removes its full width.
 const side=road('paired',[[7,edge+1],[13,edge+1]],2);
 const old=cutMedianVehicleOpenings([m],[side]);
 assert.equal(old.length,2);
 const next=cutMedianVehicleOpenings([m],[side],context);
 assert.equal(next.length,1);assert.equal(next[0].ax,0);assert.equal(next[0].bx,20);
 assert.ok(next[0].widthM<width&&next[0].widthM>width-.2);
 assert.equal(next[0].startStation,m.startStation);assert.equal(next[0].endStation,m.endStation);
 const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
 for(const v of markExposedMedianEnds(next))emitMedianGeometry(v,curb,turf,strips,createRoadSurfaceProjector(0,0,my,mx));
 const meshes=[curb,turf].filter(v=>v.pos.length).map(v=>new T.Mesh(toBufferGeometry(v)!,mat));
 // Missing old center section is present in BOTH concrete and grass
 // cases; the actual road-side overlap must not have median support.
 for(const x of [5,8,10,12,15])for(const [z,expected] of [[0,true],[edge-.05,true],[edge+.03,false]] as const){
  const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObjects(meshes).find(h=>h.face&&h.face.normal.y>.5);
  const h=Math.max(...strips.map(s=>deckTriangleElevation(s.triangles??[],-z/my,x/mx)??-Infinity));
  assert.equal(!!hit,expected);assert.equal(Number.isFinite(h),expected);
  if(hit)assert.ok(Math.abs(hit.point.y-h)<.001);
 }
 if(width===4)assert.ok(turf.pos.length);
 for(const mesh of meshes)mesh.geometry.dispose();
 assert.equal(cutMedianVehicleOpenings([m],[{...side,road:{...side.road,id:'unrelated'}}],context).length,2);
 const crossing=road('cross',[[10,-10],[10,10]],3);
 assert.equal(cutMedianVehicleOpenings([m],[side,crossing],context).length,2);
 const middle=road('paired',[[7,0],[13,0]],2);
 assert.equal(cutMedianVehicleOpenings([m],[middle],context).length,2);
}
// Real source archive: report retained wide and narrow median counts and
// area, not an assertion of complete coverage of the owner's screenshot.
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const lat=17.5077,lon=-88.1972,q=localWgs84Metric(lat);
const top=resolveChunkCorridorTopology(pack.bz_r90_c57,lat,lon,q.metersPerLat,q.metersPerLon,{sampleElevation:()=>2});
const near=top.medians.filter(m=>Math.hypot(m.ax,m.az)<180);
console.log('Archived median continuity diagnostics '+JSON.stringify({segments:near.length,joined:near.filter(m=>m.startJoin||m.endJoin).length,exposedEnds:near.reduce((n,m)=>n+Number(m.roundStart)+Number(m.roundEnd),0)}));
mat.dispose();
console.log('Paired side overlap: 30 independent concrete/landscaped mesh and support probes; real crossing controls PASS');

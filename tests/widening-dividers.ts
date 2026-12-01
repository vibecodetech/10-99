/**
 * File: tests/widening-dividers.ts — corroborated widening divider coverage.
 * Engineering fixtures: node fs/assert, three, medianWideningPolicy.ts,
 * chunkCorridorTypes.ts, medianEndCaps.ts, medianVehicleOpenings.ts,
 * legacy/legacyMedianGeometry.ts, roadSurfaceTriangles.ts, chunkGeometryUtils.ts,
 * pedestrianDeckSupport.ts, chunkCorridorTopology.ts, localWgs84Metric.ts.
 * Consumer scripts/validateGeometry.mjs. SI metres, WGS84, flat controlled grade.
 * Independently probe actual top mesh/support across widening profiles and
 * true vehicle opening; reject unanchored, unrelated and grade-separated pairs.
 * Archive diagnostics are not a survey or browser acceptance.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.87 candidate.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {resolveDualCarriagewayMedians} from './legacy/legacyMedianPairing.ts';
import {type ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
import {markExposedMedianEnds} from '../src/planet/medianEndCaps.ts';
import {cutMedianVehicleOpenings} from '../src/planet/medianVehicleOpenings.ts';
import {emitMedianGeometry} from './legacy/legacyMedianGeometry.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {resolveChunkCorridorTopology} from './legacy/legacyCorridorTopology.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';

const my=111132,mx=111320;
function road(id:string,points:[number,number][],name='Fixture Boulevard',grade=2,width=6):ResolvedRoadCorridor{
 const coords=points.map(([x,z]):[number,number]=>[-z/my,x/mx]),n=points.length-1;
 return {road:{id,name,highway:'primary',surface:'concrete',bridge:false,width,ref:'',coords},
  pts:points.map(([e,s],i)=>({e,s,y:grade,rawElev:grade,curveDrop:0,lat:coords[i][0],lon:coords[i][1],key:id+i,overCanal:false})),
  width,halfW:width/2,layerY:0,isFootway:false,isMajor:true,isResidential:false,roundabout:null,
  leftEdgeMode:Array(n).fill('sidewalk'),rightEdgeMode:Array(n).fill('sidewalk'),
  leftSidewalkBreaks:Array.from({length:n},()=>[]),rightSidewalkBreaks:Array.from({length:n},()=>[]),
  segIsCulvert:Array(n).fill(false),segInRoundaboutZone:Array(n).fill(false)};
}
// Single finite wedge: narrow end 2m, wide end roughly 12m. The old
// 7.5m gap limit rejected it outright. Both roads retain source geometry.
const a=road('a',[[0,0],[40,0]]),b=road('b',[[40,18],[0,8]]);
const candidates=resolveDualCarriagewayMedians([a,b],my,mx);
assert.equal(candidates.length,1);assert.ok(candidates[0].wideningDivider);
assert.ok(candidates[0].widthM>11);
assert.equal(a.rightEdgeMode[0],'median');
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
function built(ms:typeof candidates){
 const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
 for(const m of markExposedMedianEnds(ms))emitMedianGeometry(m,curb,turf,strips,createRoadSurfaceProjector(0,0,my,mx));
 const meshes=[curb,turf].filter(v=>v.pos.length).map(v=>new T.Mesh(toBufferGeometry(v)!,mat));
 return {meshes,strips};
}
const full=built(candidates);
const probe=(v:ReturnType<typeof built>,x:number,z:number,expected:boolean)=>{
 const hit=new T.Raycaster(new T.Vector3(x,20,z),new T.Vector3(0,-1,0)).intersectObjects(v.meshes).find(h=>h.face&&h.face.normal.y>.5);
 const y=Math.max(...v.strips.map(s=>deckTriangleElevation(s.triangles??[],-z/my,x/mx)??-Infinity));
 assert.equal(!!hit,expected,'mesh '+x+','+z);assert.equal(Number.isFinite(y),expected,'support '+x+','+z);
 if(hit)assert.ok(Math.abs(hit.point.y-y)<.001);
};
// Independent interior and exterior samples of the widening divider;
// avoid the intentional sub-metre rounding at its two terminal edges.
for(const x of [2,10,20,30,39]){
 const upper=8+.25*x-3*Math.hypot(1,.25);
 for(const z of [3.25,(3+upper)/2,upper-.25])probe(full,x,z,true);
 probe(full,x,2.8,false);probe(full,x,upper+.2,false);
}
// Actual transverse vehicle crossing remains open across the wide island.
const crossing=road('cross',[[20,-5],[20,25]],'Cross Street',2,3);
const cut=built(cutMedianVehicleOpenings(candidates,[crossing]));
probe(cut,20,6,false);probe(cut,12,6,true);probe(cut,30,6,true);
// A broad parallel gap with no narrow anchor is not a median.
assert.equal(resolveDualCarriagewayMedians([road('p',[[0,0],[40,0]]),road('q',[[40,18],[0,18]])],my,mx).length,0);
assert.equal(resolveDualCarriagewayMedians([road('p',[[0,0],[40,0]]),road('q',[[40,18],[0,8]],'Unrelated')],my,mx).length,0);
assert.equal(resolveDualCarriagewayMedians([road('p',[[0,0],[40,0]]),road('q',[[40,18],[0,8]],'Fixture Boulevard',4)],my,mx).length,0);
// A wide terminal chord with no local narrow end can continue an adjoining
// finite widening profile; the shared station is kept instead of two caps.
const chain=resolveDualCarriagewayMedians([road('p',[[0,0],[20,0],[40,0]]),road('q',[[40,18],[20,13],[0,8]])],my,mx);
assert.ok(chain.some(m=>m.wideningDivider&&m.widthM>10));
const joined=markExposedMedianEnds(chain);assert.ok(joined.some(m=>m.endJoin&&m.wideningDivider));
const continuous=built(chain);for(const x of [19.8,20,20.2])probe(continuous,x,6,true);
// Actual archive reports retained wide profiles near the owner route, rather
// than claiming all visible wedges have been filled by the synthetic test.
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const lat=17.5077,lon=-88.1972,metric=localWgs84Metric(lat);
const top=resolveChunkCorridorTopology(pack.bz_r90_c57,lat,lon,metric.metersPerLat,metric.metersPerLon,{sampleElevation:()=>2});
const widened=top.medians.filter(m=>m.wideningDivider);
console.log('Archived widened divider profiles '+JSON.stringify({count:widened.length,nearOwnerRoute:widened.filter(m=>Math.hypot(m.ax,m.az)<180).map(m=>({roadId:m.roadId,lat:m.lat1,lon:m.lon1,widthM:m.widthM,joined:Boolean(m.startJoin||m.endJoin)}))}));
for(const v of [full,cut,continuous])for(const m of v.meshes)m.geometry.dispose();
mat.dispose();
console.log('Widening divider: 31 independent mesh/support probes, anchored continuation and vehicle opening controls PASS');

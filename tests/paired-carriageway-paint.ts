/**
 * File: tests/paired-carriageway-paint.ts — finite paired paint ownership.
 * Node assert/fs, Three.js, chunkCorridorTopology.ts, chunkRoadBuilder.ts,
 * roadMarkingPolicy.ts, localWgs84Metric.ts and world registry types.
 * Consumer scripts/validateGeometry.mjs. Local metres/WGS84, flat grade.
 * Imports divider-local-grade-claims.ts and broad-divider-side-ownership.ts
 * for finite grade and reciprocal broad peer ownership controls. Imports
 * divider-peer-grouping.ts to exercise actual physical cell grouping.
 * Actual emitted yellow paint rays at independently chosen paired/unpaired
 * stations, unrelated-road and explicit two-way controls. Archive diagnostics
 * count partial pairing; no surveyed paint pattern or browser claim.
 * Deterministic, no source edits. Knowledge recording-audit-register.md,
 * core-dependencies.md; CHANGELOG v0.1.96 candidate.
 */
import './divider-local-grade-claims.ts';
import './broad-divider-side-ownership.ts';
import './divider-peer-grouping.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {opposingCenterlineSpans} from '../src/planet/roadMarkingPolicy.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const lat=17.5,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),pipe={sampleElevation:()=>2};
const coord=(x:number,z:number):[number,number]=>[lat-z/my,lon+x/mx];
const road=(id:string,coords:[number,number][]):NarcoRoad=>({id,name:'Fixture Boulevard',ref:'',highway:'primary',surface:'concrete',width:6,widthEvidence:{source:'osm_width',value:'6'},bridge:false,coords});
const a=road('owner',[coord(0,0),coord(9.8,0)]),b=road('opposite',[coord(7.9,8),coord(1.5,8)]);
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},roads:[a,b],buildings:[],waterways:[],naturalAreas:[],pois:[]};
assert.deepEqual(opposingCenterlineSpans(20,1,19,[[.2,.4],[.3,.6]]),[[1,4],[12,19]]);
assert.deepEqual(opposingCenterlineSpans(20,1,19,[[0,1]]),[]);
assert.throws(()=>opposingCenterlineSpans(20,1,19,[[.9,.1]]),RangeError);
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
for(const [opponent,paired] of [[b,true],[{...b,name:'Unrelated Street'},false],[{...b,oneway:'no'},false]] as const){
 const c={...chunk,roads:[a,opponent]};
 const top=resolveChunkCorridorTopology(c,lat,lon,my,mx,pipe);
 const owner=top.roads.find(r=>r.road.id==='owner');assert.ok(owner);
 const spans=owner.pairedCarriagewayIntervals?.[0]??[];
 assert.equal(spans.length>0,paired);
 if(paired){
  assert.ok(Math.abs(spans[0][0]-1.5/9.8)<1e-5&&Math.abs(spans[0][1]-7.9/9.8)<1e-5);
  assert.ok(owner.leftEdgeMode[0]!=='median'&&owner.rightEdgeMode[0]!=='median','actual partial ownership');
 }
 const built=buildChunkRoadsGeometry(c,lat,lon,my,mx,pipe,top);assert.ok(built.laneYellow);
 const mesh=new T.Mesh(built.laneYellow,mat);
 // Independent world-space points are inside the pre-existing dash phase
 // at x=0.7,3,7.8,9. The middle two are covered by finite pairing.
 for(const [x,expected] of [[.7,true],[3,!paired],[7.8,!paired],[9,true]] as const){
  const hits=new T.Raycaster(new T.Vector3(x,10,0),new T.Vector3(0,-1,0)).intersectObject(mesh);
  assert.equal(hits.length>0,expected,'yellow paint '+x+' paired='+paired);
 }
 for(const v of Object.values(built))if(v instanceof T.BufferGeometry)v.dispose();
}
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const qlat=17.5077,qlon=-88.1972,q=localWgs84Metric(qlat);
const top=resolveChunkCorridorTopology(pack.bz_r90_c57,qlat,qlon,q.metersPerLat,q.metersPerLon,pipe);
let partial=0;const ids=new Set<string>();
for(const r of top.roads)for(const [i,spans] of (r.pairedCarriagewayIntervals??[]).entries()){
 if(spans.length&&opposingCenterlineSpans(1,0,1,spans).length){partial++;ids.add(r.road.id);}
}
assert.ok(partial>0,'actual archive must exercise finite partial pair evidence');
console.log('Paired carriageway paint: 12 independent emitted paint probes, archive partial intervals '+JSON.stringify({partial,roads:[...ids]}));
mat.dispose();

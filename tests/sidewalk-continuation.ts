/**
 * File: tests/sidewalk-continuation.ts — false junction and sidewalk continuity.
 * Engineering regression, synthetic source ways and actual emitted mesh rays.
 * Depends on node:assert/strict, three, chunkCorridorTopology.ts,
 * chunkRoadBuilder.ts, roadContinuationNodes.ts, localWgs84Metric.ts,
 * pedestrianDeckSupport.ts and worldRegistryTypes.ts.
 * Consumer scripts/validateGeometry.mjs; metres and WGS84 degrees.
 * Deterministic; no browser, survey or persistent changes; disposes mesh buffers.
 * Contract: split straight named roads retain both sidewalks at source seam;
 * pedestrian attachment is not a vehicle junction; true T junction retained.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.62-alpha. Candidate.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';

const lat=17.5,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),pipe={sampleElevation:()=>2};
const coord=(e:number,s:number):[number,number]=>[lat-s/my,lon+e/mx];
const make=(id:string,name:string,highway:string,width:number,coords:[number,number][]):NarcoRoad=>
  ({id,name,highway,width,ref:'',bridge:false,surface:'asphalt',widthEvidence:{source:'osm_width',value:String(width)},coords});
const a=make('a','Continuous Street','residential',6,[coord(-16,0),coord(0,0)]);
const b=make('b','Continuous Street','residential',6,[coord(0,0),coord(16,0)]);
const path=make('p','Walkway','footway',1,[coord(0,0),coord(0,10)]);
const crossing=make('c','Side Street','residential',5,[coord(0,0),coord(0,-15)]);
const base:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},roads:[],buildings:[],waterways:[],naturalAreas:[],pois:[]};
const resolve=(roads:NarcoRoad[])=>{const chunk={...base,roads};return {chunk,topology:resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe)};};
const atNode=(t:ReturnType<typeof resolve>['topology'])=>[...t.junctions.values()].find(j=>Math.abs(j.e)<1e-6&&Math.abs(j.s)<1e-6)!;

// A pedestrian node cannot turn a straight vehicle road into a junction.
const single=resolve([{...a,coords:[coord(-16,0),coord(0,0),coord(16,0)]},path]);
assert.equal(atNode(single.topology).count,1);
// Two finite same-street source ways share the actual sidewalk cross-section.
const split=resolve([a,b,path]);assert.equal(atNode(split.topology).count,1);
const built=buildChunkRoadsGeometry(split.chunk,lat,lon,my,mx,pipe,split.topology);
assert.ok(built.curb);
const material=new T.MeshBasicMaterial({side:T.DoubleSide});
const mesh=new T.Mesh(built.curb,material);
const strips=built.strips.filter(s=>s.roadName==='Continuous Street Sidewalk');
assert.ok(strips.length>0);
// Ray probes avoid numerical edge ambiguity but cover both sides of the split.
for(const x of [-.25,-.02,.02,.25])for(const z of [-3.6,3.6]){
  const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(mesh)
    .find(h=>h.face&&h.face.normal.y>.5);
  const h=Math.max(...strips.map(s=>deckTriangleElevation(s.triangles??[],lat-z/my,lon+x/mx)??-Infinity));
  assert.ok(hit&&Number.isFinite(h),'missing continuous sidewalk at '+x+','+z);
  // Local curvature drop is negligible at these fixture scales.
  assert.ok(Math.abs(hit.point.y-h)<.001);
}
// The true transverse vehicle branch retains a junction and physical opening.
const tee=resolve([a,b,crossing]);assert.equal(atNode(tee.topology).count,3);
const other=resolve([a,{...b,name:'Different Street'}]);assert.equal(atNode(other.topology).count,2);
// A gentle bend now has a physical common section (v0.1.65); a sharp
// turn remains a negative junction control, not an unconditional bypass.
const bend=resolve([a,{...b,coords:[coord(0,0),coord(16,2)]}]);assert.equal(atNode(bend.topology).count,1);assert.ok(atNode(bend.topology).continuation);
const sharp=resolve([a,{...b,coords:[coord(0,0),coord(0,16)]}]);assert.equal(atNode(sharp.topology).count,2);
for(const value of Object.values(built))if(value instanceof T.BufferGeometry)value.dispose();
material.dispose();
console.log('Straight named way split and pedestrian attachment sidewalk mesh/support; actual junction negative controls PASS');

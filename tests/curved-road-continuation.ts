/**
 * File: tests/curved-road-continuation.ts — shared road and sidewalk boundary.
 * Engineering fixture; depends on node assert, three, roadContinuationSection.ts,
 * chunkCorridorTopology.ts, chunkRoadBuilder.ts, localWgs84Metric.ts,
 * pedestrianDeckSupport.ts and worldRegistryTypes.ts. Consumer validateGeometry.mjs.
 * SI metres/WGS84; deterministic; no survey/browser/IO. Tests matching bent
 * way endpoints in both orientations, independent mesh/support and negatives.
 * v0.1.82 mixed paved finishes share the same seam without a junction pad.
 * v0.1.105 true multi-leg junction through-section and ambiguous controls.
 * Imports broad-width-continuation.ts for shared finite provisional width tapers.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.82-alpha. Candidate.
 */
import './broad-width-continuation.ts';
import assert from 'node:assert/strict';
import * as T from 'three';
import {planRoadContinuationSection} from '../src/planet/roadContinuationSection.ts';
import {roadSharedSection,roadMiterSection} from '../src/planet/roadMiterSection.ts';
import {roadTopFootprints} from '../src/planet/medianRoadFootprint.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const lat=17.5,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),pipe={sampleElevation:()=>2};
const coord=(e:number,s:number):[number,number]=>[lat-s/my,lon+e/mx];
const road=(id:string,coords:[number,number][]):NarcoRoad=>({id,name:'Fixture Street',ref:'',highway:'residential',width:6,surface:'concrete',bridge:false,widthEvidence:{source:'osm_width',value:'6'},coords});
const a=road('a',[coord(-20,0),coord(0,0)]),b=road('b',[coord(0,0),coord(20,5)]);
const base:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},roads:[],waterways:[],buildings:[],naturalAreas:[],pois:[]};
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
for(const next of [b,{...b,coords:[...b.coords].reverse()},{...b,surface:'chipseal'}]){
 const chunk={...base,roads:[a,next]},t=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe);
 const node=[...t.junctions.values()].find(n=>Math.hypot(n.e,n.s)<1e-6)!;
 assert.equal(node.count,1);assert.ok(node.continuation);
 const built=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe,t);
 assert.ok(built.curb&&built.concreteRoad);
 const sidewalk=new T.Mesh(built.curb,mat),pavement=[built.concreteRoad,built.asphalt].filter((v):v is T.BufferGeometry=>v!==null).map(v=>new T.Mesh(v,mat));
 assert.ok(!built.disks.some(d=>d.kind==='junction'),'false junction pad at continuation');
 const j=node.continuation.a;
 // Both sides of the common section and the exact center seam are probed.
 for(const along of [-.15,-.02,0,.02,.15])for(const offset of [-3.6,0,3.6]){
  const x=j.nx*j.scale*offset+j.nz*along,z=j.nz*j.scale*offset-j.nx*along;
  const meshes=offset===0?pavement:[sidewalk];
  const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObjects(meshes).find(h=>h.face&&h.face.normal.y>.5);
  const kind=offset===0?'road':'sidewalk';
  const support=Math.max(...built.strips.filter(s=>s.kind===kind).map(s=>deckTriangleElevation(s.triangles??[],lat-z/my,lon+x/mx)??-Infinity));
  assert.ok(hit&&Number.isFinite(support),'missing seam '+along+','+offset);
  assert.ok(Math.abs(hit.point.y-support)<.003);
 }
 for(const value of Object.values(built))if(value instanceof T.BufferGeometry)value.dispose();
}
mat.dispose();
// Acute/short bends cannot be accepted merely because they share a node.
assert.equal(planRoadContinuationSection({id:'a',end:true,dx:-1,dz:0},{id:'b',end:false,dx:1,dz:.5},5),null);
assert.equal(planRoadContinuationSection({id:'a',end:true,dx:-20,dz:0},{id:'b',end:false,dx:0,dz:20},5),null);
console.log('Shared curved road/sidewalk cross-sections in both source orientations, 45 mesh/support probes and negative controls PASS');

/** A bent through carriageway must share a physical section at a real
 * service-road junction. The third leg remains independent. */
const branch={...road('service',[coord(0,0),coord(0,20)]),name:'Service Branch',highway:'service',width:4,widthEvidence:{source:'osm_width' as const,value:'4'}};
for(const next of [b,{...b,coords:[...b.coords].reverse()}]){
 const chunk={...base,roads:[a,next,branch]},t=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe);
 const node=[...t.junctions.values()].find(n=>Math.hypot(n.e,n.s)<1e-6)!;
 assert.equal(node.count,3,'true service junction retained');
 assert.equal(node.continuation,undefined);
 assert.ok(node.throughSection,'unique through-road section required');
 assert.equal(roadSharedSection(node,'service'),undefined,'third leg remains independent');
 const owners=t.roads.filter(r=>r.road.id==='a'||r.road.id==='b');
 const endpoints=owners.map(r=>{
  const i=r.pts[0].key===node.key?0:r.pts.length-1,p=r.pts[i];
  const s=roadMiterSection(r.pts,i,r.road.id,t.junctions,new Map());
  return [-1,1].map(side=>({x:p.e+side*s.nx*s.scale*r.halfW,z:p.s+side*s.nz*s.scale*r.halfW}));
 });
 for(const p of endpoints[0])assert.ok(endpoints[1].some(q=>Math.hypot(p.x-q.x,p.z-q.z)<1e-7),'through-road physical edges share a vertex');
 const ctx={junctions:t.junctions,landings:new Map()};
 for(const [i,r] of owners.entries())for(const p of endpoints[i]){
  const tris=roadTopFootprints(r,ctx);
  assert.ok(tris.some(tri=>tri.tri.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<1e-7)),'actual pavement footprint uses exact shared boundary');
 }
}
const ambiguous={...b,id:'another',coords:[coord(0,0),coord(20,-5)]};
const amb=resolveChunkCorridorTopology({...base,roads:[a,b,ambiguous,branch]},lat,lon,my,mx,pipe);
const an=[...amb.junctions.values()].find(n=>Math.hypot(n.e,n.s)<1e-6)!;
assert.equal(an.count,4);assert.equal(an.throughSection,undefined,'ambiguous through routes must not be guessed');
console.log('Real junction through-section: both source orientations share exact pavement-edge vertices; independent third leg and ambiguous controls PASS');

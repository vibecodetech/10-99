/**
 * File: tests/divider-road-edge-reconstruction.ts — independent coverage gate.
 * Engineering fixture; Node assert/fs, Three.js; production dividerEdgeCells,
 * dividerAreaPlan, dividerAreaMesh, dividerPhysicalExclusions, actual road
 * footprints, metric/topology, mesh/support projection. Consumer validateGeometry.mjs.
 * Local metres/WGS84, deterministic. Expected cross-sections independently
 * derived from road pavement triangles, not generated divider cells.
 * Tests widening/way splits, exact full cross-section coverage, finite physical
 * exclusions, unanchored/two-way/unrelated/grade controls, and actual archived
 * Belcan/Freetown alias stations. No surveyed dimensions or browser acceptance.
 * v0.1.104 independently densifies the real alias footprint overlap, retains
 * the old stations, logs excluded/eligible samples and requires >=6 probes
 * at distinct actual stations. No expected coverage assertion removed.
 * v0.1.105 preserves exact failed v0.1.104 witness and asserts three-leg
 * source alias through-section without removing the service-road junction.
 * v0.1.111 adds dominant-bearing/perpendicular-turn coverage and negatives.
 * v0.1.106 independently probes real adjoining Freetown pavement at the
 * second failure, retains original positive samples when not physically
 * occupied, adds full connected-carriageway gap samples and terminal controls.
 * divider-short-overlap.ts independently checks sub-5cm station coverage,
 * anchoring, inner sidewalk ownership and actual short-cell obstruction cuts.
 * Depends additionally on chunkRoadBuilder.ts. Knowledge recording-audit-register.md/core-dependencies.md; v0.1.106.
 */
import './divider-short-overlap.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {deriveRoadEdgeDividers} from '../src/planet/dividerEdgeCells.ts';
import {planDividerAreas} from '../src/planet/dividerAreaPlan.ts';
import {emitDividerAreas} from '../src/planet/dividerAreaMesh.ts';
import {dividerPhysicalExclusions} from '../src/planet/dividerPhysicalExclusions.ts';
import {roadTopFootprints,type FootprintContext,type RoadTopFootprint} from '../src/planet/medianRoadFootprint.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {northFrontLandingSections} from '../src/planet/northFrontLanding.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {ResolvedWaterwaySegment,MedianStripSpec,ResolvedRoadCorridor,RoundaboutEnvelope} from '../src/planet/chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import type {BoundedPolygon} from '../src/planet/medianPolygonBudget.ts';
import type {NarcoChunkData,NarcoBuilding} from '../src/world/worldRegistryTypes.ts';
const my=111132,mx=111320,metric={lat:0,lon:0,my,mx},context:FootprintContext={junctions:new Map(),landings:new Map(),metric:{metersPerLat:my,metersPerLon:mx}};
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
function road(id:string,points:[number,number][],name='Fixture Boulevard',height=1):ResolvedRoadCorridor{
 const coords=points.map(([x,z]):[number,number]=>[-z/my,x/mx]),n=points.length-1;
 return {road:{id,name,ref:'',highway:'primary',surface:'concrete',bridge:false,width:2,coords},
  pts:points.map(([e,s],i)=>({e,s,y:height,rawElev:height,curveDrop:0,lat:coords[i][0],lon:coords[i][1],key:id+i,overCanal:false})),
  width:2,halfW:1,layerY:.14,isFootway:false,isMajor:true,isResidential:false,roundabout:null,
  leftEdgeMode:Array(n).fill('sidewalk'),rightEdgeMode:Array(n).fill('sidewalk'),leftSidewalkBreaks:Array.from({length:n},()=>[]),rightSidewalkBreaks:Array.from({length:n},()=>[]),
  segIsCulvert:Array(n).fill(false),segInRoundaboutZone:Array(n).fill(false)};
}
type M={lat:number;lon:number;my:number;mx:number};
function build(candidates:MedianStripSpec[],roads:ResolvedRoadCorridor[],ctx:FootprintContext,rb:RoundaboutEnvelope[],m:M,exclusions:BoundedPolygon[]=[]){
 const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
 emitDividerAreas(candidates,roads,ctx,rb,()=>curb,turf,strips,createRoadSurfaceProjector(m.lat,m.lon,m.my,m.mx),exclusions);
 const meshes=[curb,turf].filter(b=>b.pos.length).map(b=>new T.Mesh(toBufferGeometry(b)!,mat));
 return {meshes,strips,m};
}
type Built=ReturnType<typeof build>;
let probes=0;
function probe(v:Built,x:number,z:number,expected:boolean,label:string){
 const hit=new T.Raycaster(new T.Vector3(x,100,z),new T.Vector3(0,-1,0)).intersectObjects(v.meshes).find(h=>h.face&&h.face.normal.y>.5);
 const y=Math.max(...v.strips.map(s=>deckTriangleElevation(s.triangles??[],v.m.lat-z/v.m.my,v.m.lon+x/v.m.mx)??-Infinity));
 assert.equal(Boolean(hit),expected,label+' mesh '+x+','+z);
 assert.equal(Number.isFinite(y),expected,label+' physical support '+x+','+z);
 if(hit)assert.ok(Math.abs(hit.point.y+(x*x+z*z)/(2*WGS84_MEAN_RADIUS)-y)<.004,label+' visible/support parity');
 probes++;
}
/** Independent intersection with actual road-top triangles, using a vertical
 * line in the local horizontal chart. No divider cell width or station used. */
function roadSection(tris:readonly RoadTopFootprint[],x:number):[number,number]|null{
 const zs:number[]=[];
 for(const {tri} of tris){
  if(x<Math.min(...tri.map(p=>p.x))||x>Math.max(...tri.map(p=>p.x)))continue;
  for(let i=0;i<3;i++){
   const a=tri[i],b=tri[(i+1)%3];
   if(Math.abs(a.x-b.x)<1e-9){if(Math.abs(x-a.x)<1e-7)zs.push(a.z,b.z);continue;}
   const t=(x-a.x)/(b.x-a.x);
   if(t>=0&&t<=1)zs.push(a.z+(b.z-a.z)*t);
  }
 }
 return zs.length>=2?[Math.min(...zs),Math.max(...zs)]:null;
}
function gap(a:readonly RoadTopFootprint[],b:readonly RoadTopFootprint[],x:number):[number,number]|null{
 const u=roadSection(a,x),v=roadSection(b,x);
 if(!u||!v)return null;
 const lo=Math.min(u[1],v[1]),hi=Math.max(u[0],v[0]);
 return hi-lo>.25?[lo,hi]:null;
}
const roads=[road('a1',[[0,0],[10,0]]),road('a2',[[10,0],[20,0],[30,0]]),road('b1',[[30,14],[20,10]]),road('b2',[[20,10],[10,6],[0,6]])];
const cells=deriveRoadEdgeDividers(roads,context,[],metric);
assert.ok(cells.length>=4,'fixture must contain multiple source-way boundaries');
assert.ok(cells.every(c=>c.source.dividerBoundaryOwners?.length===2));
const v=build(cells.map(c=>c.source),roads,context,[],metric);
const lower=roads.slice(0,2).flatMap(r=>roadTopFootprints(r,context)),upper=roads.slice(2).flatMap(r=>roadTopFootprints(r,context));
// Cross both source-way changes and wider stations, including near each
// physical road-facing edge, not just centerlines of emitted faces.
for(const x of [2,5,9.99,10,10.01,12,18,19.99,20,20.01,24,27]){
 const g=gap(lower,upper,x);assert.ok(g,'independent fixture gap');
 for(const t of [.02,.2,.5,.8,.98])probe(v,x,g[0]+(g[1]-g[0])*t,true,'complete widening area');
}
for(const mesh of v.meshes)mesh.geometry.dispose();
// The pavement mesh extends 12cm at unjoined endpoints. A divider must
// follow both physical edges rather than end at the archived centerline.
// A long divided route can turn perpendicular to its dominant bearing.
// Probe both finite legs independently, without assuming a uniform width or
// filling the unprovenanced corner outside the actual paired road boundaries.
const turnRoads=[road('turn-a',[[0,0],[100,0],[100,30]]),
 road('turn-b',[[94,30],[94,6],[0,6]])];
const turnCells=deriveRoadEdgeDividers(turnRoads,context,[],metric);
const turn=build(turnCells.map(c=>c.source),turnRoads,context,[],metric);
for(const x of [10,35,70])for(const z of [1.1,3,4.9])probe(turn,x,z,true,'long horizontal paired leg');
for(const z of [12,18,24])for(const x of [95.1,97,98.9])probe(turn,x,z,true,'perpendicular paired leg');
probe(turn,90,20,false,'outside turning corridor');probe(turn,100,20,false,'road is not divider');
for(const mesh of turn.meshes)mesh.geometry.dispose();
const terminalRoads=[road('terminal-a',[[0,0],[10,0]]),road('terminal-b',[[10,5],[0,5]])];
const terminalCells=deriveRoadEdgeDividers(terminalRoads,context,[],metric);
const terminal=build(terminalCells.map(c=>c.source),terminalRoads,context,[],metric);
for(const x of [-.08,10.08])probe(terminal,x,2.5,true,'physical terminal overhang');
for(const x of [-.13,10.13])probe(terminal,x,2.5,false,'outside physical terminal');
for(const mesh of terminal.meshes)mesh.geometry.dispose();
// A true crossing removes only its finite footprint; an independently
// evidenced polygon removes only its finite area, preserving both dry tails.
const cross=road('cross',[[15,-5],[15,20]],'Cross');
const ex=dividerPhysicalExclusions([],[{id:'p',name:'measured',ring:[{x:4,z:2,y:1},{x:6,z:2,y:1},{x:6,z:4,y:1},{x:4,z:4,y:1}]}]);
const cut=build(cells.map(c=>c.source),[...roads,cross],context,[],metric,ex);
probe(cut,15,4,false,'transverse road');probe(cut,5,3,false,'measured pavement');probe(cut,3,3,true,'preserved dry tail');probe(cut,7,3,true,'preserved dry tail');
for(const mesh of cut.meshes)mesh.geometry.dispose();
// Independent negative controls for actual uncovered drainage and a concave
// 8.6m² source building footprint (above the real 6m² construction gate).
// A cover must not be inferred merely from an
// absent enclosure tag, and its genuine built-cover control remains intact.
const drain:ResolvedWaterwaySegment={waterwayId:'drain',kind:'drain',a:{e:8,s:1,lat:-1/my,lon:8/mx,elev:1},b:{e:8,s:9,lat:-9/my,lon:8/mx,elev:1},len:8,ux:0,uz:1,nx:-1,nz:0,halfW:.4,waterY:.3,bankTopY:1,bankTopAsl:1,curveDrop:0,crossingBreaks:[]};
const building:NarcoBuilding={id:'divider-conflict',name:'Fixture',kind:'yes',height:4,roofShape:'flat',center:[-3/my,12/mx],footprint:[[11,1.1],[15,1.1],[15,4],[13,4],[13,2.5],[11,2.5]].map(([x,z])=>[-z/my,x/mx]) as [number,number][]};
const obstacleEx=dividerPhysicalExclusions([drain],[],{records:[building],lat:0,lon:0,my,mx});
const obstacleMesh=build(cells.map(c=>c.source),roads,context,[],metric,obstacleEx);
probe(obstacleMesh,8,3,false,'uncovered unknown drain');
probe(obstacleMesh,12,2,false,'building footprint');
probe(obstacleMesh,12,3.1,true,'concave building notch retains divider');
probe(obstacleMesh,6,3,true,'unaffected divider');
for(const mesh of obstacleMesh.meshes)mesh.geometry.dispose();
const covered=build(cells.map(c=>c.source),roads,context,[],metric,dividerPhysicalExclusions([{...drain,drainCover:{startY:1,endY:1,startAsl:1,endAsl:1}}],[]));
probe(covered,8,3,true,'actual resolved drain cover');
for(const mesh of covered.meshes)mesh.geometry.dispose();
const a=road('a',[[0,0],[20,0]]),b=road('b',[[20,15],[0,15]]);
assert.equal(deriveRoadEdgeDividers([a,b],context,[],metric).length,0,'unanchored wide land');
for(const q of [road('b',[[20,5],[0,5]],'Unrelated'),road('b',[[20,5],[0,5]],'Fixture Boulevard',5),{...road('b',[[20,5],[0,5]]),road:{...road('b',[[20,5],[0,5]]).road,oneway:'no'}}])
 assert.equal(deriveRoadEdgeDividers([a,q],context,[],metric).length,0,'unrelated/grade/two-way negative control');
// Actual source archive, not a synthetic road-name approximation.
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunk=pack.bz_r90_c57,lat=17.5043,lon=-88.1964,geo=localWgs84Metric(lat),m={lat,lon,my:geo.metersPerLat,mx:geo.metersPerLon};
const top=resolveChunkCorridorTopology(chunk,lat,lon,m.my,m.mx,{sampleElevation:()=>2});
assert.equal(top.medians.length,0,'production must not execute legacy median inference');
const ctx:FootprintContext={junctions:top.junctions,landings:northFrontLandingSections(chunk.roads,m.my,m.mx),roundabouts:top.roundabouts,metric:geo};
const exclusions=dividerPhysicalExclusions(top.waterwaySegments,top.measuredPavements??[]);
const candidates=top.dividerCandidates!;
// Bounded diagnostic evidence is printed even when the unchanged real-location
// coverage assertion fails; do not substitute a synthetic pair for this gate.
const aliasIds=new Set(['w_25976981','w_25976988','w_375964432']);
console.log('Freetown source evidence '+JSON.stringify({roads:top.roads.filter(r=>aliasIds.has(r.road.id)).map(r=>({id:r.road.id,width:r.width,points:r.pts.length,roundabout:Boolean(r.roundabout)})),cells:candidates.filter(c=>c.dividerBoundaryOwners?.some(id=>aliasIds.has(id))).map(c=>({owners:c.dividerBoundaryOwners,width:c.widthM})).slice(0,30)}));
assert.ok(candidates.some(c=>c.dividerBoundaryOwners?.includes('w_25976981')&&c.dividerBoundaryOwners?.includes('w_375964432')),'actual Freetown alias must own divider area');
// Exact archive alias junction includes a third unpaved service leg. It
// must remain a vehicle junction while sharing both through pavement edges.
const aliasNode=[...top.junctions.values()].find(n=>Math.abs(n.lat-17.504187)<1e-8&&Math.abs(n.lon+88.196024)<1e-8);
assert.ok(aliasNode,'actual Freetown source junction');
assert.equal(aliasNode.count,3,'retain actual service junction');
assert.equal(aliasNode.continuation,undefined);
assert.deepEqual([aliasNode.throughSection?.aId,aliasNode.throughSection?.bId].sort(),['w_25976981','w_25976988'],'same through carriageway shares exact miter');
console.log('Freetown through-road source junction '+JSON.stringify({count:aliasNode.count,section:aliasNode.throughSection}));
const real=build(candidates,top.roads,ctx,top.roundabouts,m,exclusions);
// Keep the exact prior failing ray as a permanent regression even if the
// corrected road cross-section changes the generated sampling stations.
probe(real,38.62349323867177,8.110141446817963,true,'v0.1.104 recorded Freetown missing surface');
let actual=0;
/** Independent convex point test; an obstacle bounding box is not itself
 * occupied physical land. Boundary counts as excluded. */
function insideObstacle(ring:readonly {x:number;z:number}[],x:number,z:number):boolean{
 let positive=false,negative=false;
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],d=(b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x);
  positive||=d>1e-7;negative||=d< -1e-7;
  if(positive&&negative)return false;
 }
 return ring.length>=3;
}
// The second failed witness is on the adjoining through road according to
// the archived shared section. Require actual production road mesh and
// support at the exact coordinates before classifying it as occupied.
const throughRoad=top.roads.find(r=>r.road.id==='w_25976988');assert.ok(throughRoad);
const throughTris=roadTopFootprints(throughRoad,ctx);
const second={x:39.324367974799515,z:8.994720780534998};
assert.ok(throughTris.some(t=>insideObstacle(t.tri,second.x,second.z)),'second witness must lie on through pavement triangles');
const builtRoad=buildChunkRoadsGeometry(chunk,lat,lon,m.my,m.mx,{sampleElevation:()=>2},top,id=>id==='w_25976988',()=>false);
assert.ok(builtRoad.concreteRoad,'actual Freetown concrete pavement');
const roadHit=new T.Raycaster(new T.Vector3(second.x,100,second.z),new T.Vector3(0,-1,0)).intersectObject(new T.Mesh(builtRoad.concreteRoad,mat)).find(h=>h.face&&h.face.normal.y>.5);
const roadSupport=Math.max(...builtRoad.strips.filter(s=>s.kind==='road').map(s=>deckTriangleElevation(s.triangles??[],lat-second.z/m.my,lon+second.x/m.mx)??-Infinity));
assert.ok(roadHit&&Number.isFinite(roadSupport),'second witness actual pavement mesh and support');
assert.ok(Math.abs(roadHit.point.y+(second.x*second.x+second.z*second.z)/(2*WGS84_MEAN_RADIUS)-roadSupport)<.004,'second witness road mesh/support parity');
probe(real,second.x,second.z,false,'v0.1.105 second witness occupied by independently measured road');
for(const value of Object.values(builtRoad))if(value instanceof T.BufferGeometry)value.dispose();
console.log('Freetown second witness actual road mesh/support verified '+JSON.stringify(second));
for(const [ids,stations] of [
 [['w_1157114445','w_1157114446'],[-88.19730,-88.19720,-88.19710,-88.19700]],
 [['w_25976981','w_375964432'],[-88.19610,-88.19608,-88.19606,-88.19604]]
] as const){
 const pair=ids.map(id=>{const r=top.roads.find(r=>r.road.id===id);assert.ok(r,id);return roadTopFootprints(r,ctx);});
 // The short Freetown alias ends close to the outer ring. The old four
 // longitude stations straddle the core, leaving too few legal witnesses.
 // Retain every original station and densify the independent road triangle
 // overlap, not the generated divider's bounds. A missing surface still fails.
 const xs=stations.map(longitude=>(longitude-lon)*m.mx);
 if(ids[0]==='w_25976981'){
  const lo=Math.max(...pair.map(ts=>Math.min(...ts.map(t=>t.minX))));
  const hi=Math.min(...pair.map(ts=>Math.max(...ts.map(t=>t.maxX))));
  assert.ok(Number.isFinite(lo)&&Number.isFinite(hi)&&hi>lo,'alias road footprint overlap');
  const count=Math.min(192,Math.max(2,Math.ceil((hi-lo)/.1)));
  for(let i=0;i<count;i++)xs.push(lo+(hi-lo)*(i+.5)/count);
 }
 const eligible:{x:number;z:number}[]=[],checked=new Set<number>();let noGap=0,core=0,obstacle=0,occupied=0;
 for(const x of [...new Set(xs)].sort((a,b)=>a-b)){
  const g=gap(pair[0],pair[1],x);
  if(!g){noGap++;continue;}
  // Keep original individual-ID samples and independently add the true
  // connected-carriageway gap. Occupied original samples are negative
  // probes, not silently discarded or reclassified from divider output.
  const complete=ids[0]==='w_25976981'?gap([...pair[0],...throughTris],pair[1],x):g;
  const zs=[...new Set([g,...(complete?[complete]:[])].flatMap(range=>[.15,.5,.85].map(t=>range[0]+(range[1]-range[0])*t)))];
  for(const z of zs){
   // Retain the conservative ring clearance and exact physical exclusions.
   if(top.roundabouts.some(r=>Math.hypot(x-r.info.cx,z-r.info.cz)<=r.outerRadiusM+.2)){core++;continue;}
   if(exclusions.some(p=>x>=p.bounds.minX&&x<=p.bounds.maxX&&z>=p.bounds.minZ&&z<=p.bounds.maxZ&&insideObstacle(p.ring,x,z))){obstacle++;continue;}
   if(ids[0]==='w_25976981'&&throughTris.some(t=>insideObstacle(t.tri,x,z))){probe(real,x,z,false,'original witness occupied by adjoining through road');occupied++;continue;}
   eligible.push({x,z});checked.add(x);
  }
 }
 console.log('Independent archive gap witnesses '+JSON.stringify({ids,stations:xs.length,noGap,core,obstacle,occupied,eligible:eligible.length,distinctStations:checked.size,first:eligible[0],last:eligible.at(-1)}));
 assert.ok(eligible.length>=6&&checked.size>=2,'archive fixture must exercise at least six actual gap probes at distinct stations: '+ids.join('/'));
 for(const {x,z} of eligible){probe(real,x,z,true,'archived '+ids.join('/'));actual++;}
}
const realPlan=planDividerAreas(candidates,top.roads,ctx,top.roundabouts,exclusions);
assert.ok(realPlan.concrete.length>0&&realPlan.concreteEdges.length>0);
for(const mesh of real.meshes)mesh.geometry.dispose();mat.dispose();
console.log('Road-edge reconstruction: '+probes+' independent full-gap mesh/support probes including '+actual+' archive probes; Freetown alias, crossing, measured exclusion and negative controls PASS');

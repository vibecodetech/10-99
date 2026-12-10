/**
 * File: tests/path-curve-continuity.ts — shared tangent/path geometry fixtures.
 * Engineering layer; node assert, roadCurveFillets.ts, roadPathOwnership.ts,
 * chunkCorridorTopology.ts, chunkRoadBuilder.ts, localWgs84Metric.ts.
 * Consumer validateGeometry.mjs. SI metres/WGS84; synthetic grade, no IO/browser.
 * Positive/negative arc and path overlap, explicit cycleway classification,
 * independent physical strip emission. Knowledge world-reconstruction.md; v0.1.56.
 */
import assert from 'node:assert/strict';
import {tangentFillet} from '../src/planet/roadCurveFillets.ts';
import {isNonVehiclePath} from '../src/planet/roadPathOwnership.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const lat=17.5,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),pipe={sampleElevation:()=>2};
const coord=(e:number,s:number):[number,number]=>[lat-s/my,lon+e/mx];
const make=(id:string,highway:string,width:number,coords:[number,number][]):NarcoRoad=>({id,name:id,highway,width,ref:'',bridge:false,surface:'concrete',widthEvidence:{source:'osm_width',value:String(width)},coords});
const a={e:-20,s:0},b={e:0,s:0},c={e:20,s:8};
const arc=tangentFillet(a,b,c,5.1);assert.ok(arc&&arc.length>=4);
assert.ok(arc[0].e<0&&Math.abs(arc[0].s)<1e-9);
assert.ok(Math.abs(arc.at(-1)!.s/arc.at(-1)!.e-.4)<1e-9);
assert.equal(tangentFillet(a,b,{e:0,s:20},5.1),null);
assert.equal(tangentFillet(a,b,c,100),null);
const street=make('street','secondary',6,[coord(-20,0),coord(0,0),coord(20,8)]);
const path=make('Bike Path','cycleway',2,[coord(-20,4.4),coord(-5,4.4)]);
const far=make('Separate Walkway','footway',2,[coord(-20,-8),coord(-5,-8)]);
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},roads:[street,path,far],buildings:[],waterways:[],naturalAreas:[],pois:[]};
assert.ok(isNonVehiclePath(path));assert.equal(isNonVehiclePath(street),false);
const corridor=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe),r=corridor.roads.find(r=>r.road.id==='street')!;
assert.ok(r.pts.some(p=>p.key.startsWith('__sub_curve_')));
assert.equal(r.pts[0].lat,street.coords[0][0]);assert.equal(r.pts.at(-1)!.lon,street.coords.at(-1)![1]);
assert.ok(r.rightSidewalkBreaks.some(s=>s.length),'mapped path overlap suppresses inferred sidewalk');
assert.ok(!r.leftSidewalkBreaks.some(s=>s.length),'separate walkway retained');
const cycle=corridor.roads.find(r=>r.road.id===path.id)!;assert.ok(cycle.isFootway);assert.equal(cycle.width,2);
const built=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe,corridor);
assert.ok(built.strips.some(s=>s.roadName==='Bike Path'&&s.kind==='sidewalk'&&s.triangles?.length));
assert.ok(built.strips.some(s=>s.roadName==='Separate Walkway'&&s.triangles?.length));
// A mapped path whose width intrudes into the vehicle ribbon is clipped;
// it cannot remove the inferred sidewalk as though it were still present.
const intruding={...path,coords:[coord(-20,3.8),coord(-5,3.8)]};
const clipped=resolveChunkCorridorTopology({...chunk,roads:[street,intruding]},lat,lon,my,mx,pipe);
assert.ok(clipped.roads[1].footwayVehicleCuts?.some(s=>s.length));
assert.ok(!clipped.roads[0].rightSidewalkBreaks.some(s=>s.length),'clipped path cannot displace sidewalk');
const explicit=resolveChunkCorridorTopology({...chunk,roads:[{...street,sidewalk:'both'},path,far]},lat,lon,my,mx,pipe);
assert.ok(!explicit.roads[0].rightSidewalkBreaks.some(s=>s.length),'explicit source sidewalk preserved');
const crossing=make('shared','residential',5,[coord(0,0),coord(0,-15)]);
const shared=resolveChunkCorridorTopology({...chunk,roads:[street,crossing]},lat,lon,my,mx,pipe);
assert.ok(shared.roads[0].pts.some(p=>p.lat===lat&&p.lon===lon),'shared junction preserved');
console.log('Bounded tangent arcs, mapped cycling/footway precedence and exact physical strips PASS');

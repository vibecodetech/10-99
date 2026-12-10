/**
 * File: tests/civil-finish-paint.ts — finite civil material ownership.
 * Node assert/fs; depends on junctionSurfacePolicy.ts, roadMarkingPolicy.ts,
 * roadDimensionPolicy.ts, boulevardCrossingWidthEvidence.ts, topology,
 * junctionGapGeometry.ts, roadSurfaceTriangles.ts, chunkGeometryUtils.ts,
 * pedestrianDeckSupport.ts and registry types. Consumer validateGeometry.mjs.
 * Local metre and archived WGS84 fixtures. No surveyed finish or browser claim.
 * Changelog v0.1.100.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {shouldDrawDividedLaneLine} from '../src/planet/roadMarkingPolicy.ts';
import {getEffectiveRoadWidth} from '../src/planet/roadDimensionPolicy.ts';
import {archivedBoulevardCrossingWidth} from '../src/world/boulevardCrossingWidthEvidence.ts';
import {resolveJunctionFinishes} from '../src/planet/junctionSurfacePolicy.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {createJunctionGapIndex,emitJunctionGap} from '../src/planet/junctionGapGeometry.ts';
import {createPosNormUvBuf} from '../src/planet/chunkGeometryUtils.ts';
import {createRoadSurfaceVertexProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
import type {JunctionNodeInfo} from '../src/planet/chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
const my=111132,mx=111320,coord=(x:number,z:number):[number,number]=>[-z/my,x/mx];
const road=(id:string,surface:string,coords:[number,number][]):NarcoRoad=>({id,name:id,ref:'',highway:'residential',surface,width:6,bridge:false,coords});
const a=road('through','concrete',[coord(-12,0),coord(0,0),coord(12,0)]),b=road('branch','asphalt',[coord(0,0),coord(0,12)]);
assert.equal(shouldDrawDividedLaneLine(a,4),false);assert.equal(shouldDrawDividedLaneLine(a,7),true);
assert.equal(shouldDrawDividedLaneLine({...a,lanes:1},7),false);assert.equal(shouldDrawDividedLaneLine({...a,lanes:2},4),true);
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:-1,maxLat:1,minLon:-1,maxLon:1},roads:[a,b],buildings:[],waterways:[],naturalAreas:[],pois:[]};
const top=resolveChunkCorridorTopology(chunk,0,0,my,mx,{sampleElevation:()=>2});
const node=[...top.junctions.values()].find(n=>n.count>1);assert.ok(node);
assert.equal(resolveJunctionFinishes(top.roads,top.junctions).get(node.key),'concrete');
// Final emitted median geometry reserves its own area in the residual fan.
const j:JunctionNodeInfo={key:'j',count:2,maxHalfW:4,y:1,rawElev:1,lat:0,lon:0,e:0,s:0,maxLayer:0,insideRoundabout:false};
const project=createRoadSurfaceVertexProjector(0,0,my,mx);
const v=(x:number,z:number)=>project({x,y:1.15,z});
const median:SurfaceStripCollider={kind:'median',roadName:'fixture',roadWidthM:2,lat1:0,lon1:0,lat2:0,lon2:0,halfWidthM:1,startElevM:1.15,endElevM:1.15,triangles:[[v(-1,-1),v(1,-1),v(1,1)],[v(-1,-1),v(1,1),v(-1,1)]]} ;
const gap=emitJunctionGap(createPosNormUvBuf(),j,0,0,my,mx,createJunctionGapIndex([median],0,0,my,mx)(j));
assert.ok(gap);assert.equal(deckTriangleElevation(gap.triangles??[],0,0),null);
assert.notEqual(deckTriangleElevation(gap.triangles??[],0,3/mx),null);
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const connector=pack.bz_r90_c57.roads.find(r=>r.id==='w_553386734');assert.ok(connector);
assert.equal(archivedBoulevardCrossingWidth(connector),4);assert.equal(getEffectiveRoadWidth(connector),4);
assert.equal(getEffectiveRoadWidth({...connector,width:5,widthEvidence:{source:'osm_width',value:'5'}}),5);
console.log('Civil finish, paint, median residual ownership and archive connector controls PASS');

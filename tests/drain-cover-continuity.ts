/**
 * File: tests/drain-cover-continuity.ts — finite enclosure and support regression.
 * Engineering fixture; depends on node assert, three, drainCoverPlan.ts,
 * chunkChannelGeometry.ts, worldCollisionSystem.ts, chunkGeometryUtils.ts,
 * chunkCorridorTypes.ts and worldRegistryTypes.ts. Consumer validateGeometry.mjs.
 * SI metres/WGS84, deterministic; no survey, browser or persistent changes.
 * Contract: covered bends share both top edges; exact mesh/support, recovery
 * below non-enterable covers only; explicit open and unrelated canal remain open.
 * v0.1.76 channelCorridorConflicts.ts explicit open-drain median precedence.
 * v0.1.79 full-width containment, final pedestrian cuts, stale cover/grade controls.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.79-alpha. Candidate.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {resolveChannelConflicts} from '../src/planet/channelCorridorConflicts.ts';
import {resolveDrainCovers,planDrainCoverJoins} from '../src/planet/drainCoverPlan.ts';
import {emitChannelGeometry} from '../src/planet/chunkChannelGeometry.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {WorldCollisionSystem,type SurfaceStripCollider,type BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
import type {MedianStripSpec,ResolvedWaterwaySegment,ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
const lat=17.5,lon=-88.2,my=111132,mx=106000;
const p=(e:number,s:number)=>({e,s,lat:lat-s/my,lon:lon+e/mx,elev:1});
const make=(a:ReturnType<typeof p>,b:ReturnType<typeof p>):ResolvedWaterwaySegment=>{
 const len=Math.hypot(b.e-a.e,b.s-a.s),ux=(b.e-a.e)/len,uz=(b.s-a.s)/len;
 return {waterwayId:'d',kind:'drain',a,b,len,ux,uz,nx:-uz,nz:ux,halfW:.45,waterY:-.18,bankTopY:1,bankTopAsl:1,curveDrop:0,crossingBreaks:[]};
};
const a={...make(p(0,0),p(0,5)),drainEnclosure:'covered' as const},b={...make(p(0,5),p(2,10)),drainEnclosure:'covered' as const};
const open={...make(p(8,0),p(8,5)),drainEnclosure:'open' as const},canal={...make(p(20,0),p(20,5)),kind:'canal' as const};
const unknown=make(p(30,0),p(30,5));
resolveDrainCovers([a,b,open,canal,unknown],[]);
assert.ok(a.drainCover&&b.drainCover);assert.equal(open.drainCover,undefined);assert.equal(canal.drainCover,undefined);assert.equal(unknown.drainCover,undefined);
const vertex=(e:number,s:number)=>({...p(e,s),y:1,rawElev:1,curveDrop:0,key:'fixture',overCanal:false});
const road:ResolvedRoadCorridor={road:{id:'r',name:'Fixture',ref:'',highway:'residential',width:4,surface:'asphalt',bridge:false,coords:[[lat,lon],[lat,lon+.001]]},pts:[vertex(28,2.5),vertex(32,2.5)],width:4,halfW:2,layerY:.14,isFootway:false,isMajor:false,isResidential:true,roundabout:null,leftEdgeMode:['none'],rightEdgeMode:['none'],leftSidewalkBreaks:[[]],rightSidewalkBreaks:[[]],segIsCulvert:[false],segInRoundaboutZone:[false]};
const long=make(p(30,-3),p(30,8));resolveDrainCovers([long],[road]);assert.equal(long.drainCover,undefined,'partial overlap cannot enclose entire drain');
const full=make(p(30,1),p(30,4));resolveDrainCovers([full],[road]);assert.ok(full.drainCover);
resolveDrainCovers([open],[{...road,pts:[vertex(6,2.5),vertex(10,2.5)]}]);assert.equal(open.drainCover,undefined);
// Independent conflict fixture: identical geometry with different source
// enclosure evidence. The open channel cannot acquire a solid median;
// a nearby disjoint median and the covered/unknown legacy cases survive.
const median=(id:string,x:number):MedianStripSpec=>({roadId:id,roadName:id,ax:x,az:0,bx:x,bz:5,lat1:lat,lon1:lon+x/mx,lat2:lat-5/my,lon2:lon+x/mx,widthM:1,yStart:1,yEnd:1,aslStart:1,aslEnd:1});
const crossing=median('crossing',8),bank=median('bank',9),clear=median('clear',10);
assert.deepEqual(resolveChannelConflicts([crossing,bank,clear],[open]).map(m=>m.roadId),['clear']);
assert.equal(open.drainCover,undefined);
assert.deepEqual(resolveChannelConflicts([crossing,bank,clear],[{...open,drainEnclosure:'covered'}]).map(m=>m.roadId),['crossing','bank','clear']);
assert.deepEqual(resolveChannelConflicts([crossing,bank,clear],[{...open,drainEnclosure:undefined}]).map(m=>m.roadId),['crossing','bank','clear']);
assert.deepEqual(resolveChannelConflicts([crossing,bank,clear],[{...open,kind:'canal'}]).map(m=>m.roadId),['clear']);
// A complete source span overlapping one edge of a vehicle ribbon is not
// a complete enclosure. The slab extends 0.24m beyond each channel edge.
const parallel={...road,pts:[vertex(40,0),vertex(40,10)]};
const contained=make(p(41.2,1),p(41.2,9)),overhang=make(p(41.6,1),p(41.6,9));
resolveDrainCovers([contained,overhang],[parallel]);
assert.ok(contained.drainCover,'both complete slab edges inside road');
assert.equal(overhang.drainCover,undefined,'channel itself fits, bearing width does not');
const pastEnd=make(p(40,1),p(40,10.1));
resolveDrainCovers([pastEnd],[parallel]);assert.equal(pastEnd.drainCover,undefined,'finite road end cannot be expanded');
const sidewalk={...parallel,leftEdgeMode:['none' as const],rightEdgeMode:['sidewalk' as const]};
 // For north-to-south local chord the right edge is negative east.
const sideDrain=make(p(37.225,1),p(37.225,9));
resolveDrainCovers([sideDrain],[sidewalk]);assert.equal(sideDrain.drainCover,undefined,'1.15m sidewalk cannot contain 1.38m slab');
const majorSidewalk={...sidewalk,isMajor:true};
const narrowSide=make(p(37.225,1),p(37.225,9));
resolveDrainCovers([narrowSide],[majorSidewalk]);assert.ok(narrowSide.drainCover,'complete 1.38m slab fits 1.55m sidewalk');
resolveDrainCovers([narrowSide],[{...majorSidewalk,rightSidewalkBreaks:[[[.4,.6]]]}]);
assert.equal(narrowSide.drainCover,undefined,'final crossing cut invalidates inferred cover and clears stale plan');
const path={...parallel,isFootway:true,road:{...parallel.road,highway:'footway'}};
const pathDrain=make(p(40,1),p(40,9));
resolveDrainCovers([pathDrain],[path]);assert.ok(pathDrain.drainCover);
resolveDrainCovers([pathDrain],[{...path,footwayVehicleCuts:[[[.4,.6]]]}]);assert.equal(pathDrain.drainCover,undefined);
const lower={...parallel,pts:[vertex(40,0),vertex(40,5)]},upper={...parallel,pts:[{...vertex(40,5),y:2,rawElev:2},{...vertex(40,10),y:2,rawElev:2}]};
const grade=make(p(40,1),p(40,9));
resolveDrainCovers([grade],[lower,upper]);assert.equal(grade.drainCover,undefined,'incompatible levels cannot establish one slab');
resolveDrainCovers([contained],[]);assert.equal(contained.drainCover,undefined,'removed pavement clears plan');
const joins=planDrainCoverJoins([a,b]);assert.ok(joins.get(a)?.end);assert.equal(joins.get(a)?.end,joins.get(b)?.start);
const ctx={waterBuf:createPosNormUvBuf(),bankBuf:createPosNormUvBuf(),coverBuf:createPosNormUvBuf(),railBuf:createPosNormUvBuf(),promenadeStrips:[] as SurfaceStripCollider[],barriers:[] as BarrierSegmentCollider[],metersPerLat:my,metersPerLon:mx,ownsWaterway:()=>true};
emitChannelGeometry([a,b,open],ctx);assert.equal(ctx.promenadeStrips.length,2);assert.ok(ctx.waterBuf.pos.length);
const sys=new WorldCollisionSystem();sys.registerChunk({chunkId:'fixture',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,strips:ctx.promenadeStrips,disks:[],barriers:[],buildings:[],culvertCount:0});
const mesh=new T.Mesh(toBufferGeometry(ctx.coverBuf)!,new T.MeshBasicMaterial({side:T.DoubleSide}));
for(const z of [4.9,4.99,5,5.01,5.1])for(const x of [-.4,0,.4]){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(mesh).find(h=>h.face&&h.face.normal.y>.5);
 const q=p(x,z),support=sys.querySurface(q.lat,q.lon,-.7,-.75);
 assert.ok(hit&&support.hasCollider);assert.ok(Math.abs(hit.point.y-support.elevM)<.003);
}
const outside=p(8,2);assert.equal(sys.querySurface(outside.lat,outside.lon,-.7,-.75).hasCollider,false);
assert.ok(ctx.promenadeStrips.every(s=>s.solidThicknessM===.18&&s.nonEnterableCover));
mesh.geometry.dispose();mesh.material.dispose();
console.log('Finite drainage enclosure, continuous bent slabs, 15 mesh and below-cover recovery probes, open-water controls PASS');

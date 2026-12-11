/**
 * File: tests/layered-surface-support.ts — grouping-independent vertical contact.
 * L3 CPU fixture; controlled geographic triangles, no survey, GPU or gameplay input.
 * Depends on worldCollisionSystem.ts (re-exported types), pedestrianDeckSupport.ts,
 * localWgs84Metric.ts and node:assert/strict. Consumer scripts/validateGeometry.mjs.
 * State: ephemeral collision registry. Degrees and legacy game ASL metres.
 * Deterministic; assert equal split/grouped contacts at three geographic charts.
 * R168: malformed vertical bounds and directional heights fail explicitly, even without candidates.
 * Knowledge: artifacts/r166-layered-support-audit.md, r168-vertical-query-audit.md. Status: scoped regression; no live acceptance.
 */
import assert from 'node:assert/strict';
import {WorldCollisionSystem,type SurfaceStripCollider,type SurfaceDiskCollider,type BuildingCollider} from '../src/planet/worldCollisionSystem.ts';
import {deckTriangleElevation,eligibleSurfaceElevation,type DeckTriangle} from '../src/planet/pedestrianDeckSupport.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
const failures:string[]=[];let checks=0;
function check(label:string,actual:unknown,expected:unknown){
 checks++;if(!Object.is(actual,expected))failures.push(`${label}: ${String(actual)} != ${String(expected)}`);
}
// Identical controlled geometry at different latitudes; no source-specific rules.
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 const p=(east:number,north:number)=>[lat+north/my,lon+east/mx] as const;
 const tri=(h:number):DeckTriangle=>[[...p(-2,-2),h],[...p(2,-2),h],[...p(0,2),h]];
 const lower=tri(2),upper=tri(6),middle=tri(2.25);
 const strip=(triangles:readonly DeckTriangle[]):SurfaceStripCollider=>({lat1:lat-.00002,lon1:lon,lat2:lat+.00002,lon2:lon,halfWidthM:3,startElevM:2,endElevM:2,kind:'road',roadName:'controlled',roadWidthM:6,triangles,solidThicknessM:.25});
 const disk=(triangles:readonly DeckTriangle[]):SurfaceDiskCollider=>({centerLat:lat,centerLon:lon,outerRadiusM:4,innerRadiusM:0,elevM:2,kind:'junction',name:'controlled',triangles});
 const roof=(triangles:readonly DeckTriangle[]):BuildingCollider=>({id:'roof',name:'controlled',ring:[p(-2,-2),p(2,-2),p(0,2)],minLat:lat-.0001,maxLat:lat+.0001,minLon:lon-.0002,maxLon:lon+.0002,baseElevM:0,roofElevM:6,roofTriangles:triangles});
 const registry=(strips:SurfaceStripCollider[],disks:SurfaceDiskCollider[]=[],buildings:BuildingCollider[]=[])=>{
  const sys=new WorldCollisionSystem();sys.registerChunk({chunkId:'controlled',minLat:lat-.001,maxLat:lat+.001,minLon:lon-.001,maxLon:lon+.001,strips,disks,buildings,barriers:[],culvertCount:0});return sys;
 };
 // R168: malformed vertical bounds must never turn a directional query into
 // a spawn/unbounded query. Check populated and empty collections/registries.
 const reject=(label:string,fn:()=>unknown)=>{let rejected=false;try{fn();}catch(e){rejected=e instanceof RangeError;}check(label,rejected,true);};
 for(const bad of [NaN,Infinity,-Infinity]){
  for(const selection of [{maxElevM:bad},{minElevM:bad}]){
   reject('invalid scalar bound',()=>eligibleSurfaceElevation(2,selection));
   reject('invalid triangle bound',()=>deckTriangleElevation([lower,upper],lat,lon,selection));
   reject('invalid empty triangle bound',()=>deckTriangleElevation([],lat,lon,selection));
  }
  for(const sys of [registry([strip([lower,upper])]),registry([], [disk([lower,upper])]),registry([],[],[roof([lower,upper])]),registry([])]){
   reject('invalid directional altitude',()=>sys.querySurface(lat,lon,bad,0));
  }
 }
 reject('reversed scalar interval',()=>eligibleSurfaceElevation(2,{minElevM:3,maxElevM:2}));
 reject('reversed triangle interval',()=>deckTriangleElevation([lower],lat,lon,{minElevM:3,maxElevM:2}));
 reject('reversed empty triangle interval',()=>deckTriangleElevation([],lat,lon,{minElevM:3,maxElevM:2}));
 check('inclusive zero width interval',deckTriangleElevation([lower,upper],lat,lon,{minElevM:2,maxElevM:2}),2);
 check('unbounded default still highest',deckTriangleElevation([lower,upper],lat,lon),6);
 check('finite interval miss',deckTriangleElevation([lower,upper],lat,lon,{minElevM:3,maxElevM:4}),null);
 // Reverse triangle order and compare grouping to separate colliders. A lower
 // surface and a reachable intermediate top must survive an unreachable upper top.
 for(const order of [[lower,middle,upper],[upper,middle,lower]]){
  for(const [kind,grouped,split] of [
   ['strip',registry([strip(order)]),registry(order.map(t=>strip([t])))],
   ['disk',registry([], [disk(order)]),registry([],order.map(t=>disk([t])))],
   ['roof',registry([],[],[roof(order)]),registry([],[],order.map(t=>roof([t])))]] as const){
   const name=`${lat}/${kind}`;
   for(const [alt,expected] of [[1.8,2],[2,2.25],[5.8,6]]){
    check(name+' split',split.querySurface(lat,lon,alt,0).elevM,expected);
    check(name+' grouped',grouped.querySurface(lat,lon,alt,0).elevM,expected);
   }
   check(name+' inaccessible top',grouped.querySurface(lat,lon,1,0).hasCollider,false);
   check(name+' outside triangle',grouped.querySurface(...p(3,3),6,0).hasCollider,false);
   if(kind!=='roof'){
    check(name+' spawn highest',grouped.querySpawnSurface(lat,lon,0).elevM,6);
    check(name+' lowest ground seating',grouped.queryInfrastructureSupportElev(lat,lon),2);
    check(name+' split ground seating',split.queryInfrastructureSupportElev(lat,lon),2);
   }else check(name+' no roof spawn',grouped.querySpawnSurface(lat,lon,0).hasCollider,false);
  }
  // The first slab underside and any occupied slab interval must not be hidden
  // by a higher top. A gap between slabs remains free.
  const grouped=registry([strip([order[0],order[2]])]);
  const split=registry([strip([lower]),strip([upper])]);
  for(const sys of [grouped,split]){
   check('lower camera occupied',sys.isCameraObstructed(lat,lon,1.9,.05),true);
   check('upper camera occupied',sys.isCameraObstructed(lat,lon,5.9,.05),true);
   check('camera free gap',sys.isCameraObstructed(lat,lon,4,.05),false);
   check('first ceiling underside',sys.queryInteriorCeiling(lat,lon,1,7),1.75);
   check('upper ceiling underside',sys.queryInteriorCeiling(lat,lon,3,7),5.75);
   check('no ceiling in gap',sys.queryInteriorCeiling(lat,lon,3,4),null);
  }
  // Default diagnostic highest and deliberate drainage recovery are retained.
  check('unbounded top',deckTriangleElevation(order,lat,lon),6);
  const cover={...strip(order),kind:'culvert' as const,nonEnterableCover:true};
  check('nonenterable cover recovery',registry([cover]).querySurface(lat,lon,0,0).elevM,6);
 }
}
console.log('LAYERED_SURFACE_SUPPORT',JSON.stringify({checks,failures:failures.length,examples:failures.slice(0,12)}));
assert.deepEqual(failures,[],'Physical contact must be independent of triangle grouping');

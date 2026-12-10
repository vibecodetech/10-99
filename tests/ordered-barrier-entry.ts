/**
 * File: tests/ordered-barrier-entry.ts — global first finite-contact regression.
 * Purpose: reproduce registration-order tunneling on bounded movement.
 * Responsibility: registry-level physical stop, normal, height and activation
 * controls across independent local metre charts. No renderer or survey.
 * Depends on src/planet/worldCollisionSystem.ts, src/geodesy/localWgs84Metric.ts,
 * node:assert/strict; consumed by scripts/validateGeometry.mjs.
 * Deterministic fixture only, ephemeral registry state; WGS84 degrees, EN metres,
 * ASL. First entering contact must not depend on barrier/chunk insertion order.
 * Failure: nonzero assertion; knowledge geodesy-physics.md, CHANGELOG.md.
 * Status: R44 candidate; browser and pinned build validation outstanding.
 */
import assert from 'node:assert/strict';
import {WorldCollisionSystem,type BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
const radius=.34, height=1;
const kinds:BarrierSegmentCollider['kind'][]=['building_wall','bridge_railing','canal_railing','seawall','vehicle_body'];
const tally={earliest:0,stop:0,order:0,farOnly:0,above:0,clear:0,normal:0};
const failures:Record<string,number>={};
function check(key:keyof typeof tally,pass:boolean){tally[key]++;if(!pass)failures[key]=(failures[key]??0)+1;}
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 for(const rotation of [0,Math.PI/6,Math.PI/2,Math.PI])for(const kind of kinds)for(const reverse of [false,true]){
  const u=Math.cos(rotation),v=Math.sin(rotation);
  const geo=(x:number,y:number)=>[lat+(x*v+y*u)/my,lon+(x*u-y*v)/mx] as const;
  const bar=(a:readonly [number,number],b:readonly [number,number],k:BarrierSegmentCollider['kind']):BarrierSegmentCollider=>{
   const [lat1,lon1]=geo(...(reverse?b:a)),[lat2,lon2]=geo(...(reverse?a:b));
   return {lat1,lon1,lat2,lon2,baseElevM:1,topElevM:3,thicknessM:0,kind:k};
  };
  const farKind=kinds[(kinds.indexOf(kind)+1)%kinds.length];
  const near=bar([.9,-.4],[.9,-.2],kind),far=bar([1.5-Math.sqrt(3),-1],[1.5+Math.sqrt(3),1],farKind);
  const from=geo(0,0),to=geo(3,0);
  const expected=.9-Math.sqrt(radius**2-.2**2);
  // Test both local barrier orders and both separately streamed chunk orders.
  // The analytical near cap enters first, independent of the farther diagonal.
  const run=(separate:boolean,reversed:boolean,mode:'both'|'far'|'above'|'clear'='both')=>{
   const sys=new WorldCollisionSystem();
   const register=(id:string,barriers:BarrierSegmentCollider[])=>sys.registerChunk({chunkId:id,
    minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,strips:[],disks:[],buildings:[],culvertCount:0,barriers});
   const pairs=[{id:'near',b:near},{id:'far',b:far}];if(reversed)pairs.reverse();
   if(separate)for(const p of pairs)register(p.id,[p.b]);else register('joint',pairs.map(p=>p.b));
   if(mode==='far'){if(separate)sys.setChunkActive('near',false);else register('joint',[far]);}
   const hit=mode==='clear'?sys.resolveHorizontalMovement(...geo(-.5,-1.8),...geo(3,-1.8),height,radius):
    sys.resolveHorizontalMovement(...from,...to,mode==='above'?4:height,radius);
   const e=(hit.lonDeg-lon)*mx,n=(hit.latDeg-lat)*my;
   return {hit,x:e*u+n*v,y:-e*v+n*u,nx:hit.normalEast*u+hit.normalNorth*v,ny:-hit.normalEast*v+hit.normalNorth*u};
  };
  const first=run(false,false);
  for(const separate of [false,true])for(const reversed of [false,true]){
   const p=run(separate,reversed);
   check('earliest',p.hit.blocked&&p.hit.hitKind===kind);
   check('stop',p.x<=expected+1e-5&&p.x>=expected-.04&&Math.abs(p.y)<.03&&Math.hypot(p.x-.9,p.y+.2)>=radius-1e-5);
   check('order',Math.hypot(p.x-first.x,p.y-first.y)<1e-5&&p.hit.hitKind===first.hit.hitKind);
   check('normal',Math.abs(p.nx+Math.sqrt(radius**2-.2**2)/radius)<1e-5&&Math.abs(p.ny-.2/radius)<1e-5);
  }
  const later=run(true,true,'far');check('farOnly',later.hit.blocked&&later.hit.hitKind===farKind);
  check('above',!run(true,true,'above').hit.blocked);
  check('clear',!run(true,true,'clear').hit.blocked);
 }
}
console.log('ORDERED_BARRIER_ENTRY',JSON.stringify({tally,failures}));
assert.deepEqual(failures,{},'first physical contact must not depend on registration order');

// Starting overlap is distinct from an entering sweep. A later face must
// not hide a legacy crossing of the already-overlapped face. Clear retreat
// from that face must still be allowed, including across chunk order changes.
let overlap=0,retreat=0;
const overlapFailures:Record<string,number>={};
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 for(const theta of [0,Math.PI/6,Math.PI/2,Math.PI])for(const kind of kinds)for(const reverse of [false,true]){
  const u=Math.cos(theta),v=Math.sin(theta);
  const geo=(x:number,y:number)=>[lat+(x*v+y*u)/my,lon+(x*u-y*v)/mx] as const;
  const bar=(x:number,k:BarrierSegmentCollider['kind'])=>{
   const [lat1,lon1]=geo(x,-1),[lat2,lon2]=geo(x,1);
   return {lat1,lon1,lat2,lon2,baseElevM:1,topElevM:3,thicknessM:0,kind:k};
  };
  const sys=new WorldCollisionSystem(),bars=[bar(0,kind),bar(1,kinds[(kinds.indexOf(kind)+1)%kinds.length])];if(reverse)bars.reverse();
  sys.registerChunk({chunkId:'overlap',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,
   barriers:bars,strips:[],disks:[],buildings:[],culvertCount:0});
  const hit=sys.resolveHorizontalMovement(...geo(-.1,0),...geo(2,0),height,radius);
  const x=(hit.lonDeg-lon)*mx*u+(hit.latDeg-lat)*my*v;
  overlap++;if(!(hit.blocked&&hit.hitKind===kind&&x<=-radius+1e-5))overlapFailures.cross=(overlapFailures.cross??0)+1;
  const clear=sys.resolveHorizontalMovement(...geo(-.1,0),...geo(-1,0),height,radius);
  retreat++;if(clear.blocked)overlapFailures.retreat=(overlapFailures.retreat??0)+1;
 }
}
console.log('INITIAL_OVERLAP_ORDER',JSON.stringify({overlap,retreat,failures:overlapFailures}));
assert.deepEqual(overlapFailures,{});

// Different thicknesses and simultaneous contact times are independent of
// centreline position. The thick farther face may physically enter first.
let ties=0,thickness=0;
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 for(const theta of [0,Math.PI/6,Math.PI/2,Math.PI]){
  const u=Math.cos(theta),v=Math.sin(theta);
  const geo=(x:number,y:number)=>[lat+(x*v+y*u)/my,lon+(x*u-y*v)/mx] as const;
  const bar=(a:readonly [number,number],b:readonly [number,number],kind:BarrierSegmentCollider['kind'],thicknessM=0)=>{
   const [lat1,lon1]=geo(...a),[lat2,lon2]=geo(...b);
   return {lat1,lon1,lat2,lon2,baseElevM:1,topElevM:3,thicknessM,kind};
  };
  const move=(bars:BarrierSegmentCollider[],from:readonly [number,number],to:readonly [number,number])=>{
   const sys=new WorldCollisionSystem();sys.registerChunk({chunkId:'tie',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,
    barriers:bars,strips:[],disks:[],buildings:[],culvertCount:0});
   return sys.resolveHorizontalMovement(...geo(...from),...geo(...to),height,radius);
  };
  const corner=[bar([0,-2],[0,2],'bridge_railing'),bar([-2,0],[2,0],'building_wall')];
  const a=move(corner,[-1,-1],[1,1]),b=move([...corner].reverse(),[-1,-1],[1,1]);
  assert.ok(a.blocked&&b.blocked);assert.deepEqual(a,b);ties++;
  const pair=[bar([.7,-2],[.7,2],'bridge_railing'),bar([.9,-2],[.9,2],'seawall',.6)];
  for(const order of [pair,[...pair].reverse()]){
   const p=move(order,[0,0],[2,0]);
   const x=(p.lonDeg-lon)*mx*u+(p.latDeg-lat)*my*v;
   assert.ok(p.blocked&&p.hitKind==='seawall');assert.ok(Math.abs(x-(.9-.34-.3-.015))<1e-5);thickness++;
  }
 }
}
console.log('ORDERED_BARRIER_TIE_THICKNESS_PASS',JSON.stringify({ties,thickness}));

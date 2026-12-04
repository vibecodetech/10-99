/**
 * File: tests/graded-barrier-sweep.ts — vertically admitted finite movement.
 * Purpose: reproduce R42's whole-face rejection when an initial low/high
 * contact hides a later vertically occupied portion of the same face.
 * Responsibilities: actual registry traversal, slope/reversal/height controls
 * and independent horizontal stop measurements; no renderer or 3D CCD claim.
 * Depends on worldCollisionSystem.ts, gradedBarrierContact.ts,
 * localWgs84Metric.ts, node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. WGS84 degrees, EN metres and ASL.
 * State: ephemeral fixtures; deterministic, no IO except diagnostic stdout.
 * Invariant: any vertically admitted finite face must intercept a bounded
 * sweep; clear low/overhead/offset routes must not acquire phantom barriers.
 * Failure: report each category before asserting zero failures.
 * Knowledge geodesy-physics.md, consolidated-repair-working.md; CHANGELOG.md.
 * Status: R43 local regression; pinned Cloudflare/browser acceptance pending.
 */
import assert from 'node:assert/strict';
import {WorldCollisionSystem,type BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {gradedBarrierContact} from '../src/planet/gradedBarrierContact.ts';

const kinds:BarrierSegmentCollider['kind'][]=['building_wall','bridge_railing','canal_railing','seawall','vehicle_body'];
const radius=.34, altitude=1;
const tally={risingTop:0,fallingBase:0,sill:0,clearLow:0,clearOverhead:0,clearOffset:0,reverse:0,stopChecks:0};
const failures:Record<string,number>={};
// Accumulate every independent witness so the old implementation's full
// failure inventory is available, rather than stopping at the first case.
function check(key:keyof typeof tally,pass:boolean){tally[key]++;if(!pass)failures[key]=(failures[key]??0)+1;}

for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 for(const theta of [0,Math.PI/6,Math.PI/2,Math.PI]){
  const u=Math.cos(theta),v=Math.sin(theta);
  const geo=(x:number,y:number)=>({lat:lat+(x*v+y*u)/my,lon:lon+(x*u-y*v)/mx});
  const local=(p:{latDeg:number;lonDeg:number})=>{const x=(p.lonDeg-lon)*mx,y=(p.latDeg-lat)*my;return {x:x*u+y*v,y:-x*v+y*u};};
  for(const kind of kinds)for(const reverse of [false,true]){
   const sys=new WorldCollisionSystem();
   const setup=(base:number,top:number,endBase:number,endTop:number)=>{
    // Reverse the stored source endpoints and their elevations, not the
    // physical wall. Admission must be independent of digitization order.
    const a=geo(reverse?1:-1,0),b=geo(reverse?-1:1,0);
    const bar:BarrierSegmentCollider={lat1:a.lat,lon1:a.lon,lat2:b.lat,lon2:b.lon,
     baseElevM:reverse?endBase:base,topElevM:reverse?endTop:top,
     endBaseElevM:reverse?base:endBase,endTopElevM:reverse?top:endTop,thicknessM:0,kind};
    sys.registerChunk({chunkId:'graded',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,
     strips:[],disks:[],buildings:[],barriers:[bar],culvertCount:0});
   };
   const move=(x1:number,y1:number,x2:number,y2:number,h=altitude)=>{
    const a=geo(x1,y1),b=geo(x2,y2);return sys.resolveHorizontalMovement(a.lat,a.lon,b.lat,b.lon,h,radius);
   };
   // Independent expected active-start station: top(x)=1+(x+1)/2,
   // player foot=1.14, hence x=-.72. At y=.20, horizontal cap entry
   // occurs another sqrt(r^2-y^2) metres earlier.
   setup(0,1,0,2);
   const hit=move(-1.6,.2,1.6,.2),p=local(hit);
   check('risingTop',hit.blocked&&hit.hitKind===kind);
   check('stopChecks',hit.blocked&&p.x<=-.72-Math.sqrt(radius**2-.2**2)+1e-5&&Math.hypot(p.x+.72,p.y)>=radius-1e-5);
   check('clearLow',!move(-1.6,.2,-1.1,.2).blocked);
   check('clearOffset',!move(-1.6,.6,1.6,.6).blocked);
   check('reverse',move(1.6,.2,-1.6,.2).blocked);
   // An overhead face becomes reachable when its base drops to the head
   // elevation 2.68. The first untrimmed cap is entirely above the player.
   setup(3,4,1,4);
   const overhead=move(-1.6,.2,1.6,.2),q=local(overhead);
   check('fallingBase',overhead.blocked&&overhead.hitKind===kind);
   check('stopChecks',overhead.blocked&&q.x<=-.68-Math.sqrt(radius**2-.2**2)+1e-5&&Math.hypot(q.x+.68,q.y)>=radius-1e-5);
   check('clearOverhead',!move(-1.6,.2,-1.1,.2).blocked);
   // Preserve the existing short-masonry tolerance, but clip it at the
   // station where the sill stops being traversable rather than discarding
   // the entire sloping sill. Other barrier kinds do not use this exception.
   if(kind==='building_wall'){
    setup(1,1.14,1,1.17);
    check('sill',move(-1.6,.2,1.6,.2).blocked);
   }
   sys.unregisterChunk('graded');
  }
 }
}
console.log('GRADED_BARRIER_SWEEP',JSON.stringify({tally,failures}));
assert.deepEqual(failures,{},'vertically admitted finite barrier contacts');

// The inclusive foot/head boundary can admit one actual endpoint without
// admitting any finite length of the rest of the graded source face.
let singleton=0,split=0,invalid=0;
for(const reverse of [false,true]){
 const foot=altitude+.14,head=altitude+1.68;
 const contact=(kind:BarrierSegmentCollider['kind'],base:number,top:number,endBase:number,endTop:number,
  fromX:number,fromY:number,ax:number,ay:number,bx:number,by:number,sweep=true)=>gradedBarrierContact({kind,
   baseElevM:reverse?endBase:base,topElevM:reverse?endTop:top,
   endBaseElevM:reverse?base:endBase,endTopElevM:reverse?top:endTop},foot,head,
   reverse?bx:ax,reverse?by:ay,reverse?ax:bx,reverse?ay:by,fromX,fromY,radius,sweep);
 // Top equals the foot only at the actual terminal point. Test a swept
 // rounded contact and an independent exact endpoint normal/stop distance.
 const hit=contact('seawall',0,1,0,foot,0,-1.4,-1.9,-.7,.1,-.7);
 assert.ok(hit&&hit.correctionX!==undefined&&hit.correctionY!==undefined);
 assert.equal(hit.t,reverse?0:1);assert.ok(hit.correctionY<-.7);
 assert.ok(Math.hypot(hit.correctionX-.1,hit.correctionY+.7)>=radius);
 assert.equal(contact('seawall',0,1,0,foot,0,-1.4,-2.6,-.7,-.6,-.7),null);
 // A descending overhead face touches the head only at its low endpoint.
 assert.ok(contact('bridge_railing',3,4,head,4,0,-1.4,-1.9,-.7,.1,-.7));
 singleton+=3;
 // Opposing sill-height and top slopes can create two disjoint admitted
 // intervals. The broad middle gap must be physically clear.
 assert.equal(contact('building_wall',.989,1.141,1.006,1.146,0,0,-2,.1,2,.1,false),null);
 assert.ok(contact('building_wall',.989,1.141,1.006,1.146,0,0,-.2,.1,3.8,.1,false));
 assert.ok(contact('building_wall',.989,1.141,1.006,1.146,0,0,-3.8,.1,.2,.1,false));
 split+=3;
 // An originally degenerate segment remains nonphysical even if its
 // height spans the body; invalid height ordering is an explicit error.
 assert.equal(contact('seawall',0,3,0,3,0,-1,0,-.5,0,-.5),null);
 assert.throws(()=>contact('seawall',3,1,0,3,0,-1,-1,-.5,1,-.5));
 invalid+=2;
}
console.log('GRADED_BARRIER_BOUNDARY_PASS',JSON.stringify({singleton,split,invalid}));

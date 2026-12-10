/**
 * File: src/planet/buildingRoomPartitions.ts — provisional physical room divider.
 * L3 construction; owns a deterministic candidate partition, not source plans,
 * player state or persistent assets. Caller owns mesh/barrier/door arrays.
 * Depends on buildingInteriorShell.ts, buildingDoorGeometry.ts, buildingStairPlan.ts,
 * buildingGroundWindows.ts, chunkGeometryUtils.ts and worldCollisionSystem.ts types.
 * Consumers: chunkBuildingBuilder.ts, tests/building-room-partitions.ts.
 * buildingAperture.ts reserves mapped exterior positions; new room doors remain centered.
 * Public planRoomPartition, emitRoomPartition; east/up/south metres, WGS84 ASL.
 * Strict convex four-edge footprint, two clear regions, genuine hinged door,
 * reserved exterior apertures, entry sweep, stairs and landings. No cut through
 * a window or stairwell. No IO, source mutation, invented surveyed room use,
 * furniture, fire code or guarantee that all real rooms are reconstructed.
 * Failure: return null for unsupported layout, never emit a floating divider.
 * Knowledge world-reconstruction.md; Issue #1; CHANGELOG v0.1.26-alpha.
 * Status experimental, inferred layout; CI/live acceptance pending.
 */
import {doorInterval} from './buildingAperture.ts';
import {emitInteriorWallEdge,type InteriorPoint,type InteriorShell} from './buildingInteriorShell.ts';
import {createEntryDoor,type DoorDefinition} from './buildingDoorGeometry.ts';
import {stairPoint,type TwoStoreyPlan} from './buildingStairPlan.ts';
import {planGroundWindows} from './buildingGroundWindows.ts';
import type {PosNormUvColBuf} from './chunkGeometryUtils.ts';
import type {BarrierSegmentCollider} from './worldCollisionSystem.ts';

export type RoomPartition={a:InteriorPoint;b:InteriorPoint;shell:InteriorShell;door:DoorDefinition};
type Input={id:string;level:number;ring:readonly InteriorPoint[];shell:InteriorShell;
 exteriorDoor:DoorDefinition;flights:readonly TwoStoreyPlan[];wideWindows:boolean};
const WIDTH=1.05,HEIGHT=2.10,MIN_ROOM_DEPTH=3,MIN_PARTITION=3.6;
const length=(a:InteriorPoint,b:InteriorPoint)=>Math.hypot(b.e-a.e,b.s-a.s);
const cross=(a:InteriorPoint,b:InteriorPoint,c:InteriorPoint)=>(b.e-a.e)*(c.s-a.s)-(b.s-a.s)*(c.e-a.e);
const lerp=(a:InteriorPoint,b:InteriorPoint,t:number)=>({e:a.e+(b.e-a.e)*t,s:a.s+(b.s-a.s)*t});

/** Convexity and all edge lengths matter: a partition may touch the real
 * exterior walls but never run outside an inset or across an invalid polygon. */
function convex(ring:readonly InteriorPoint[]):boolean{
 if(ring.length!==4||ring.some(p=>!Number.isFinite(p.e)||!Number.isFinite(p.s)))return false;
 const sign=Math.sign(cross(ring[0],ring[1],ring[2]));
 return sign!==0&&ring.every((p,i)=>ring.every((q,j)=>j===i||j===(i+1)%4||
  cross(p,ring[(i+1)%4],q)*sign>1e-6));
}
function openingClear(c:Input,index:number,along:number,len:number):boolean{
 // The same facade planner owns actual apertures; reserve jamb clearance.
 if(index===c.shell.entryEdge){const d=doorInterval(len,c.shell.doorWidth,c.shell.doorCenterM);if(!d||along>d.start-.35&&along<d.end+.35)return false;}
 return planGroundWindows(len,c.shell,index,c.wideWindows).every(w=>along<w.start-.30||along>w.end+.30);
}
function flightClear(a:InteriorPoint,b:InteriorPoint,flight:TwoStoreyPlan):boolean{
 const len=length(a,b),half=flight.width/2+.35;
 const corners=[stairPoint(flight,-1.5,-half),stairPoint(flight,-1.5,half),
  stairPoint(flight,flight.run+1.5,-half),stairPoint(flight,flight.run+1.5,half)];
 const signed=corners.map(p=>cross(a,b,p)/len);
 // Reject any cut through the expanded flight/landing rectangle.
 return signed.every(d=>d>.30)||signed.every(d=>d<-.30);
}
/** Reserve a complete wall-to-wall cut with two occupiable sides. The candidate
 * has at least three metres perpendicular room depth at each exterior corner;
 * the open leaf fits on either side with margin. No implied bedroom/kitchen. */
export function planRoomPartition(c:Input):RoomPartition|null{
 const {ring,shell}=c;
 if(!convex(ring)||shell.ceilingY-shell.floorY<HEIGHT+.30)return null;
 for(const index of [0,1]){
  const opposite=(index+2)%4,p=ring[index],q=ring[(index+1)%4],r=ring[opposite],s=ring[(opposite+1)%4];
  const l1=length(p,q),l2=length(r,s);
  for(const t of [.5,.35,.65,.25,.75,.4,.6,.3,.7]){
   const a=lerp(p,q,t),b=lerp(s,r,t),len=length(a,b);
   if(len<MIN_PARTITION||!openingClear(c,index,l1*t,l1)||!openingClear(c,opposite,l2*(1-t),l2))continue;
   // Actual perpendicular distances avoid fitting a cramped wedge in a skewed ring.
   const ds=ring.map(v=>cross(a,b,v)/len);
   if(ds.filter(d=>d>=MIN_ROOM_DEPTH).length!==2||ds.filter(d=>d<=-MIN_ROOM_DEPTH).length!==2)continue;
   if(!c.flights.every(f=>flightClear(a,b,f)))continue;
   const d=c.exteriorDoor,entry={e:d.hinge.e+d.ux*d.width/2,s:d.hinge.s+d.uz*d.width/2};
   if(c.level===0&&Math.abs(cross(a,b,entry)/len)<d.width+1.10)continue;
   // Reuse the existing finite wall and hinged door contracts. A full-width
   // door opening is reserved in the middle of the actual partition.
   const divider={...shell,entryEdge:0,doorCenterM:undefined,doorWidth:WIDTH,doorHeight:HEIGHT};
   const leaf=createEntryDoor(c.id+':room:'+c.level,[a,b],divider);
   return {a,b,shell:divider,door:leaf};
  }
 }
 return null;
}
/** The door runtime receives the actual leaf only after the wall aperture has
 * been emitted. Static jamb/lintel collision comes from the same wall mesh. */
export function emitRoomPartition(buf:PosNormUvColBuf,barriers:BarrierSegmentCollider[],p:RoomPartition):DoorDefinition{
 emitInteriorWallEdge(buf,barriers,p.shell,p.a,p.b,0,[.88,.85,.80]);
 return p.door;
}

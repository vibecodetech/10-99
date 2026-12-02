/**
 * File: src/planet/buildingDoorGeometry.ts — physical hinged door contract.
 * L3 construction; owns immutable door definitions, not interaction or persistence.
 * Depends on buildingInteriorShell.ts types, chunkGeometryUtils.ts, ../constants.ts,
 * worldCollisionSystem.ts types; consumers chunkBuildingBuilder.ts, buildingDoorRuntime.ts,
 * tests/building-openings.ts. Public createEntryDoor, doorPose, doorBarrier, emitDoorGeometry, doorMesh,
 * doorInteractionDistance, doorSweepClear. Local east/up/south metres, WGS84 ASL.
 * Deterministic, no IO. A single pose determines visible leaf and finite collider.
 * Inferred exterior and interior partition doors; no surveyed style, lock or animation.
 * buildingAperture.ts supplies identical wall/leaf opening interval, including mapped offset.
 * Door remains initially open for compatibility. buildingRoomPartitions.ts supplies
 * distinct per-floor IDs and actual wall openings; tests building-room-partitions.ts.
 * Fail invalid geometry explicitly. Knowledge gameplay.md/world-reconstruction.md;
 * CHANGELOG.md v0.1.18-alpha; batched consumer buildingDoorBatch.ts. Status experimental.
 */
import {doorInterval} from './buildingAperture.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import type {InteriorPoint,InteriorShell} from './buildingInteriorShell.ts';
import {createPosNormUvColBuf,pushColoredBox,toColoredBufferGeometry,type PosNormUvColBuf} from './chunkGeometryUtils.ts';
import type {BarrierSegmentCollider} from './worldCollisionSystem.ts';
import type {GeodeticCoord} from '../types.ts';

export type DoorDefinition={id:string;name:string;hinge:InteriorPoint;ux:number;uz:number;
 width:number;height:number;floorY:number;lat:number;lon:number;my:number;mx:number};
export const DOOR_THICKNESS_M=.08;

export function createEntryDoor(id:string,ring:readonly InteriorPoint[],shell:InteriorShell):DoorDefinition{
 const a=ring[shell.entryEdge],b=ring[(shell.entryEdge+1)%ring.length];
 const dx=b.e-a.e,dz=b.s-a.s,len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len;
 const interval=doorInterval(len,shell.doorWidth,shell.doorCenterM);
 if(!interval)throw Error('Invalid physical door '+id);
 const {start}=interval;
 return {id:id+':entry:'+shell.entryEdge,name:shell.name,hinge:{e:a.e+ux*start,s:a.s+uz*start},
  ux,uz,width:shell.doorWidth,height:shell.doorHeight,floorY:shell.floorY,
  lat:shell.lat,lon:shell.lon,my:shell.my,mx:shell.mx};
}

/** Clockwise footprint: right-hand normal points inward in east/south axes. */
export function doorPose(d:DoorDefinition,open:boolean){
 const ux=open?d.uz:d.ux,uz=open?-d.ux:d.uz;
 return {a:d.hinge,b:{e:d.hinge.e+ux*d.width,s:d.hinge.s+uz*d.width},ux,uz};
}
function geo(d:DoorDefinition,p:InteriorPoint,y:number){
 return {lat:d.lat-p.s/d.my,lon:d.lon+p.e/d.mx,alt:y+(p.e*p.e+p.s*p.s)/(2*WGS84_MEAN_RADIUS)};
}

/** Physical collision and visual leaf share identical endpoints and thickness. */
export function doorBarrier(d:DoorDefinition,open:boolean):BarrierSegmentCollider{
 const {a,b}=doorPose(d,open),p=geo(d,a,d.floorY),q=geo(d,b,d.floorY);
 return {lat1:p.lat,lon1:p.lon,lat2:q.lat,lon2:q.lon,baseElevM:p.alt,endBaseElevM:q.alt,
  topElevM:p.alt+d.height,endTopElevM:q.alt+d.height,thicknessM:DOOR_THICKNESS_M,kind:'building_wall'};
}
/** Emit a leaf into an existing batch; no per-door mesh allocation required. */
export function emitDoorGeometry(buf:PosNormUvColBuf,d:DoorDefinition,open:boolean):void{
 const {a,b,ux,uz}=doorPose(d,open);
 const e=(a.e+b.e)/2,z=(a.s+b.s)/2;
 // A physical leaf with small contrasting handle on both faces.
 pushColoredBox(buf,e,d.floorY+d.height/2,z,-uz,ux,d.width,d.height,DOOR_THICKNESS_M,.48,.31,.18);
 const h=d.width-.15;
 for(const side of [-1,1])pushColoredBox(buf,a.e+ux*h-uz*side*.065,d.floorY+1.02,a.s+uz*h+ux*side*.065,-uz,ux,.14,.045,.05,.76,.73,.65);
}
/** A single pose buffer for the changed door only, not all resident doors. */
export function doorMesh(d:DoorDefinition,open:boolean){
 const buf=createPosNormUvColBuf();emitDoorGeometry(buf,d,open);
 const mesh=toColoredBufferGeometry(buf);
 if(!mesh)throw Error('Door geometry missing '+d.id);
 return mesh;
}
function localPlayer(d:DoorDefinition,p:GeodeticCoord){
 const e=(p.lonDeg-d.lon)*d.mx,z=-(p.latDeg-d.lat)*d.my;
 return {e,z,y:p.altMeters-(e*e+z*z)/(2*WGS84_MEAN_RADIUS)};
}
export function doorInteractionDistance(d:DoorDefinition,p:GeodeticCoord):number{
 const q=localPlayer(d,p);
 if(Math.abs(q.y-d.floorY)>.65)return Infinity;
 return Math.hypot(q.e-d.hinge.e-d.ux*d.width/2,q.z-d.hinge.s-d.uz*d.width/2);
}
/** Conservative player capsule guard for the full inward quarter-circle sweep.
 * It rejects a switch while the player occupies the leaf path. Static object
 * sweep/other actors and animated hinges are later mechanics. */
export function doorSweepClear(d:DoorDefinition,p:GeodeticCoord):boolean{
 const q=localPlayer(d,p),e=q.e-d.hinge.e,z=q.z-d.hinge.s;
 const along=e*d.ux+z*d.uz,inward=e*d.uz-z*d.ux,pad=.45;
 return along< -pad||inward< -pad||Math.hypot(e,z)>d.width+pad;
}

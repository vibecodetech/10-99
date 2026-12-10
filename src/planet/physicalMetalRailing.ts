/**
 * File: src/planet/physicalMetalRailing.ts — shared finite metal railing.
 * L3 mesh/collision emission; caller owns buffers and registry.
 * Depends on chunkSlopedBeam.ts, chunkGeometryUtils.ts, worldCollisionSystem.ts type.
 * Consumers chunkChannelGeometry.ts and chunkCulvertStructures.ts.
 * Public emitPhysicalMetalRailing. Local east/up/south metres, endpoints WGS84
 * degrees and ASL. Deterministic, no IO, no source modification.
 * Geometry and conservative continuous horizontal barrier share endpoints,
 * base and upper extent. Posts and two beams, sloping endpoints supported.
 * Non-responsibilities: material selection, evidence, topology, crash rating,
 * individual bar-gap physics. Invalid dimensions fail explicitly.
 * Tests waterway-rail-policy.ts, physical-corridor-surfaces.ts; CHANGELOG v0.1.31.
 * Status provisional metal profile; actual construction/owner acceptance pending.
 */
import {emitSlopedBeam} from './chunkSlopedBeam.ts';
import {pushBox,type PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {BarrierSegmentCollider} from './worldCollisionSystem.ts';
type Point={x:number;y:number;z:number;lat:number;lon:number;asl:number};
type Input={a:Point;b:Point;heightM:number;postSpacingM:number};
export function emitPhysicalMetalRailing(buf:PosNormUvBuf,barriers:BarrierSegmentCollider[],c:Input):void{
 const {a,b,heightM:h,postSpacingM:spacing}=c,dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
 if(![...Object.values(a),...Object.values(b),h,spacing].every(Number.isFinite)||h<.6||h>2.5||spacing<.3||spacing>5||len<.01)
  throw Error('Invalid physical metal railing');
 const ux=dx/len,uz=dz/len;
 // Top beam and post terminate at exactly the registered upper height.
 for(const y of [h*.48,h-.045])emitSlopedBeam(buf,{...a,y:a.y+y},{...b,y:b.y+y},.08,.09);
 // Use no arbitrary maximum post count that would increase spacing on long banks.
 const count=Math.ceil(len/spacing)+1;
 for(let i=0;i<count;i++){
  const t=i/(count-1);
  pushBox(buf,a.x+dx*t,a.y+(b.y-a.y)*t+h/2-.03,a.z+dz*t,ux,uz,.09,h+.06,.09);
 }
 barriers.push({lat1:a.lat,lon1:a.lon,lat2:b.lat,lon2:b.lon,baseElevM:a.asl,endBaseElevM:b.asl,
  topElevM:a.asl+h,endTopElevM:b.asl+h,thicknessM:.09,kind:'canal_railing'});
}

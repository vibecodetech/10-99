/**
 * File: src/planet/nativeGroundClearance.ts — actual ground footprint clearance.
 * L3 read-only temporary index built from emitted support triangles. Depends on
 * finiteBoundsIndex.ts, civilGroundAssemblyCodec.ts, civilPhysicalBuffer.ts,
 * civilFootprintGeometry.ts. Consumers narcoChunk3dManager.ts, chunkPhysicalOccupancy.ts,
 * chunkUrbanPropsBuilder.ts (callback). Public createNativeGroundClearance.
 * Local east/south metres, WGS84 [lat,lon,ASL]. Deterministic, no source mutation,
 * IO, rendering or collision state. Query uses finite triangle and finite
 * edge distances; broad-phase boxes never decide occupancy. Conservative
 * prop clearance covers every native ground role, including landscaped tops;
 * actual source-authorized furniture is a separate construction task.
 * Tests civil-native-occupancy.ts; knowledge notes/continuation.md. Staged.
 */
import {FiniteBoundsIndex} from './finiteBoundsIndex.ts';
import {groundLocal,requireGroundChart} from './civilGroundAssemblyCodec.ts';
import type {CivilGeoTriangle,CivilPhysicalChart} from './civilPhysicalBuffer.ts';
import {civilArea,type CivilXZ} from './civilFootprintGeometry.ts';
export type NativeGroundClearance=(x:number,z:number,radiusM:number)=>boolean;
const cross=(a:CivilXZ,b:CivilXZ,p:CivilXZ)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
/** Distance to a finite triangle, not to an infinite road axis. */
function distanceToTriangle(p:CivilXZ,t:readonly CivilXZ[]):number{
 const sign=Math.sign(civilArea(t));
 if(t.every((a,i)=>sign*cross(a,t[(i+1)%3],p)>=0))return 0;
 let closest=Infinity;
 for(let i=0;i<3;i++){
  const a=t[i],b=t[(i+1)%3],dx=b.x-a.x,dz=b.z-a.z,ls=dx*dx+dz*dz;
  const f=ls?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/ls)):0;
  closest=Math.min(closest,Math.hypot(p.x-a.x-f*dx,p.z-a.z-f*dz));
 }
 return closest;
}
/** Index exactly the accepted physical ground tops after the transactional
 * swap. No geometry is generated or permanently modified by this query. */
export function createNativeGroundClearance(triangles:readonly CivilGeoTriangle[],chart:CivilPhysicalChart):NativeGroundClearance{
 requireGroundChart(chart);
 if(!triangles.length)throw Error('Native ground clearance has no physical triangles');
 const entries=triangles.map(t=>{
  const ring=t.map(v=>groundLocal(v,chart));
  if(ring.length!==3||Math.abs(civilArea(ring))<=1e-9)throw Error('Degenerate native ground clearance triangle');
  return {ring,minX:Math.min(...ring.map(p=>p.x)),maxX:Math.max(...ring.map(p=>p.x)),minZ:Math.min(...ring.map(p=>p.z)),maxZ:Math.max(...ring.map(p=>p.z))};
 });
 const index=new FiniteBoundsIndex(entries);
 return (x,z,radiusM)=>{
  if(![x,z,radiusM].every(Number.isFinite)||radiusM<0)throw RangeError('Invalid native ground clearance query');
  const p={x,z};
  return !index.query({minX:x-radiusM,maxX:x+radiusM,minZ:z-radiusM,maxZ:z+radiusM}).some(e=>distanceToTriangle(p,e.ring)<=radiusM);
 };
}

/**
 * File: src/planet/northFrontLanding.ts — exact shared cross-sections of the
 * mapped North Front Street bridge and its two connected approaches.
 * Responsibilities: derive endpoint miter vectors from three immutable ways;
 * identify only the approach segment adjacent to each bridge landing.
 * Non-responsibilities: survey, geometry allocation, terrain grading, source edits.
 * Layer: L2-derived/L3 construction; stateless. Depends on worldRegistryTypes.ts
 * and chunkCorridorTypes.ts; consumers chunkRoadBuilder.ts, chunkBridgeBuilder.ts.
 * Units: local east/south metres, dimensionless unit normals and miter factors.
 * Contract: all three exact source IDs and shared endpoints must exist; a
 * partial resident context returns no special sections. No arbitrary relocation.
 * Failure: malformed complete assembly throws rather than silently joining wrong roads.
 * Tests: tests/north-front-landing.ts, tests/north-front-real-crossing.ts.
 * Knowledge: recording-audit-register.md, CHANGELOG.md. Status: CI pending.
 */
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import {quantizeCoordKey} from './chunkCorridorTypes.ts';
export const NORTH_FRONT_BEFORE='w_30751890',NORTH_FRONT_BRIDGE='w_1092725323',NORTH_FRONT_AFTER='w_1092725322';
export type LandingSection={nx:number;nz:number;scale:number};
export type LandingSections=ReadonlyMap<string,LandingSection>;

export function northFrontLandingSections(roads:readonly NarcoRoad[],my:number,mx:number):LandingSections{
  const before=roads.find(r=>r.id===NORTH_FRONT_BEFORE),bridge=roads.find(r=>r.id===NORTH_FRONT_BRIDGE),after=roads.find(r=>r.id===NORTH_FRONT_AFTER);
  const sections=new Map<string,LandingSection>();
  // A chunk with only the long approach may still emit its existing fallback.
  if(!before||!bridge||!after)return sections;
  if([before,bridge,after].some(r=>r.coords.length<2))throw Error('North Front landing has incomplete source way');
  const key=(p:readonly[number,number])=>quantizeCoordKey(...p);
  const normal=(a:readonly[number,number],b:readonly[number,number])=>{
    const x=(b[1]-a[1])*mx,z=-(b[0]-a[0])*my,len=Math.hypot(x,z);
    if(len<.05)throw Error('Degenerate North Front landing tangent');
    return {nx:-z/len,nz:x/len};
  };
  function join(a:NarcoRoad,b:NarcoRoad){
    const p=a.coords.at(-1)!,q=b.coords[0];
    if(key(p)!==key(q))throw Error('North Front landing source endpoints disagree');
    const n1=normal(a.coords[a.coords.length-2],p),n2=normal(q,b.coords[1]);
    const len=Math.hypot(n1.nx+n2.nx,n1.nz+n2.nz);
    if(len<.15)throw Error('North Front landing reverses direction');
    const nx=(n1.nx+n2.nx)/len,nz=(n1.nz+n2.nz)/len;
    sections.set(key(p),{nx,nz,scale:Math.min(1.75,1/Math.max(.48,nx*n2.nx+nz*n2.nz))});
  }
  join(before,bridge);join(bridge,after);return sections;
}

export function isNorthFrontLandingSegment(id:string,index:number,count:number,sections:LandingSections):boolean{
  return sections.size===2&&((id===NORTH_FRONT_BEFORE&&index===count-1)||(id===NORTH_FRONT_AFTER&&index===0));
}

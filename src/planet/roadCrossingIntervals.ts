/**
 * File: src/planet/roadCrossingIntervals.ts
 * Purpose: finite, angle-aware intersection of sidewalk corridor and vehicle road.
 * Layer L3 topology; pure metre-space interval computation.
 * Depends on no modules; consumer chunkCorridorTopology.ts.
 * Public: sidewalkVehicleCut. Units: local east/south metres, normalized t.
 * Contract: project sidewalk centerline and half-width onto the incoming
 * vehicle rectangle; do not extend an incoming road infinitely past its end.
 * Limits: straight segment approximation, miter/curb survey remains open.
 * Tests: tests/hotel-crossings.ts; CHANGELOG.md (0.1.13-alpha).
 * Status: implemented, CI pending.
 */
type Segment={ax:number;az:number;bx:number;bz:number;len:number;halfW:number};
export function sidewalkVehicleCut(a:Segment,b:Segment,side:-1|1,swWidth:number):[number,number]|null{
 if(a.len<.05||b.len<.05||swWidth<=0)return null;
 const ux=(a.bx-a.ax)/a.len,uz=(a.bz-a.az)/a.len,nx=-uz,nz=ux;
 const vx=(b.bx-b.ax)/b.len,vz=(b.bz-b.az)/b.len,wx=-vz,wz=vx;
 const offset=side*(a.halfW+swWidth/2),x=a.ax+nx*offset-b.ax,z=a.az+nz*offset-b.az;
 let lo=0,hi=1;
 // Clip the sidewalk centreline to an incoming finite rectangle expanded
 // by the sidewalk's projected half-width and a 20 cm construction reserve.
 const clip=(value:number,slope:number,min:number,max:number)=>{
   if(Math.abs(slope)<1e-9)return value>=min&&value<=max;
   const t0=(min-value)/slope,t1=(max-value)/slope;
   lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));return hi>lo;
 };
 const alongPad=.2+swWidth/2*Math.abs(nx*vx+nz*vz);
 const acrossPad=.2+swWidth/2*Math.abs(nx*wx+nz*wz);
 if(!clip(x*vx+z*vz,a.len*(ux*vx+uz*vz),-alongPad,b.len+alongPad))return null;
 if(!clip(x*wx+z*wz,a.len*(ux*wx+uz*wz),-b.halfW-acrossPad,b.halfW+acrossPad))return null;
 return hi>lo?[lo,hi]:null;
}

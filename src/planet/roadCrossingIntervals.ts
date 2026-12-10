/**
 * File: src/planet/roadCrossingIntervals.ts
 * Purpose: global finite pedestrian/vehicle footprint intersection.
 * Owns pure interval math, no rendering/IO or source changes. Consumer: chunkCorridorTopology.ts, roadFootwaySpans.ts.
 * Tests: tests/reality-first.ts; knowledge world-reconstruction.md; CHANGELOG.md (0.1.14-alpha).
 * Layer L3 topology; pure metre-space interval computation.
 * Depends on no modules; consumer chunkCorridorTopology.ts.
 * Public: sidewalkVehicleCut. Units: local east/south metres, normalized t.
 * Contract: project sidewalk centerline and half-width onto the incoming
 * vehicle rectangle; do not extend an incoming road infinitely past its end.
 * v0.1.68 medianVehicleOpenings.ts may supply unit lateral frame for conservative taper cuts.
 * Tests narrow-median-taper.ts. Limits: straight segment approximation, miter/curb survey remains open.
 * Tests: tests/hotel-crossings.ts; CHANGELOG.md (0.1.13-alpha).
 * Status: implemented, CI pending.
 */
type Segment={ax:number;az:number;bx:number;bz:number;len:number;halfW:number};
export function sidewalkVehicleCut(a:Segment,b:Segment,side:-1|1,swWidth:number,reserve=.2):[number,number]|null{
 if(a.len<.05||b.len<.05||swWidth<=0)return null;
 return pedestrianVehicleCut(a,b,side*(a.halfW+swWidth/2),swWidth,reserve);
}
/** A standalone footway has no lateral offset from its own centreline. */
export function footwayVehicleCut(a:Segment,b:Segment,lateral?:{nx:number;nz:number}):[number,number]|null{
 return pedestrianVehicleCut(a,b,0,a.halfW*2,.2,lateral);
}
/** Clip the complete pedestrian ribbon against a finite road rectangle. */
function pedestrianVehicleCut(a:Segment,b:Segment,offset:number,swWidth:number,reserve=.2,lateral?:{nx:number;nz:number}):[number,number]|null{
 if(a.len<.05||b.len<.05||swWidth<=0)return null;
 const ux=(a.bx-a.ax)/a.len,uz=(a.bz-a.az)/a.len,nx=-uz,nz=ux;
 const vx=(b.bx-b.ax)/b.len,vz=(b.bz-b.az)/b.len,wx=-vz,wz=vx;
 const x=a.ax+nx*offset-b.ax,z=a.az+nz*offset-b.az;
 let lo=0,hi=1;
 // Clip the sidewalk centreline to an incoming finite rectangle expanded
 // by the sidewalk's projected half-width and a 20 cm construction reserve.
 const clip=(value:number,slope:number,min:number,max:number)=>{
   if(Math.abs(slope)<1e-9)return value>=min&&value<=max;
   const t0=(min-value)/slope,t1=(max-value)/slope;
   lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));return hi>lo;
 };
 // A tapered median cross-section can be skewed relative to its centerline.
 // Project its maximum width in the original owner frame, not the chord frame.
 const lx=lateral?.nx??nx,lz=lateral?.nz??nz;
 const alongPad=reserve+swWidth/2*Math.abs(lx*vx+lz*vz);
 const acrossPad=reserve+swWidth/2*Math.abs(lx*wx+lz*wz);
 if(!clip(x*vx+z*vz,a.len*(ux*vx+uz*vz),-alongPad,b.len+alongPad))return null;
 if(!clip(x*wx+z*wz,a.len*(ux*wx+uz*wz),-b.halfW-acrossPad,b.halfW+acrossPad))return null;
 return hi>lo?[lo,hi]:null;
}

/** Union bounded cuts and retain only complementary physical path spans. */
export function pedestrianOpenSpans(cuts:readonly (readonly [number,number])[]):[number,number][]{
 const sorted=cuts.map(([a,b]):[number,number]=>[Math.max(0,a),Math.min(1,b)]).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);
 const open:[number,number][]=[];let cursor=0;
 // Do not discard small positive cuts on short or long road segments.
 for(const [a,b] of sorted){if(a>cursor)open.push([cursor,a]);cursor=Math.max(cursor,b);}
 if(cursor<1)open.push([cursor,1]);return open;
}

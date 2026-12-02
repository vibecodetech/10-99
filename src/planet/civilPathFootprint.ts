/**
 * File: src/planet/civilPathFootprint.ts — finite measured/tagged-width paths.
 * L3 pure local geometry. Depends on civilFootprintGeometry.ts; consumers
 * civilConstructionPlan.ts, civilCrossingProjection.ts. Owns transient
 * shared cross-sections, not survey, elevation, materials, collision or IO.
 * Public civilPathSections, civilPathSlice, CivilPathSection. SI metres and normalized lateral fractions.
 * Deterministic. Shared miter sections keep bends and source subdivisions
 * continuous. No extrapolation, arbitrary width or endpoint overhang.
 * Explicitly reject reversing/overfolded paths; no capped-width fallback.
 * Tests civil-physical-footprints.ts, native-crossing-ladder.ts; knowledge world-reconstruction.md.
 * Status: staged, uncommitted; actual route acceptance pending.
 */
import {civilArea,triangulateCivilRing, type CivilXZ} from './civilFootprintGeometry.ts';
export type CivilPathSection={station:number;left:CivilXZ;right:CivilXZ};
const mix=(a:CivilXZ,b:CivilXZ,t:number):CivilXZ=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});

/** The source width is mandatory; unmeasured width is decided upstream. */
export function civilPathSections(input:readonly CivilXZ[],width:number):CivilPathSection[]{
 if(!Number.isFinite(width)||width<=0||width>100)throw RangeError('Invalid civil path width');
 if(input.length>2048)throw Error('Civil path vertex budget exceeded');
 const points:CivilXZ[]=[];
 for(const p of input){
  if(!Number.isFinite(p.x)||!Number.isFinite(p.z))throw RangeError('Invalid civil path point');
  if(!points.length||p.x!==points.at(-1)!.x||p.z!==points.at(-1)!.z)points.push(p);
 }
 if(points.length<2)throw Error('Degenerate civil path');
 if(points[0].x===points.at(-1)!.x&&points[0].z===points.at(-1)!.z)throw Error('Closed civil path needs area semantics');
 const directions=points.slice(1).map((p,i)=>{
  const dx=p.x-points[i].x,dz=p.z-points[i].z,len=Math.hypot(dx,dz);
  if(len<1e-6)throw Error('Sub-micrometre civil path segment');
  return {x:dx/len,z:dz/len,len};
 });
 let station=0;
 const sections=points.map((p,i):CivilPathSection=>{
  const prev=directions[i-1]??directions[0],next=directions[i]??directions.at(-1)!;
  if(i)station+=prev.len;
  const nx=-prev.z-next.z,nz=prev.x+next.x,n=Math.hypot(nx,nz);
  if(n<1e-6)throw Error('Reversing civil path');
  const projection=(nx*-next.z+nz*next.x)/n;
  if(projection<.5)throw Error('Overfolded civil path requires explicit area');
  const w=width/(2*n*projection);
  return {station,left:{x:p.x-nx*w,z:p.z-nz*w},right:{x:p.x+nx*w,z:p.z+nz*w}};
 });
 // A narrow sharp turn may fold the inner edge backward even when its
 // tangent is valid. Refuse that footprint rather than bridge the fold.
 for(let i=1;i<sections.length;i++){
  const a=sections[i-1],b=sections[i],d=directions[i-1];
  for(const side of ['left','right'] as const)if((b[side].x-a[side].x)*d.x+(b[side].z-a[side].z)*d.z<=0)
   throw Error('Folded civil path section');
 }
 // A nonlocal fold or self-intersection is not a simple finite path.
 // Validate the complete boundary, not only adjoining cross-sections.
 triangulateCivilRing([...sections.map(s=>s.left),...sections.map(s=>s.right).reverse()]);
 return sections;
}

/** Slice a path in cumulative source metres. Every adjoining segment shares
 * its actual miter edge; a subdivision cannot reset paint phase. */
export function civilPathSlice(sections:readonly CivilPathSection[],lo:number,hi:number,left=0,right=1):CivilXZ[][]{
 if(![lo,hi,left,right].every(Number.isFinite)||lo<0||hi<lo||left<0||right>1||right<=left)throw RangeError('Invalid civil path interval');
 const out:CivilXZ[][]=[];
 for(let i=1;i<sections.length;i++){
  const a=sections[i-1],b=sections[i],from=Math.max(lo,a.station),to=Math.min(hi,b.station);
  if(to<=from)continue;
  const t=(from-a.station)/(b.station-a.station),u=(to-a.station)/(b.station-a.station);
  // Lateral fractions share the original miter sections; ladder edge
  // strips and interior bars have disjoint footprints.
  const l=mix(a.left,b.left,t),r=mix(a.right,b.right,t),L=mix(a.left,b.left,u),R=mix(a.right,b.right,u);
  const ring=[mix(l,r,left),mix(l,r,right),mix(L,R,right),mix(L,R,left)];
  if(civilArea(ring)>=-1e-9)throw Error('Invalid civil path slice winding');
  out.push(ring);
 }
 return out;
}

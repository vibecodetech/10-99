/**
 * File: src/geodesy/physicalMeasurements.ts — sampled route and local land area.
 * Geodesy pure read-only calculations; no survey, routing, persistence or IO.
 * Depends on wgs84.ts; consumers routeParcelMeasurePanel.ts,
 * tests/dimensional-inspection.ts. WGS84 degrees, metres and square metres.
 * Route sums ordered ellipsoid segments; area projects a simple ring into
 * local horizontal ENU, limited to 5 km and 256 vertices. Invalid coordinates,
 * crossing/degenerate boundaries rejected; not a legal or sloped land area.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.43; validation pending.
 */
import {geodesicDistanceMeters,geodeticToEcef,getEnuBasis} from './wgs84.ts';
type Position=Readonly<{latDeg:number;lonDeg:number}>;
type P={x:number;y:number};
function validate(p:Position){
 if(!Number.isFinite(p.latDeg)||!Number.isFinite(p.lonDeg)||Math.abs(p.latDeg)>90||Math.abs(p.lonDeg)>180)throw RangeError('Invalid WGS84 coordinate');
}
export function measureRouteMetres(points:readonly Position[]):number{
 let distance=0;
 for(let i=0;i<points.length;i++){validate(points[i]);if(i)distance+=geodesicDistanceMeters(points[i-1],points[i]);}
 return distance;
}
const cross=(a:P,b:P,c:P)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function intersects(a:P,b:P,c:P,d:P):boolean{
 const eps=1e-8;
 const on=(p:P,q:P,r:P)=>Math.abs(cross(p,q,r))<=eps&&r.x>=Math.min(p.x,q.x)-eps&&r.x<=Math.max(p.x,q.x)+eps&&r.y>=Math.min(p.y,q.y)-eps&&r.y<=Math.max(p.y,q.y)+eps;
 return (cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
}
export function measureLocalBoundaryArea(input:readonly Position[]):number{
 if(input.length<3||input.length>257)throw RangeError('Boundary requires 3–256 vertices');
 input.forEach(validate);
 const points=[...input],first=points[0],last=points[points.length-1];
 if(first.latDeg===last.latDeg&&first.lonDeg===last.lonDeg)points.pop();
 if(points.length<3||points.length>256)throw RangeError('Boundary requires 3–256 distinct vertices');
 const anchor=geodeticToEcef(first.latDeg,first.lonDeg,0),{east,north}=getEnuBasis(first.latDeg,first.lonDeg);
 const ring=points.map(p=>{
  const q=geodeticToEcef(p.latDeg,p.lonDeg,0),x=q.x-anchor.x,y=q.y-anchor.y,z=q.z-anchor.z;
  if(Math.hypot(x,y,z)>5000)throw RangeError('Boundary exceeds 5 km local limit');
  return {x:x*east.x+y*east.y+z*east.z,y:x*north.x+y*north.y+z*north.z};
 });
 // Reject crossing or duplicate edges before shoelace integration.
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length];
  if(Math.hypot(a.x-b.x,a.y-b.y)<.001)throw RangeError('Duplicate boundary vertex');
  for(let j=i+2;j<ring.length;j++){if(i===0&&j===ring.length-1)continue;if(intersects(a,b,ring[j],ring[(j+1)%ring.length]))throw RangeError('Boundary crosses itself');}
 }
 let twice=0;
 for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];twice+=a.x*b.y-b.x*a.y;}
 const area=Math.abs(twice)/2;
 if(!Number.isFinite(area)||area<.000001)throw RangeError('Degenerate boundary');
 return area;
}

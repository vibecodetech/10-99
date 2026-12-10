/**
 * File: src/world/containedBuildingMassing.ts — evidence-gated compound mass topology.
 * Layer L2 derived policy, no source edits, IO, rendering or survey inference.
 * Depends on worldRegistryTypes.ts. Consumer princessHotelMassing.ts.
 * Public strictlyContainsFootprint. WGS84 degrees, local metre approximation
 * for boundary checks; only small local non-dateline footprints are supported.
 * Requires strictly interior vertices AND no boundary crossing, with margin.
 * Deterministic; invalid/malformed/ambiguous geometry returns false.
 * Tests tests/compound-building-massing.ts; Issue #1, world-reconstruction.md.
 * Status experimental; geometric containment is not proof of architectural role.
 */
import type {NarcoBuilding} from './worldRegistryTypes.ts';
type P=readonly [number,number];
const cross=(a:P,b:P,c:P)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function inside(p:P,r:readonly P[]):boolean{
 let hit=false;
 for(let i=0,j=r.length-1;i<r.length;j=i++){
  const a=r[j],b=r[i];
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;
 }
 return hit;
}
function distance(p:P,a:P,b:P):number{
 const x=b[0]-a[0],y=b[1]-a[1],len=x*x+y*y;
 const t=len?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/len)):0;
 return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y);
}
function intersects(a:P,b:P,c:P,d:P):boolean{
 if(Math.max(a[0],b[0])<Math.min(c[0],d[0])||Math.max(c[0],d[0])<Math.min(a[0],b[0])||
    Math.max(a[1],b[1])<Math.min(c[1],d[1])||Math.max(c[1],d[1])<Math.min(a[1],b[1]))return false;
 return cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0;
}
/** Containment alone never authorizes moving a record. Caller must supply
 * independently reviewed ownership evidence before composing volumes. */
export function strictlyContainsFootprint(parent:NarcoBuilding,child:NarcoBuilding,margin=.25):boolean{
 const [lat,lon]=parent.center,mx=111320*Math.cos(lat*Math.PI/180);
 if(!Number.isFinite(mx)||mx<12000||!Number.isFinite(margin)||margin<0)return false;
 const local=(b:NarcoBuilding):P[]=>b.footprint.map(([a,o])=>[(o-lon)*mx,(a-lat)*111132]);
 const outer=local(parent),inner=local(child);
 if(outer.length<3||inner.length<3||[...outer,...inner].some(p=>p.some(n=>!Number.isFinite(n)||Math.abs(n)>2000)))return false;
 // Require every vertex, every child edge, and boundary clearance.
 if(!inner.every(p=>inside(p,outer)))return false;
 for(let i=0;i<inner.length;i++)for(let j=0;j<outer.length;j++){
  const a=inner[i],b=inner[(i+1)%inner.length],c=outer[j],d=outer[(j+1)%outer.length];
  if(intersects(a,b,c,d)||Math.min(distance(a,c,d),distance(b,c,d),distance(c,a,b),distance(d,a,b))<=margin)return false;
 }
 return true;
}

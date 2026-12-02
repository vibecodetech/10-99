/**
 * File: src/planet/buildingFootprintConflict.ts — exact source-ring conflict.
 * L3 pure local-metre polygon predicate; no stair planning, mesh, IO or state.
 * Depends on buildingInteriorShell.ts (type only); consumers
 * buildingFootprintConflictIndex.ts, buildingStairPlan.ts (compatibility export).
 * Public hasStoreyFootprintConflict. Conservative containment/touch semantics
 * preserved exactly from the former stair module. No cross-chunk policy,
 * source mutation or survey. Tests building-footprint-index.ts and
 * building-corridor-clearance.ts; knowledge consolidated-repair-working.md.
 * Status: uncommitted extraction, no behavioral change intended.
 */
import type {InteriorPoint} from './buildingInteriorShell.ts';
const cross=(a:InteriorPoint,b:InteriorPoint,c:InteriorPoint)=>
 (b.e-a.e)*(c.s-a.s)-(b.s-a.s)*(c.e-a.e);
/** Reject any intersecting or touching source polygon in the same chunk. This
 * conservative test also catches a fully contained annex, not just stair points.
 * Cross-chunk ownership still requires a separate spatial reconciliation pass. */
export function hasStoreyFootprintConflict(ring:readonly InteriorPoint[],others:readonly (readonly InteriorPoint[])[]):boolean{
 const bounds=(r:readonly InteriorPoint[])=>({
  e0:Math.min(...r.map(p=>p.e)),e1:Math.max(...r.map(p=>p.e)),
  s0:Math.min(...r.map(p=>p.s)),s1:Math.max(...r.map(p=>p.s))});
 const a=bounds(ring);
 const inside=(p:InteriorPoint,r:readonly InteriorPoint[])=>{
  let hit=false;
  for(let i=0,j=r.length-1;i<r.length;j=i++){
   const u=r[i],v=r[j];
   if((u.s>p.s)!==(v.s>p.s)&&p.e<(v.e-u.e)*(p.s-u.s)/(v.s-u.s)+u.e)hit=!hit;
  }
  return hit;
 };
 const intersect=(a:InteriorPoint,b:InteriorPoint,c:InteriorPoint,d:InteriorPoint)=>{
  if(Math.max(a.e,b.e)<Math.min(c.e,d.e)||Math.max(c.e,d.e)<Math.min(a.e,b.e)||
     Math.max(a.s,b.s)<Math.min(c.s,d.s)||Math.max(c.s,d.s)<Math.min(a.s,b.s))return false;
  return cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0;
 };
 for(const other of others){
  if(other.length<3)continue;
  const b=bounds(other);
  if(a.e1<b.e0||b.e1<a.e0||a.s1<b.s0||b.s1<a.s0)continue;
  if(inside(ring[0],other)||inside(other[0],ring))return true;
  for(let i=0;i<ring.length;i++)for(let j=0;j<other.length;j++)
   if(intersect(ring[i],ring[(i+1)%ring.length],other[j],other[(j+1)%other.length]))return true;
 }
 return false;
}

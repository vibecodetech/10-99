/**
 * File: src/planet/civilAreaPartition.ts — finite native area ownership.
 * L3 pure topology; owns transient disjoint convex cells, no elevation,
 * rendering, ramp design, collision, acquisition, persistence or IO.
 * Depends on finitePolygonDifference.ts (existing convex difference),
 * civilFootprintGeometry.ts, civilPathFootprint.ts, civilConstructionPlan.ts.
 * Consumers: future explicit area and refuge mesh builders; engineering
 * tests/civil-area-partition.ts. Public partitionCivilAreas and types.
 * Local east/south metres. Deterministic lexical source ownership; exact
 * original area union. Different physical roles or known material conflict
 * fails explicitly; unknown is not surveyed. Only explicit finite refuge
 * paths cut island cells. A crossing alone never cuts a vehicle opening.
 * No invented extent, cross-grade overlap resolution, holes or L2 geometry
 * persistence. Work bounded; output is horizontal evidence, not support.
 * Knowledge world-reconstruction.md. Status: staged, uncommitted.
 */
import {subtractConvexPolygon} from './finitePolygonDifference.ts';
import {civilArea,intersectCivilConvex,type CivilXZ} from './civilFootprintGeometry.ts';
import {civilPathSlice} from './civilPathFootprint.ts';
import type {CivilAreaPlan,CivilConstructionPlan} from './civilConstructionPlan.ts';
export type CivilAreaCell={source:CivilAreaPlan;ring:readonly CivilXZ[]};
export type CivilRefugeCell={island:CivilAreaPlan;pathId:string;ring:readonly CivilXZ[]};
export type CivilAreaPartition={surfaces:CivilAreaCell[];refuges:CivilRefugeCell[]};
const EPS=1e-9;
const positive=(r:readonly CivilXZ[])=>Math.abs(civilArea(r))>EPS;
const clockwise=(r:CivilXZ[])=>civilArea(r)<0?r:r.reverse();

/** Bound both the work and output; no silent partial polygon fallback. */
class Budget{
 private work=0;
 charge(a:number,b:number){this.work+=a*b;if(this.work>8_000_000)throw Error('Civil area partition work budget exceeded');}
 check(n:number){if(n>12000)throw Error('Civil area partition output budget exceeded');}
}
const bounds=(r:readonly CivilXZ[])=>({minX:Math.min(...r.map(p=>p.x)),maxX:Math.max(...r.map(p=>p.x)),minZ:Math.min(...r.map(p=>p.z)),maxZ:Math.max(...r.map(p=>p.z))});
function overlaps(a:readonly CivilXZ[],b:readonly CivilXZ[]):boolean{
 const x=bounds(a),y=bounds(b);return x.minX<y.maxX&&y.minX<x.maxX&&x.minZ<y.maxZ&&y.minZ<x.maxZ;
}
function intersect(a:readonly CivilXZ[],b:readonly CivilXZ[],budget:Budget):CivilXZ[]{
 budget.charge(a.length,b.length);
 return overlaps(a,b)?intersectCivilConvex(a,b):[];
}
function subtract(a:readonly CivilXZ[],b:readonly CivilXZ[],budget:Budget):CivilXZ[][]{
 budget.charge(a.length,b.length);
 return overlaps(a,b)?subtractConvexPolygon(a,b).map(clockwise):[[...a]];
}

/** Equal role does not permit silently discarding two known incompatible
 * surface/kerb observations. Unknown evidence remains provisional. */
function compatible(a:CivilAreaPlan,b:CivilAreaPlan):boolean{
 return a.role===b.role&&(!a.surface||!b.surface||a.surface===b.surface)&&
  (a.kerbHeightM===null||b.kerbHeightM===null||a.kerbHeightM===b.kerbHeightM);
}

/** Resolve native polygons into disjoint finite ownership, preserving
 * explicit refuge passages as a different surface role from the island.
 * No default rectangular/ribbon replacement and no artificial bridge
 * between separated island polygons. */
export function partitionCivilAreas(plan:CivilConstructionPlan):CivilAreaPartition{
 const budget=new Budget(),surfaces:CivilAreaCell[]=[],refuges:CivilRefugeCell[]=[];
 // Prefer explicit material and height in same-role overlap, then stable ID.
 // Any contradictory known evidence still fails, irrespective of order.
 const score=(a:CivilAreaPlan)=>Number(a.surface!==null)+Number(a.kerbHeightM!==null);
 const ordered=[...plan.areas].sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id));
 // Check all native overlaps before deduplication: a more complete third
 // source must not conceal a conflict between two independently known tags.
 const sourceCells=ordered.flatMap(source=>source.triangles.map(ring=>({source,ring})));
 budget.check(sourceCells.length);
 for(let i=0;i<sourceCells.length;i++)for(let j=0;j<i;j++){
  budget.charge(1,1);
  const a=sourceCells[i],b=sourceCells[j];
  if(a.source.id!==b.source.id&&!compatible(a.source,b.source)&&positive(intersect(a.ring,b.ring,budget)))
   throw Error('Conflicting civil area ownership '+a.source.id+' / '+b.source.id);
 }
 for(const source of ordered)for(const tri of source.triangles){
  let residual:CivilXZ[][]=[[...tri]];
  for(const existing of surfaces){
   residual=residual.flatMap(r=>subtract(r,existing.ring,budget));
   budget.check(residual.length+surfaces.length);
   if(!residual.length)break;
  }
  for(const ring of residual)surfaces.push({source,ring});
 }
 // A refuge passage is confined to actual island footprint. Its full path
 // is not a vehicle opening, and no new polygon is invented outside it.
 const paths=plan.paths.filter(p=>p.role==='refuge').sort((a,b)=>a.id.localeCompare(b.id));
 let current=surfaces;
 for(const path of paths){
  const end=path.sections.at(-1)?.station??0;
  const clips=civilPathSlice(path.sections,0,end);
  for(const clip of clips){
   const next:CivilAreaCell[]=[];
   for(const cell of current){
    if(cell.source.role!=='island'){next.push(cell);continue;}
    const overlap=intersect(cell.ring,clip,budget);
    if(!positive(overlap)){next.push(cell);continue;}
    refuges.push({island:cell.source,pathId:path.id,ring:clockwise(overlap)});
    for(const ring of subtract(cell.ring,clip,budget))next.push({source:cell.source,ring});
    budget.check(next.length+refuges.length);
   }
   current=next;
  }
 }
 return {surfaces:current,refuges};
}

/**
 * File: src/planet/buildingMultiStoreyPlan.ts — complete provisional storey stack.
 * L3 derived architecture; owns immutable plans, not geometry, player state or L2.
 * Depends on buildingStairPlan.ts, buildingInteriorShell.ts and buildingDoorGeometry.ts types.
 * Consumers: chunkBuildingBuilder.ts, tests/building-multi-storeys.ts.
 * Public: planBuildingMultiStoreys, MultiStoreyPlan. Local east/up/south metres.
 * Deterministic, no IO. Every adjacent floor pair must have a physical flight;
 * adjacent reserved flight/landing rectangles must be disjoint. Preserve envelope,
 * grade-adjusted first floor and supplied represented levels (2–12). No partial
 * stack or unconnected upper floors. Reject unsupported/unsafe plans explicitly.
 * v0.1.48 bounded backtracking (48 planner calls, 6 distinct candidates per level)
 * retries an earlier viable flight if a later landing cannot fit. Tests storey-mask-repair.ts.
 * Non-responsibilities: surveyed architecture, elevators, rooms, cross-chunk
 * building reconciliation, building code certification or actual source level inference.
 * Tests building-multi-storeys.ts, building-two-storeys.ts; Issue #1; CHANGELOG v0.1.25-alpha.
 * Status: experimental inferred layouts; CI, actual world activation and owner acceptance pending.
 */
import {planTwoStoreys,stairPoint,type TwoStoreyPlan} from './buildingStairPlan.ts';
import type {InteriorPoint,InteriorShell} from './buildingInteriorShell.ts';
import type {DoorDefinition} from './buildingDoorGeometry.ts';

export type MultiStoreyPlan={ground:InteriorShell;upper:readonly InteriorShell[];flights:readonly TwoStoreyPlan[]};
type Input={ring:readonly InteriorPoint[];shell:InteriorShell;door:DoorDefinition;wallTopY:number;
 levels:number;source:string;clear:(p:InteriorPoint)=>boolean};
const SLAB=.18;
// Reserve both landings and a guard margin, not merely the hole itself.
// Axis-aligned bounds are conservative when flights use different orientations.
function reservation(p:TwoStoreyPlan){
 const half=p.width/2+.25;
 const corners=[stairPoint(p,-1.4,-half),stairPoint(p,-1.4,half),
  stairPoint(p,p.run+1.4,-half),stairPoint(p,p.run+1.4,half)];
 return {e0:Math.min(...corners.map(q=>q.e)),e1:Math.max(...corners.map(q=>q.e)),
  s0:Math.min(...corners.map(q=>q.s)),s1:Math.max(...corners.map(q=>q.s))};
}
function disjoint(a:TwoStoreyPlan,b:TwoStoreyPlan){
 const p=reservation(a),q=reservation(b);
 return p.e1<q.e0||q.e1<p.e0||p.s1<q.s0||q.s1<p.s0;
}
/** Build all flights before emitting any mesh; failure retains the old shell.
 * The next flight starts on a different solid region of the intermediate slab,
 * leaving the previous stairwell and landing usable. Nonadjacent flights may
 * reuse a footprint because the intervening slab separates them vertically. */
export function planBuildingMultiStoreys(c:Input):MultiStoreyPlan|null{
 if(!Number.isInteger(c.levels)||c.levels<2||c.levels>12||!c.source.trim())return null;
 const firstTop=c.shell.ceilingY,spacing=(c.wallTopY-firstTop)/(c.levels-1);
 if(!Number.isFinite(spacing)||spacing<2.40)return null;
 const flights:TwoStoreyPlan[]=[];
 let calls=0;
 // First try the existing preferred layout. If a later flight fails, revisit
 // earlier choices rather than immediately discarding all usable storeys.
 // The search is bounded per building; no incomplete stack is emitted.
 const solve=(i:number):boolean=>{
  if(i===c.levels-1)return true;
  if(calls>=48)return false;
  const floorY=i===0?c.shell.floorY:firstTop+(i-1)*spacing;
  const nextY=firstTop+i*spacing;
  const final=i===c.levels-2;
  const upperCeiling=final?c.wallTopY:nextY+spacing-SLAB;
  const lower={...c.shell,entryEdge:i===0?c.shell.entryEdge:-1,floorY,ceilingY:nextY};
  const previous=flights.at(-1);
  // Keep a fixed original ground entry reservation as a conservative vertical
  // circulation constraint. Adjacent flights must not occupy each other's voids.
  // Reject equivalent reservations (including reversed flight direction);
  // the same hole cannot become a distinct solution by rotating its direction.
  const rejected=new Set<string>();
  const key=(p:TwoStoreyPlan)=>{const b=reservation(p);return [b.e0,b.e1,b.s0,b.s1].map(v=>Math.round(v*1000)).join(':');};
  for(let attempt=0;attempt<6&&calls<48;attempt++){
   calls++;
   const plan=planTwoStoreys({ring:c.ring,shell:lower,door:c.door,wallTopY:upperCeiling,
    sourceLevels:2,source:c.source,clear:c.clear,reserve:p=>(!previous||disjoint(previous,p))&&!rejected.has(key(p))});
   if(!plan)return false;
   flights.push(plan);
   if(solve(i+1))return true;
   flights.pop();rejected.add(key(plan));
  }
  return false;
 };
 if(!solve(0))return null;
 return {ground:flights[0].ground,upper:flights.map(p=>p.upper),flights};
}

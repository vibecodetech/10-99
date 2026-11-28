/**
 * File: src/planet/terrainCoverage.ts
 * Purpose: guarantee a complete ready terrain frontier during LOD selection.
 * Responsibilities: atomic parent/child handover, hysteresis, build budget.
 * Non-responsibilities: geometry, culling, GPU or persistent world ownership.
 * Layer/state: L3; pure functions, caller owns cache and visibility.
 * Depends on: no modules. Consumers: terrainQuadtree.ts, tests/terrain-coverage.ts.
 * Public contracts: selectTerrainFrontier, shouldRefineTerrain, buildWithinBudget.
 * Units: metres, milliseconds, dimensionless split factors.
 * Invariants: a split never exposes an incomplete sibling set; missing
 * descendants retain ready ancestor; no overlapping parent/child selections.
 * Lifecycle/side effects: requested builds via callback, no IO.
 * Failure/limits: caller must pin ready roots; conservative culling supplied
 * by caller; synchronous build budget cannot preempt an individual build.
 * Tests: tests/terrain-coverage.ts; knowledge: artifacts/planetary-continuity.md.
 * Status: implemented, exact-revision validation pending.
 */
export interface CoverageNode {id:string; children:CoverageNode[]|null}
export function selectTerrainFrontier<T extends CoverageNode>(
 node:T, ready:(n:T)=>boolean, wanted:(n:T)=>boolean,
 refine:(n:T)=>readonly T[]|null, request:(n:T)=>void, selected:Set<string>
):boolean {
 // Culling intentionally removes only regions the caller deems invisible.
 if(!wanted(node))return true;
 if(!ready(node)){request(node);return false;}
 const children=refine(node);
 if(children){
   // A ready parent covers every quadrant until all replacement children exist.
   let complete=true;
   for(const child of children)if(!ready(child)){request(child);complete=false;}
   if(complete){
     const next=new Set<string>();
     for(const child of children)if(!selectTerrainFrontier(child,ready,wanted,refine,request,next)){complete=false;break;}
     if(complete){for(const id of next)selected.add(id);return true;}
   }
 }
 selected.add(node.id);return true;
}
export function shouldRefineTerrain(distanceM:number,spanM:number,previouslySplit:boolean):boolean{
 // Hysteresis avoids repeated mesh swaps near a threshold.
 return distanceM<spanM*(previouslySplit?2.85:2.45);
}
export function buildWithinBudget<T>(queue:readonly T[],limit:number,budgetMs:number,now:()=>number,build:(item:T)=>void):number{
 // At least one item progresses; subsequent builds require remaining time.
 const start=now();let count=0;
 for(const item of queue){
   if(count>=limit||(count>0&&now()-start>=budgetMs))break;
   build(item);count++;
 }
 return count;
}

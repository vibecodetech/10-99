/**
 * File: src/planet/terrainCacheCleanup.ts — complete detached terrain retirement.
 * Purpose: execute every cleanup action even when a disposal callback throws.
 * L3 lifecycle helper; owns error aggregation only, not cache ownership, scene
 * state, geometry, byte accounting, GPU lifetime or persistent world storage.
 * Depends on ECMAScript; consumer terrainQuadtree.ts clearTileCache/dispose.
 * Exports completeTerrainCleanup; units: ordered synchronous cleanup actions.
 * Contract: caller detaches ownership first; invoke each supplied action once;
 * propagate one exact thrown value or AggregateError for multiple failures.
 * Deterministic order, no IO or asynchronous work; no retry of retired resources.
 * Tests tests/terrain-cache-cleanup.ts; KB r187-release-audit.md; CHANGELOG R187.
 * Status: candidate; logical ownership and CPU disposal, not GPU reclamation.
 */
/** Preserve cleanup progress and observable failures without retrying a callback. */
export function completeTerrainCleanup(actions:Iterable<()=>void>):void {
  const failures:unknown[]=[];
  // Retirement is irreversible; continue retiring the remaining detached owners.
  for(const action of actions){
    try{action();}catch(error){failures.push(error);}
  }
  // Preserve exact error identity for one failure and all causes for multiple.
  if(failures.length===1)throw failures[0];
  if(failures.length>1)throw new AggregateError(failures,'Multiple terrain cleanup failures');
}

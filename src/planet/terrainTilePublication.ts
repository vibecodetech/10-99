/**
 * File: src/planet/terrainTilePublication.ts — publish an accounted terrain replacement.
 * L3 lifecycle transaction; owns publication order, not construction, selection,
 * renderer disposal, byte leases, geometry, source data or frame traversal.
 * Depends on ECMAScript Map/Set. Consumer terrainQuadtree.ts updateStreaming.
 * Exports publishTerrainReplacement; units: stable tile IDs, opaque geometry handles.
 * Caller supplies a detached, accounted tile for the requested ID and at most
 * one current replacement or inactive eviction victim, selected before construction.
 * Caller owns resident capacity, previous/victim identity and protection checks.
 * Publish cache and active geometry ownership before invoking irreversible retirement.
 * A retirement exception propagates; the replacement stays reachable for later
 * reuse/flush. No silent catch, no rollback of disposed buffers, no L2 mutation.
 * Tests: tests/terrain-tile-publication.ts (ownership/byte lease controls),
 * tests/terrain-cache-coarse-reclamation.ts (actual CPU mesh integration).
 * KB r186-terrain-publication-audit.md; CHANGELOG v0.1.143-alpha baseline.
 * Status: candidate, renderer integration pending.
 */
interface PublicationTile {readonly id:string;readonly geometry:unknown}

/** Commit replacement ownership before notifying potentially throwing disposal listeners. */
export function publishTerrainReplacement<T extends PublicationTile>(
  cache:Map<string,T>,activeMeshes:ReadonlyMap<string,{geometry:T['geometry']}>,
  protectedIds:Set<string>,built:T,previous:T|undefined,victim:T|null,
  retire:(tile:T)=>void,
):void {
  // The caller has already admitted the staged bytes. Remove only the chosen
  // inactive victim's map entry first, so resident count never exceeds its cap.
  if(victim)cache.delete(victim.id);
  cache.set(built.id,built);
  protectedIds.add(built.id);
  // Same-ID refreshes must transfer the visible mesh before its old geometry retires.
  const mesh=activeMeshes.get(built.id);
  if(mesh)mesh.geometry=built.geometry;
  // Disposal may emit synchronous callbacks which throw. The new owner is already
  // reachable, and TerrainBufferStorage.retire releases the old lease in finally.
  const obsolete=previous??victim;
  if(obsolete)retire(obsolete);
}

/**
 * File: src/planet/collisionIndexSnapshot.ts — detached collision snapshot ownership.
 * Purpose: isolate physical query data from mutable construction/diagnostic aliases.
 * Responsibilities: copy typed plain-data bundle, recursively freeze its graph;
 * freeze indexed cell contents and expose a read-only lookup facade.
 * Non-responsibilities: validate geometry, authenticate preparation, build cells,
 * registry lifecycle, persistence, mesh or rendering.
 * Layer L3; owns immutable snapshots, not caller construction data.
 * Depends on worldCollisionTypes.ts and worldCollisionIndex.ts (type only).
 * Consumer worldCollisionIndex.ts; public snapshotCollisionBundle, sealCollisionCells.
 * Units WGS84 degrees/metres unchanged; deterministic, synchronous, no IO.
 * Copy once per preparation, never per query. Object.freeze(Map) alone would
 * leave mutable entries; the backing map stays private to the builder/facade.
 * Typed plain-data contract, not a general untrusted-schema decoder; copy cost
 * and memory overhead not benchmarked. Unsupported data fails explicitly.
 * Tests tests/prepared-collision-ownership.ts; artifacts/r174-prepared-index-audit.md,
 * r174-dependency-delta.md; CHANGELOG.md pending R175. Status: scoped candidate.
 */
import type {CollisionBundleSnapshot} from './worldCollisionTypes.ts';
import type {SpatialCell,CollisionCellLookup} from './worldCollisionIndex.ts';

/** Freeze all plain-data objects/arrays, including nested triangle vertices. */
function freezeGraph(value:unknown):void{
 if(value===null||typeof value!=='object'||Object.isFrozen(value))return;
 // Freeze before traversal so shared references/cycles cannot repeat the walk.
 Object.freeze(value);
 for(const child of Object.values(value))freezeGraph(child);
}

/** Construction remains caller-owned; a detached candidate owns its copy. */
export function snapshotCollisionBundle(source:CollisionBundleSnapshot):CollisionBundleSnapshot{
 const snapshot=structuredClone(source);
 freezeGraph(snapshot);
 return snapshot;
}

/** Seal all cell memberships; no Map mutators or backing map escape. */
export function sealCollisionCells(cells:Map<number,SpatialCell>):CollisionCellLookup{
 for(const cell of cells.values())freezeGraph(cell);
 return Object.freeze({size:cells.size,get:(key:number)=>cells.get(key)});
}

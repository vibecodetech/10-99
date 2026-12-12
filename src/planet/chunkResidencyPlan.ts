/**
 * Purpose: deterministic emission ownership and exact change detection for resident chunks.
 * Responsibilities: waterway ownership and geometry-input signatures.
 * Non-responsibilities: GPU allocation, physical queries or external acquisition.
 * Dependencies: resolved corridor data, immutable regional records, elevation sampler.
 * Invariants: unchanged inputs retain their mesh and collider bundle.
 * v0.1.31 includes GAME_VERSION in derived mesh signature; no L2 mutation.
 * v0.1.32 ownership score includes per-bank conflict evidence.
 * Limitation: local corridor candidates are scored, not globally reconciled.
  * v0.1.33 shared exact elevation memo; signature supplemented by actual builder trace.
 * Tests construction-elevation-dependencies.ts.
 * Pending resident civil evidence is an explicit signature input so changes
 * or owner handoff cannot retain stale crossing paint. Tests
 * resident-civil-crossings.ts; uncommitted.
 * R111: the shared signature also includes co-resident whole-way roads,
 * preventing stale entrances and props when a foreign road changes.
 * R110: co-resident road-building occupancy signature invalidates clipped
 * pavement even when resolved road widths and own source identity are unchanged.
 * Consumer narcoChunk3dManager.ts; tests/resident-building-road-context.ts.
 * R195: manager passes a fixed empty context slot and compares the separately
 * serialized shared building/access inputs via residentAssetSignature.ts.
 * Standalone chunkAssetSignature retains the original complete-string contract.
 * R196: residentChunkAssetSignature owns tuple assembly; tested against the
 * original complete signature, including every non-context field and sampled elevation.
 * Knowledge r195-resident-signature-audit.md, r196-release-audit.md; staged integration pending.
 */
import {GAME_VERSION} from '../releaseVersion.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
import type {CivilSourceEvidence} from '../world/civilSourceEvidence.ts';
import type {ResolvedChunkCorridor} from './chunkCorridorTypes.ts';
import type {ElevationSampler} from './constructionElevationMemo.ts';
import type {ResidentAssetSignature} from './residentAssetSignature.ts';

export function assignWaterwayOwners(chunks: readonly NarcoChunkData[], corridors: ReadonlyMap<string, ResolvedChunkCorridor>): Map<string, string> {
  const owners = new Map<string, string>();
  const scores = new Map<string, number>();
  for (const chunk of [...chunks].sort((a,b)=>a.id.localeCompare(b.id))) {
    const crossings = new Map<string, number>();
    for (const s of corridors.get(chunk.id)?.waterwaySegments ?? []) {
      crossings.set(s.waterwayId, (crossings.get(s.waterwayId) ?? 0) + s.crossingBreaks.length+(s.bankBreaks?.left.length??0)+(s.bankBreaks?.right.length??0));
    }
    for (const w of chunk.waterways) {
      const urban = chunk.roads.length >= 6 || chunk.buildings.length >= 12;
      const score = w.kind === 'coastline' ? Number(urban) : crossings.get(w.id) ?? 0;
      if (score > (scores.get(w.id) ?? -Infinity)) {
        scores.set(w.id, score);
        owners.set(w.id, chunk.id);
      }
    }
  }
  return owners;
}

export function chunkAssetSignature(
  chunk: NarcoChunkData, corridor: ResolvedChunkCorridor,
  roadOwners: ReadonlyMap<string,string>, junctionOwners: ReadonlyMap<string,string>,
  waterOwners: ReadonlyMap<string,string>, pipeline: ElevationSampler,
  civilEvidence: readonly CivilSourceEvidence[] = chunk.civilFeatures??[],
  roadBuildingSignature:string=JSON.stringify(chunk.buildings),
): string {
  // Baseline signature samples. The manager separately records and validates
  // actual construction dependencies via constructionElevationTrace.ts.
  const otherElevations = [
    ...chunk.buildings.map(b=>pipeline.sampleElevation(b.center[0],b.center[1])),
    ...chunk.pois.map(p=>pipeline.sampleElevation(p.lat,p.lon)),
    ...chunk.naturalAreas.flatMap(a=>a.coords.map(p=>pipeline.sampleElevation(p[0],p[1]))),
  ];
  // Explicit version makes every affected runtime signature invalidate on a
  // construction release. This is not a persisted L2 assembly migration.
  return JSON.stringify([
    // Include the active shared evidence because the same road may be
    // emitted by a different resident chunk. This conservatively invalidates
    // all active signatures when that evidence set changes.
    GAME_VERSION,chunk,civilEvidence,roadBuildingSignature,
    chunk.roads.filter(r=>roadOwners.get(r.id)===chunk.id).map(r=>r.id),
    [...corridor.junctions.keys()].filter(k=>junctionOwners.get(k)===chunk.id),
    chunk.waterways.filter(w=>waterOwners.get(w.id)===chunk.id).map(w=>w.id),
    corridor.roads,[...corridor.junctions],corridor.roundabouts,corridor.waterwaySegments,
    corridor.dividerCandidates,corridor.measuredPavements,corridor.culverts,[...corridor.bridgeAbutments],otherElevations,
  ]);
}

/** Share the full serialized context without altering the original local fields.
 * The manager selects the correct access-road scope before calling this function. */
export function residentChunkAssetSignature(
  chunk: NarcoChunkData, corridor: ResolvedChunkCorridor,
  roadOwners: ReadonlyMap<string,string>, junctionOwners: ReadonlyMap<string,string>,
  waterOwners: ReadonlyMap<string,string>, pipeline: ElevationSampler,
  civilEvidence: readonly CivilSourceEvidence[], buildings:string, accessRoads:string,
): ResidentAssetSignature {
  // A fixed context slot makes the split representation injective relative to
  // legacy JSON equality, while keeping physical dependency samples unchanged.
  return [chunkAssetSignature(chunk,corridor,roadOwners,junctionOwners,waterOwners,pipeline,civilEvidence,''),buildings,accessRoads];
}

/**
 * File: src/planet/sceneWaterHandoff.ts — preflight paired water render ownership.
 * L3 orchestration policy, no resource ownership or shader/uniform mutation.
 * Combines the existing regional eligibility and the exact production ocean
 * footprint admission before either coarse terrain or ocean is published.
 * Non-responsibilities: rollback of arbitrary renderer failures, hydrology,
 * geographic coverage expansion, GPU execution or permanent source writes.
 * Depends on ../geospatial/urbanTerrainPolicy.ts, ./oceanPatchFootprint.ts.
 * Consumers: sceneWorldPresentation.ts and sceneTerrainWarmup.ts.
 * Exports resolveSceneWaterHandoff; WGS84 degrees, local ECEF metres, unit basis.
 * Deterministic; invalid active mapped frames throw before paired publication.
 * Retired footprints use the established camera-based regional fallback;
 * unmapped terrain retains its own terrainQuadtree.ts validation boundary.
 * Tests: tests/scene-world-presentation.ts, tests/scene-simulation-routing.ts,
 * tests/ocean-patch-footprint.ts; KB artifacts/r229-admission-audit.md.
 * Status: staged R229 CPU validation; no GPU or whole-frame atomicity claim.
 */
import {resolveMappedWaterHandoff,type WaterHandoffAnchor,type WaterHandoffCutout} from '../geospatial/urbanTerrainPolicy.ts';
import {resolveProductionOceanPatchExtent,type OceanPatchFootprint} from './oceanPatchFootprint.ts';

/** Admit the exact mapped footprint before the coarse renderer cuts its hole. */
export function resolveSceneWaterHandoff(cutout:WaterHandoffCutout&OceanPatchFootprint,camera:WaterHandoffAnchor):boolean {
  const mapped=resolveMappedWaterHandoff(cutout,camera);
  // The ocean renderer must never discover a malformed mapped mask or
  // oversized disc after coarse terrain has already admitted its cutout.
  if(mapped)resolveProductionOceanPatchExtent(cutout);
  return mapped;
}

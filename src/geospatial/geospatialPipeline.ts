/**
 * 10-99 System B — Persistent Geospatial Terrain & Elevation Pipeline
 *
 * File: src/geospatial/geospatialPipeline.ts; consumers terrainTile.ts, localEnvironment.ts, physics.
 * urbanTerrainPolicy.ts shares city LOD hydrology; test urban-engine-continuity.ts.
 * Purpose:
 *   Samples terrain elevation, bathymetry, coastlines, biome classification,
 *   and surface PBR albedo anywhere on 1:1 WGS84 Planet Earth with ZERO
 *   external runtime geographical requests.
 * Responsibilities:
 *   - Sample NARCO's Layer 2 persistent binary elevation grids (`narcoElevationGrid`)
 *     for Belize & Belize City coastal inset.
 *   - Align coastal terrain and river/canal channels directly against Layer 2
 *     OSM coastline & waterway polylines via `narcoHydrology`, ensuring the
 *     Caribbean Sea meets the seawall cleanly and Haulover Creek flows directly
 *     beneath the Belize Swing Bridge, BelChina Bridge, and BelCan Bridge.
 *   - Seamlessly blend into NARCO's persistent global WGS84 planetary baseline
 *     outside constructed country packages.
 * Dependencies:
 *   - `../world/narcoElevationGrid.ts`, `../world/narcoHydrology.ts`,
 *     `../world/channelTerrainProfile.ts` (shared retained-bank/bed contract).
 *     `../world/narcoWorldRepo.ts`, `./biomeClassifier.ts`, `./terrainSampleCore.ts` (source coastline and provisional relief).
 * v0.1.39: separate DEM revision for national tile refresh and local elevated
 * river stages from narcoHydrology.ts, not absolute sea level.
 * R93: samplePhysicalTerrain exposes the same bed/stage without biome work; consumers
 * planet/earthSceneScript.ts, planet/sceneFlightTelemetry.ts and dev/freeFlightController.ts (callback).
 * Test: tests/free-flight-stage.ts.
 * R88: shared provisional bed/stage support from terrainSampleCore.ts and
 * world/legacyTerrainSupport.ts; sampleTerrain exposes a local stage for wet ground.
 * v0.1.40: terrainSampleCore.ts owns height/hydrology; this facade owns
 * presentation classification and revision access. No duplicate height algorithm.
 * R190: physical projections share corrected height/stage without unnecessary
 * global presentation sampling on persisted DEM hits. tests/terrain-physical-projection.ts;
 * KB r190-entry-performance-audit.md.
 * R234: optional local mesh mask flag is forwarded only by LocalEnvironment;
 * no change to physical sampling or distant terrain. See r234-audit.md and
 * tests/terrain-physical-projection.ts.
 * Tests: tests/inland-terrain-continuity.ts, tests/terrain-atlas-query-parity.ts.
 * Invariants:
 *   - Strictly synchronous, deterministic, and 100% free of external HTTP calls.
 * Limitations:
 *   - Regions outside Belize currently use the persistent global planetary
 *     baseline until imported via System A.
 */

import {GEOSPATIAL_DATASETS} from '../constants.ts';
import {
  GeospatialDatasetMeta,
  TerrainSample,
} from '../types.ts';
import {narcoElevationGrid} from '../world/narcoElevationGrid.ts';
import {narcoHydrology} from '../world/narcoHydrology.ts';
import {narcoWorldRepo} from '../world/narcoWorldRepo.ts';
import {classifyBiome} from './biomeClassifier.ts';
import {fbm3D} from './noise.ts';
import {sampleTerrainCore,sampleTerrainPhysicalCore} from './terrainSampleCore.ts';

export class GeospatialPipeline {
  // Cache notifications are not elevation edits. Revision ownership stays
  // with the actual DEM and hydrology stores.
  getDatasets(): readonly GeospatialDatasetMeta[] {
    return GEOSPATIAL_DATASETS;
  }

  /**
   * Ensures persistent Layer 2 elevation grids are hydrated from local
   * NARCO storage (never triggers external geographical requests).
   */
  prefetchElevation(_latDeg: number, _lonDeg: number, _includeLocal = true): void {
    void narcoWorldRepo.init();
  }

  /** Separate DEM replacement from frequent waterway index hydration. */
  getDemRevision():number{return narcoElevationGrid.getRevision();}

  getElevationRevision(): number {
    return narcoElevationGrid.getRevision() + narcoHydrology.getRevision();
  }

  getPersistentDemGridCount(): number {
    const s = narcoElevationGrid.getSummary();
    return (s.nationalLoaded ? 1 : 0) + (s.cityInsetLoaded ? 1 : 0);
  }

  /**
   * Samples authoritative elevation, landmask, biome, and PBR color at any
   * WGS84 coordinate on Planet Earth.
   */
  sampleTerrain(latDeg: number, lonDeg: number, highDetail = true, maskedConstructedCanal = false): TerrainSample {
    const {nx,ny,nz,elevationMeters,landMask,detailNoise,isUrbanBelize,isInlandWaterway,groundSupport,provenance}=
      sampleTerrainCore(latDeg,lonDeg,highDetail,maskedConstructedCanal);
    // 4. Biome & Surface PBR Albedo Classification
    const climateNoise = fbm3D(nx * 7.5 + 3.1, ny * 7.5 - 1.7, nz * 7.5 + 2.3, 2);
    const biomeResult = classifyBiome(
      latDeg,
      lonDeg,
      elevationMeters,
      landMask,
      climateNoise,
      detailNoise,
      isUrbanBelize,
      isInlandWaterway&&groundSupport.kind!=='terrain'
    );

    return {
      elevationMeters,
      isLand: groundSupport.kind==='terrain',
      ...(groundSupport.waterSurfaceElevM===null?{}:{waterSurfaceElevM:groundSupport.waterSurfaceElevM}),
      isInlandWaterway,
      landMask,
      biome: biomeResult.biome,
      colorR: biomeResult.colorR,
      colorG: biomeResult.colorG,
      colorB: biomeResult.colorB,
      temperatureC: biomeResult.temperatureC,
      moisture: biomeResult.moisture,
      vegetationDensity: biomeResult.vegetationDensity,
      provenance,
    };
  }

  /** Physical terrain-only projection of the same source sample; no biome/noise
   * presentation pass. Used by flight clearance, audio and surface diagnostics. */
  samplePhysicalTerrain(latDeg:number,lonDeg:number):Pick<TerrainSample,'elevationMeters'|'isLand'|'waterSurfaceElevM'> {
    const {elevationMeters,groundSupport}=sampleTerrainPhysicalCore(latDeg,lonDeg);
    return {elevationMeters,isLand:groundSupport.kind==='terrain',
      ...(groundSupport.waterSurfaceElevM===null?{}:{waterSurfaceElevM:groundSupport.waterSurfaceElevM})};
  }

  /**
   * Fast elevation-only query for physics collision and object grounding.
   */
  sampleElevation(latDeg: number, lonDeg: number): number {
    // Physics/grounding must not pay for presentation-only climate and biome work.
    return sampleTerrainPhysicalCore(latDeg,lonDeg).elevationMeters;
  }
}

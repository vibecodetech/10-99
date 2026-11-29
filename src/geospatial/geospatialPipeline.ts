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
 *     `../world/narcoWorldRepo.ts`, `./biomeClassifier.ts`, `./continentData.ts`.
 * v0.1.39: separate DEM revision for national tile refresh and local elevated
 * river stages from narcoHydrology.ts, not absolute sea level.
 * Tests: tests/inland-terrain-continuity.ts.
 * Invariants:
 *   - Strictly synchronous, deterministic, and 100% free of external HTTP calls.
 * Limitations:
 *   - Regions outside Belize currently use the persistent global planetary
 *     baseline until imported via System A.
 */

import {DEFAULT_SPAWN_BELIZE, GEOSPATIAL_DATASETS} from '../constants.ts';
import {
  DataProvenance,
  GeospatialDatasetMeta,
  TerrainSample,
} from '../types.ts';
import {narcoElevationGrid} from '../world/narcoElevationGrid.ts';
import {carveChannelTerrain} from '../world/channelTerrainProfile.ts';
import {inBelizeCityTerrainRegion,useMappedHydrology} from './urbanTerrainPolicy.ts';
import {narcoHydrology} from '../world/narcoHydrology.ts';
import {narcoWorldRepo} from '../world/narcoWorldRepo.ts';
import {classifyBiome} from './biomeClassifier.ts';
import {evaluateLandMask, RELIEF_FEATURES} from './continentData.ts';
import {fbm3D, ridged3D, smoothstep} from './noise.ts';

const DEG_TO_RAD = Math.PI / 180.0;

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
  sampleTerrain(latDeg: number, lonDeg: number, highDetail = true): TerrainSample {
    const latRad = latDeg * DEG_TO_RAD;
    const lonRad = lonDeg * DEG_TO_RAD;
    const cosLat = Math.cos(latRad);
    const nx = cosLat * Math.cos(lonRad);
    const ny = cosLat * Math.sin(lonRad);
    const nz = Math.sin(latRad);

    // 1. Sample NARCO Layer 2 persistent binary DEM first (Belize + Belize City inset)
    const persistedDemElev = narcoElevationGrid.sampleElevation(latDeg, lonDeg);

    // 2. Evaluate persistent global coastline mask (baseline + climate context)
    const maskEval = evaluateLandMask(latDeg, lonDeg);

    const inBelizeSurveyBox =
      latDeg >= 15.6 && latDeg <= 19.2 && lonDeg >= -89.4 && lonDeg <= -87.4;
    const noiseScale = inBelizeSurveyBox ? 0.04 : 1.0;

    const coastNoise =
      (fbm3D(nx * 14.0, ny * 14.0, nz * 14.0, 3) * 0.24 +
        fbm3D(nx * 46.0, ny * 46.0, nz * 46.0, 2) * 0.06) *
      noiseScale;

    const dLatBelize = latDeg - DEFAULT_SPAWN_BELIZE.latDeg;
    const dLonBelize = lonDeg - DEFAULT_SPAWN_BELIZE.lonDeg;
    const belizeDistDeg = Math.hypot(dLatBelize, dLonBelize);
    const belizeBlend = 1.0 - smoothstep(0.032, 0.095, belizeDistDeg);

    let landMask = maskEval.signedDistDeg + coastNoise * (1.0 - belizeBlend);
    let elevationMeters: number;
    let provenance: DataProvenance = 'embedded-real-world';

    // Urban hydrological corrections must not change with rendering LOD.
    const urbanDetail=useMappedHydrology(highDetail,latDeg,lonDeg);
    const detailNoise = urbanDetail
      ? fbm3D(nx * 240.0, ny * 240.0, nz * 240.0, 3)
      : 0;

    if (persistedDemElev !== null) {
      elevationMeters = persistedDemElev;
      if (elevationMeters >= 0.05) {
        landMask = Math.max(0.06, Math.abs(maskEval.signedDistDeg) + 0.06);
      } else if (elevationMeters <= -0.15) {
        landMask = Math.min(-0.06, -Math.abs(maskEval.signedDistDeg) - 0.06);
      }
      if (urbanDetail && elevationMeters > 6.0) {
        const micro = fbm3D(nx * 1800.0, ny * 1800.0, nz * 1800.0, 2);
        elevationMeters += micro * 0.42;
      }
      provenance = 'narco-persistent-dem';
    } else {
      // Offline fallback elevation synthesis
      if (landMask >= 0) {
        const inlandFactor = smoothstep(0.0, 2.2, landMask);
        const basePlain = 10.0 + inlandFactor * 240.0;
        const rollingHills =
          fbm3D(nx * 24.0, ny * 24.0, nz * 24.0, 4) * (95.0 + inlandFactor * 340.0);
        elevationMeters = Math.max(1.6, basePlain + rollingHills);
      } else {
        const offshoreDeg = -landMask;
        const shelfDrop = smoothstep(0.0, 0.45, offshoreDeg);
        const abyssDrop = smoothstep(0.35, 3.8, offshoreDeg);
        const seabedNoise = fbm3D(nx * 22.0, ny * 22.0, nz * 22.0, 3) * 280.0;
        elevationMeters =
          -5.0 - shelfDrop * 165.0 - abyssDrop * 3950.0 + seabedNoise * abyssDrop;
      }

      // Calibrated tectonic relief (Everest, Andes, Rockies, Maya Mountains, Trenches)
      const ridgeNoise = ridged3D(nx * 36.0, ny * 36.0, nz * 36.0, 3);
      for (let i = 0; i < RELIEF_FEATURES.length; i++) {
        const feat = RELIEF_FEATURES[i];
        let dLat = latDeg - feat.latDeg;
        let dLon = lonDeg - feat.lonDeg;
        if (dLon > 180) dLon -= 360;
        if (dLon < -180) dLon += 360;

        if (
          Math.abs(dLat) > feat.radLat * 2.6 ||
          Math.abs(dLon) > feat.radLon * 2.6
        ) {
          continue;
        }

        if (feat.angleRad) {
          const c = Math.cos(feat.angleRad);
          const s = Math.sin(feat.angleRad);
          const rx = dLon * c - dLat * s;
          const ry = dLon * s + dLat * c;
          dLon = rx;
          dLat = ry;
        }

        const normDistSq =
          (dLat / feat.radLat) ** 2 + (dLon / feat.radLon) ** 2;
        if (normDistSq > 6.5) continue;

        const falloff = Math.exp(-Math.pow(normDistSq, feat.sharpness * 0.5));
        if (feat.isSubmarine) {
          if (elevationMeters < 0) {
            elevationMeters = Math.min(
              -4.5,
              elevationMeters + feat.peakMeters * falloff
            );
          }
        } else if (feat.peakMeters > 0) {
          const peakEnvelope =
            feat.name === 'Mount Everest' ||
            feat.name === 'Mount Aconcagua' ||
            feat.name === 'Mount Fuji'
              ? 0.94 + ridgeNoise * 0.1
              : 0.72 + ridgeNoise * 0.44;
          elevationMeters += feat.peakMeters * falloff * peakEnvelope;
        } else {
          elevationMeters += feat.peakMeters * falloff;
        }
      }

      if (urbanDetail) {
        const localReliefAmp =
          elevationMeters > 350 ? 28.0 : elevationMeters > 5 ? 4.2 : 1.2;
        elevationMeters +=
          detailNoise * localReliefAmp * (1.0 - belizeBlend * 0.85);
        const microNoise = fbm3D(nx * 1800.0, ny * 1800.0, nz * 1800.0, 2);
        elevationMeters += microNoise * 0.75 * (1.0 - belizeBlend * 0.9);
      }
    }

    // 3. Authoritative OSM Coastline & Waterway Hydrological Alignment
    //    Uses real Layer 2 OSM coastlines (LAND on left, SEA on right) and
    //    mapped rivers/canals/drains so the Caribbean Sea meets the seawall
    //    directly and Haulover Creek flows cleanly under every Belize bridge.
    let isUrbanBelize = false;
    const inBelizeCityBox=inBelizeCityTerrainRegion(latDeg,lonDeg);

    const coastQuery = urbanDetail ? narcoHydrology.queryCoastline(latDeg, lonDeg) : null;
    const waterQuery = urbanDetail ? narcoHydrology.queryWaterway(latDeg, lonDeg) : null;

    if (coastQuery && coastQuery.absDistM < 620) {
      if (coastQuery.signedLandDistM < 0) {
        // SEA SIDE (right of OSM coastline): drop smoothly below 0 m ASL right
        // at the seawall so Caribbean Sea water directly touches the seawall!
        const offshoreM = -coastQuery.signedLandDistM;
        const toeDrop = smoothstep(0.0, 6.5, offshoreM) * 1.45;
        const shelfDrop = smoothstep(6.0, 120.0, offshoreM) * 3.8;
        const seabedRipple =
          Math.sin(latDeg * 6400.0) * Math.cos(lonDeg * 6400.0) * 0.1;
        const seaElev = -0.18 - toeDrop - shelfDrop + seabedRipple;
        const blend = 1.0 - smoothstep(420, 620, offshoreM);
        elevationMeters =
          elevationMeters * (1.0 - blend) + Math.min(elevationMeters, seaElev) * blend;
        if (offshoreM > 0.4) {
          landMask = Math.min(landMask, -0.06);
        }
      } else {
        // LAND SIDE (left of OSM coastline): Belize City is flat coral-limestone
        // coastal lowland (~1.35–2.6 m ASL) meeting the 1.42 m concrete seawall cleanly.
        const inlandM = coastQuery.signedLandDistM;
        const seawallRamp = smoothstep(0.0, 4.5, inlandM);
        const minCoastalLand = 0.55 + seawallRamp * 0.85;
        if (inBelizeCityBox) {
          const targetLowland = 1.38 + smoothstep(0, 650, inlandM) * 0.85 + detailNoise * 0.12;
          if (persistedDemElev === null) {
            elevationMeters = Math.max(minCoastalLand, targetLowland);
          } else {
            // SRTM DSM reflects off downtown roofs & palm canopy (5-7 m); compress urban spikes
            // to true coral-limestone ground elevation (~1.38-2.55 m ASL) while keeping seawall flush.
            const nearSeawallBlend = 1.0 - smoothstep(2.0, 24.0, inlandM);
            const rawClamped = Math.max(minCoastalLand, Math.min(6.5, elevationMeters));
            const debiasedGround =
              rawClamped <= 1.55
                ? rawClamped
                : 1.55 + Math.min(1.0, (rawClamped - 1.55) * 0.2);
            elevationMeters = debiasedGround * (1 - nearSeawallBlend) + 1.42 * nearSeawallBlend;
          }
          landMask = Math.max(landMask, 0.06);
        } else if (persistedDemElev !== null) {
          if (elevationMeters < minCoastalLand) elevationMeters = minCoastalLand;
          landMask = Math.max(landMask, 0.06);
        }
      }
    } else if (inBelizeCityBox) {
      if (persistedDemElev !== null) {
        if (elevationMeters > 1.55) {
          elevationMeters = 1.55 + Math.min(1.15, (elevationMeters - 1.55) * 0.22);
        }
      } else {
        // Offshore/inland Belize fallback beyond 620 m from nearest coastline segment
        const localEastM = dLonBelize * 106_180.0;
        const localNorthM = dLatBelize * 110_670.0;
        const approxShoreEastM =
          localNorthM > 220
            ? 700.0 - (localNorthM - 220.0) * 1.1
            : 700.0 - Math.max(0, 220.0 - localNorthM) * 0.7;
        if (localEastM > approxShoreEastM) {
          const offshoreM = localEastM - approxShoreEastM;
          elevationMeters = Math.min(elevationMeters, -1.2 - Math.min(18, offshoreM * 0.02));
          landMask = -0.06;
        } else {
          elevationMeters = 1.65 + Math.max(0, Math.min(0.9, detailNoise * 0.25 + 0.2));
          landMask = Math.max(landMask, 0.06);
        }
      }
    }

    // Carve mapped rivers, canals, and urban drainage channels cleanly into terrain
    let insideWaterway = false;
    let waterSurfaceElevM:number|undefined;
    if (waterQuery) {
      // The constructed urban retaining walls define the wet footprint. Natural
      // rivers outside the city retain the broad bank slope, without changing raw DEM.
      const retained=waterQuery.kind!=='river'||inBelizeCityBox;
      const profile=carveChannelTerrain(elevationMeters,waterQuery.distM,waterQuery.halfWidthM,waterQuery.bedElevM,retained);
      elevationMeters=profile.elev;
      // Positive-altitude river beds are wet only below their local stage.
      waterSurfaceElevM=waterQuery.waterSurfaceElevM;
      insideWaterway=profile.inside&&(waterSurfaceElevM===undefined||elevationMeters<waterSurfaceElevM);
      if(!insideWaterway)waterSurfaceElevM=undefined;
      if(insideWaterway&&elevationMeters<0)landMask=Math.min(landMask,-.05);
    }

    const onLandSideOfCoast = Boolean(coastQuery && coastQuery.signedLandDistM >= -1.0);
    const clearlyOffshoreSea = Boolean(
      coastQuery && coastQuery.signedLandDistM < (inBelizeCityBox ? -35.0 : -6.0)
    );
    const isInlandWaterway =
      insideWaterway ||
      (elevationMeters < 0 &&
        !clearlyOffshoreSea &&
        (onLandSideOfCoast ||
          (inBelizeCityBox && (lonDeg < -88.176 || !coastQuery || maskEval.signedDistDeg >= 0))));

    if (
      inBelizeCityBox &&
      (elevationMeters >= 0.4 || isInlandWaterway) &&
      (!coastQuery || coastQuery.signedLandDistM >= -1.0)
    ) {
      isUrbanBelize = true;
      if (persistedDemElev === null) provenance = 'surveyed-landmark';
    }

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
      isInlandWaterway&&(elevationMeters<0||waterSurfaceElevM!==undefined)
    );

    return {
      elevationMeters,
      isLand: elevationMeters >= 0 && waterSurfaceElevM===undefined,
      ...(waterSurfaceElevM===undefined?{}:{waterSurfaceElevM}),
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

  /**
   * Fast elevation-only query for physics collision and object grounding.
   */
  sampleElevation(latDeg: number, lonDeg: number): number {
    return this.sampleTerrain(latDeg, lonDeg, true).elevationMeters;
  }
}

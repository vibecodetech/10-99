/**
 * File: src/geospatial/terrainSampleCore.ts — shared synchronous terrain height and water sampling.
 * Purpose: evaluate physical height, land mask, hydrology and provenance once per query.
 * Responsibilities: persistent DEM, provisional fallback relief, mapped coast/water corrections.
 * Non-responsibilities: biome/color classification, mesh construction, rendering, acquisition.
 * Layer: L2 sampling; reads DEM and hydrology singleton stores; owns no mutable state.
 * Depends on constants.ts, types.ts, world/narcoElevationGrid.ts, channelTerrainProfile.ts,
 * narcoHydrology.ts, urbanTerrainPolicy.ts, globalLandMask.ts, reliefFallback.ts and noise.ts.
 * R88: legacyTerrainSupport.ts owns provisional bed/stage classification.
 * Consumer: geospatialPipeline.ts; public sampleTerrainCore, sampleTerrainPhysicalCore, TerrainSampleCore.
 * R190: persisted DEM physical queries omit global coastline mask and presentation
 * noise; fallback still uses them. Both projections share the exact height/hydrology path.
 * Tests tests/terrain-physical-projection.ts; KB r190-entry-performance-audit.md; CHANGELOG v0.1.145-alpha.
 * Units: WGS84 degrees, metres in current game datum; unit direction and dimensionless mask/noise.
 * Deterministic for fixed source revision; no network, writes or coordinate quantization.
 * Limitations: coarse DEM, provisional fallback/urban corrections and river stages; not survey.
 * Tests: tests/inland-terrain-continuity.ts, tests/terrain-atlas-query-parity.ts.
 * Knowledge: artifacts/geodesy-physics.md, recording-audit-register.md; CHANGELOG.md.
 * v0.1.113: observedDryTerrain.ts applies bounded owner dry-ground evidence before channel carving; tests/recorded-dry-ground.ts.
 * Recorded dry-ground policy corrects height and mask independently; owner
 * observations and synthesized urban fallback are not surveyed elevations.
 * Tests recorded-dry-ground-policy.ts. Mapped channel carving retains precedence.
 * R31: physical elevation and mapped water are independent of requested rendering LOD.
 * Preserve source DEM metres without synthetic high-detail displacement; the
 * existing provisional urban/coastal and mapped water corrections still apply.
 * R178: archived source polygons replace hand-drawn coastline and coast noise;
 * fallback elevation remains provisional. Tests global-land-mask.ts; KB r178-orbit-audit.md.
 * R234: optional local constructed-canal mask admission suppresses excavation only
 * at discarded mesh vertices; physical and ordinary samples remain unchanged.
 * See tests/terrain-physical-projection.ts, tests/canal-terrain-cutout.ts and r234-audit.md.
 * Status: candidate, runtime/owner acceptance unverified.
  * Surface carving uses narcoHydrology.querySurfaceWaterway; buried culverts are not exposed water.
 */
import {applyObservedDryGround} from './observedDryTerrain.ts';
import {DEFAULT_SPAWN_BELIZE} from '../constants.ts';
import type {DataProvenance} from '../types.ts';
import {narcoElevationGrid} from '../world/narcoElevationGrid.ts';
import {carveChannelTerrain,usesRetainedChannelBanks,channelForTerrainPatch} from '../world/channelTerrainProfile.ts';
import {classifyLegacyTerrainSupport,type LegacyTerrainSupport} from '../world/legacyTerrainSupport.ts';
import {inBelizeCityTerrainRegion} from './urbanTerrainPolicy.ts';
import {narcoHydrology} from '../world/narcoHydrology.ts';
import {evaluateLandMask} from './globalLandMask.ts';
import {RELIEF_FEATURES} from './reliefFallback.ts';
import {fbm3D,ridged3D,smoothstep} from './noise.ts';

const DEG_TO_RAD=Math.PI/180;

export interface TerrainSampleCore {
  nx:number; ny:number; nz:number;
  elevationMeters:number; landMask:number; detailNoise:number;
  isUrbanBelize:boolean; isInlandWaterway:boolean;
  groundSupport:LegacyTerrainSupport; provenance:DataProvenance;
}

type PhysicalTerrainCore=Pick<TerrainSampleCore,'elevationMeters'|'groundSupport'>;

/** Full presentation retains the exact archived coastline classification. */
export function sampleTerrainCore(latDeg:number,lonDeg:number,_highDetail:boolean,maskedConstructedCanal=false):TerrainSampleCore {
  return sampleCore(latDeg,lonDeg,true,maskedConstructedCanal);
}

/** Construction, collision and clearance need height/stage, not a visual mask.
 * On missing DEM data the shared fallback still evaluates mask and detail. */
export function sampleTerrainPhysicalCore(latDeg:number,lonDeg:number):PhysicalTerrainCore {
  return sampleCore(latDeg,lonDeg,false);
}

function sampleCore(latDeg:number,lonDeg:number,presentation:true,maskedConstructedCanal?:boolean):TerrainSampleCore;
function sampleCore(latDeg:number,lonDeg:number,presentation:false):PhysicalTerrainCore;
/** One physical algorithm; only presentation-only work can be omitted. */
function sampleCore(latDeg:number,lonDeg:number,presentation:boolean,maskedConstructedCanal=false):TerrainSampleCore|PhysicalTerrainCore {
  // Validate the shared geographic domain even if the global mask is skipped.
  if(!Number.isFinite(latDeg)||Math.abs(latDeg)>90||!Number.isFinite(lonDeg)||Math.abs(lonDeg)>180)
    throw new RangeError('Invalid terrain geographic coordinate');
  const latRad = latDeg * DEG_TO_RAD;
  const lonRad = lonDeg * DEG_TO_RAD;
  const cosLat = Math.cos(latRad);
  const nx = cosLat * Math.cos(lonRad);
  const ny = cosLat * Math.sin(lonRad);
  const nz = Math.sin(latRad);

  // 1. Sample NARCO Layer 2 persistent binary DEM first (Belize + Belize City inset)
  const persistedDemElev = narcoElevationGrid.sampleElevation(latDeg, lonDeg);

  // 2. Source coastline distance influences fallback relief and presentation,
  // never a persisted DEM's corrected physical height/stage. Do not compute
  // this expensive global field for an elevation-only query with a DEM hit.
  const maskEval = presentation||persistedDemElev===null?evaluateLandMask(latDeg,lonDeg):null;

  const dLatBelize = latDeg - DEFAULT_SPAWN_BELIZE.latDeg;
  const dLonBelize = lonDeg - DEFAULT_SPAWN_BELIZE.lonDeg;
  const belizeDistDeg = Math.hypot(dLatBelize, dLonBelize);
  const belizeBlend = 1.0 - smoothstep(0.032, 0.095, belizeDistDeg);

  // Neutral scratch mask is never exposed when physical-only DEM sampling.
  let landMask = maskEval?.signedDistDeg??0;
  let elevationMeters: number;
  let provenance: DataProvenance = 'procedural-detail';

  // A render quality request cannot select a different physical surface.
  // The same deterministic detail field is used by fallback and urban policy;
  // persisted elevations retain their source metre values before corrections.
  const detailNoise = presentation||persistedDemElev===null?fbm3D(nx * 240.0, ny * 240.0, nz * 240.0, 3):0;

  if (persistedDemElev !== null) {
    elevationMeters = persistedDemElev;
    if (elevationMeters >= 0.05) {
      landMask = Math.max(0.06, Math.abs(landMask) + 0.06);
    } else if (elevationMeters <= -0.15) {
      landMask = Math.min(-0.06, -Math.abs(landMask) - 0.06);
    }
    provenance = 'narco-persistent-dem';
  } else {
    // Offline fallback elevation synthesis requires the real source mask.
    if(!maskEval)throw Error('Missing fallback terrain mask');
    if (maskEval.isLand) {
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

    // Provisional fallback relief is deterministic at every rendering LOD.
    const localReliefAmp =
      elevationMeters > 350 ? 28.0 : elevationMeters > 5 ? 4.2 : 1.2;
    elevationMeters +=
      detailNoise * localReliefAmp * (1.0 - belizeBlend * 0.85);
    const microNoise = fbm3D(nx * 1800.0, ny * 1800.0, nz * 1800.0, 2);
    elevationMeters += microNoise * 0.75 * (1.0 - belizeBlend * 0.9);
    // Synthetic relief must not invent islands or cut through source land.
    // Only fallback heights are constrained; DEM and mapped hydrology remain authoritative.
    elevationMeters=maskEval.isLand?Math.max(.05,elevationMeters):Math.min(-.05,elevationMeters);
  }

  // 3. Authoritative OSM Coastline & Waterway Hydrological Alignment
  //    Uses real Layer 2 OSM coastlines (LAND on left, SEA on right) and
  //    mapped rivers/canals/drains so the Caribbean Sea meets the seawall
  //    directly and Haulover Creek flows cleanly under every Belize bridge.
  let isUrbanBelize = false;
  const inBelizeCityBox=inBelizeCityTerrainRegion(latDeg,lonDeg);

  // The spatial source index, not render LOD, decides mapped water availability.
  const coastQuery = narcoHydrology.queryCoastline(latDeg, lonDeg);
  // Resident canal meshes already own their excavated bed. Hidden local terrain
  // vertices must not drag adjacent visible ground down into that bed.
  const waterQuery = channelForTerrainPatch(narcoHydrology.querySurfaceWaterway(latDeg, lonDeg),maskedConstructedCanal);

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

  // Owner-confirmed dry residential ground overrides contradictory low DEM
  // or provisional coast classification only inside the documented envelope.
  // Genuine mapped channels retain priority and are carved below this step.
  const correctedDry=applyObservedDryGround(latDeg,lonDeg,elevationMeters,landMask);
  elevationMeters=correctedDry.elevation;landMask=correctedDry.landMask;
  if(correctedDry.changed)provenance='procedural-detail';

  // Carve mapped rivers, canals, and urban drainage channels cleanly into terrain
  if (waterQuery) {
    // The constructed urban retaining walls define the wet footprint. Natural
    // rivers outside the city retain the broad bank slope, without changing raw DEM.
    const retained=usesRetainedChannelBanks(waterQuery.kind,inBelizeCityBox);
    const profile=carveChannelTerrain(elevationMeters,waterQuery.distM,waterQuery.halfWidthM,waterQuery.bedElevM,retained);
    elevationMeters=profile.elev;
  }
  // Classify the completed bed against the same provisional stage used by
  // channel meshes and physical queries, including elevated inland rivers.
  const groundSupport=classifyLegacyTerrainSupport(elevationMeters,waterQuery,inBelizeCityBox);
  // Both projections use identical bed/stage classification and validation.
  // Do not expose presentation scratch fields on the physical-only path.
  if(!presentation)return {elevationMeters,groundSupport};
  if(!maskEval)throw Error('Missing presentation terrain mask');
  const insideWaterway=groundSupport.kind==='river_bed'||groundSupport.kind==='canal_bed';
  if(insideWaterway&&elevationMeters<0)landMask=Math.min(landMask,-.05);

  const onLandSideOfCoast = Boolean(coastQuery && coastQuery.signedLandDistM >= -1.0);
  const clearlyOffshoreSea = Boolean(
    coastQuery && coastQuery.signedLandDistM < (inBelizeCityBox ? -35.0 : -6.0)
  );
  const isInlandWaterway =
    insideWaterway ||
    (groundSupport.kind==='water_bed' &&
      !clearlyOffshoreSea &&
      (onLandSideOfCoast ||
        (inBelizeCityBox && (lonDeg < -88.176 || !coastQuery || maskEval.signedDistDeg >= 0))));

  if (
    inBelizeCityBox &&
    (elevationMeters >= 0.4 || isInlandWaterway) &&
    (!coastQuery || coastQuery.signedLandDistM >= -1.0)
  ) {
    isUrbanBelize = true;
    // A synthetic fallback height has no survey provenance.
    if (persistedDemElev === null) provenance = 'procedural-detail';
  }

  return {nx,ny,nz,elevationMeters,landMask,detailNoise,isUrbanBelize,isInlandWaterway,groundSupport,provenance};
}

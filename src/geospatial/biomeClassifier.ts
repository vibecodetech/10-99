/**
 * File: src/geospatial/biomeClassifier.ts — shared provisional biome presentation.
 * L2/L3 presentation; owns classification and linear RGB conversion, not
 * physical terrain, water-stage authority, surveyed climate/landcover or IO.
 * Depends on ../types.ts, ./noise.ts, ./provisionalClimate.ts and
 * ./terrestrialBiomePalette.ts; consumer geospatialPipeline.ts.
 * Public BiomeResult, classifyBiome. WGS84 degrees, game ASL metres, Celsius,
 * dimensionless moisture/noise/density and linear RGB 0..1. Deterministic.
 * Mapped inland-water precedence and special marine/urban/ice/alpine/coastal
 * branches retained. R182 removes hard climate rectangles and terrestrial
 * palette switches; labels remain discrete, and estimated climate can change
 * label/density. No claim of measured land cover or complete visual acceptance.
 * Tests tests/provisional-climate.ts; KB r182-climate-audit.md; CHANGELOG
 * v0.1.142-alpha baseline. Status: candidate, integrated GPU pending.
 */
import type {BiomeType} from '../types.ts';
import {smoothstep} from './noise.ts';
import {sampleProvisionalMoisture} from './provisionalClimate.ts';
import {terrestrialBiomePresentation} from './terrestrialBiomePalette.ts';

export interface BiomeResult {
  biome: BiomeType;
  /** Provisional linear RGB albedo (0..1) for terrain presentation. */
  colorR: number;
  colorG: number;
  colorB: number;
  temperatureC: number;
  moisture: number;
  vegetationDensity: number;
}

/** Convert perceptual sRGB to linear reflectance; retain the legacy clamp. */
function srgbToLinear(c: number): number {
  const clamped = Math.max(0.0, Math.min(1.0, c));
  return clamped <= 0.04045
    ? clamped / 12.92
    : Math.pow((clamped + 0.055) / 1.055, 2.4);
}

/** Preserve a single conversion path for all terrestrial and wet palettes. */
function makeBiome(
  biome: BiomeType,
  srgbR: number,
  srgbG: number,
  srgbB: number,
  temperatureC: number,
  moisture: number,
  vegetationDensity: number,
): BiomeResult {
  return {
    biome,
    colorR: srgbToLinear(srgbR),
    colorG: srgbToLinear(srgbG),
    colorB: srgbToLinear(srgbB),
    temperatureC,
    moisture,
    vegetationDensity,
  };
}

/** Classify provisional presentation using the shared physical terrain sample. */
export function classifyBiome(
  latDeg: number,
  lonDeg: number,
  elevationMeters: number,
  landMask: number,
  noiseVal: number,
  detailNoise: number,
  isUrbanBelize: boolean,
  isInlandWaterway = false,
): BiomeResult {
  const absLat = Math.abs(latDeg);

  // 0. Inland Rivers, Canals & Urban Drainage Channels (NEVER marine coral reef!)
  // Caller identifies wet beds, which may be above mean sea level.
  if (isInlandWaterway) {
    const silt = detailNoise * 0.04;
    return makeBiome(
      isUrbanBelize ? 'urban_coastal' : 'mangrove_wetland',
      0.16 + silt,
      0.24 + silt,
      0.21 + silt,
      27.0,
      1.0,
      0,
    );
  }

  // 1. Provisional marine and underwater biomes; planetary water palette is separate.
  if (elevationMeters < 0) {
    if (elevationMeters < -6000) {
      return makeBiome('ocean_trench', 0.04, 0.08, 0.15, 2.0, 1.0, 0);
    }
    if (elevationMeters < -250) {
      const t = smoothstep(-5000, -250, elevationMeters);
      return makeBiome(
        'abyssal_ocean',
        0.07 + t * 0.07,
        0.13 + t * 0.11,
        0.22 + t * 0.12,
        4.0 + t * 10.0,
        1.0,
        0,
      );
    }
    // Legacy estimated tropical reef shelf classification, not measured reef evidence.
    const isReefBelt =
      absLat < 26.0 &&
      elevationMeters > -42.0 &&
      (elevationMeters > -18.0 || noiseVal > 0.1);
    if (isReefBelt) {
      const coralPatch = smoothstep(-0.1, 0.45, detailNoise + noiseVal * 0.5);
      return makeBiome(
        'coral_reef',
        0.52 - coralPatch * 0.13,
        0.51 - coralPatch * 0.09,
        0.38 - coralPatch * 0.11,
        27.0,
        1.0,
        0.55 + coralPatch * 0.35,
      );
    }
    const shallowT = smoothstep(-250, 0, elevationMeters);
    return makeBiome(
      'continental_shelf',
      0.24 + shallowT * 0.32,
      0.29 + shallowT * 0.28,
      0.26 + shallowT * 0.18,
      Math.max(2, 26 - absLat * 0.35),
      1.0,
      shallowT * 0.35,
    );
  }

  // 2. Retain the estimated sea-level curve and lapse rate.
  const seaLevelTemp = 29.0 - 0.08 * absLat - 0.0072 * absLat * absLat;
  const temperatureC = seaLevelTemp - elevationMeters * 0.0065 + noiseVal * 2.5;

  // 3. Replace rectangular climate membership with a continuous provisional field.
  const moisture=sampleProvisionalMoisture(latDeg,lonDeg,noiseVal);

  // 4. Urban Belize Coastal District (natural coastal tropical turf, earth & paved grounds)
  if (isUrbanBelize && elevationMeters >= 0.35) {
    const shade = 0.94 + detailNoise * 0.08;
    return makeBiome(
      'urban_coastal',
      0.26 * shade,
      0.34 * shade,
      0.22 * shade,
      temperatureC,
      moisture,
      0.32,
    );
  }

  // 5. Polar Ice Caps & High-Altitude Glaciers (legacy provisional policy)
  const snowLine = Math.max(150, 5250 - absLat * 76 + noiseVal * 280);
  if (absLat > 70 || (absLat > 62 && lonDeg < -18 && lonDeg > -70) || elevationMeters > snowLine) {
    const iceTint = 0.80 + detailNoise * 0.06;
    return makeBiome(
      'glacier_ice',
      Math.min(0.88, iceTint),
      Math.min(0.90, iceTint + 0.015),
      Math.min(0.93, iceTint + 0.03),
      temperatureC,
      moisture,
      0,
    );
  }

  // 6. Alpine Rock & Steep High Peaks
  if (elevationMeters > snowLine - 950 || elevationMeters > 3400) {
    const rock = 0.36 + detailNoise * 0.09;
    return makeBiome(
      'alpine_rock',
      rock + 0.04,
      rock + 0.018,
      rock - 0.01,
      temperatureC,
      moisture,
      0.04,
    );
  }

  // 7. Coastal Beaches & Tropical Mangroves
  if (elevationMeters < 3.5 && landMask < 0.06) {
    if (absLat < 27 && moisture > 0.65 && detailNoise > 0.08) {
      return makeBiome(
        'mangrove_wetland',
        0.16,
        0.28,
        0.14,
        temperatureC,
        0.95,
        0.85,
      );
    }
    return makeBiome(
      'coastal_beach',
      0.61 + detailNoise * 0.05,
      0.55 + detailNoise * 0.04,
      0.42 + detailNoise * 0.03,
      temperatureC,
      moisture,
      0.14,
    );
  }

  // 8. Discrete gameplay label, continuous provisional terrestrial color.
  const surface=terrestrialBiomePresentation(temperatureC,moisture,detailNoise);
  return makeBiome(surface.biome,...surface.srgb,temperatureC,moisture,surface.vegetationDensity);
}

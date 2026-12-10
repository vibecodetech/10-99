import {BiomeType} from '../types.ts';
import {smoothstep} from './noise.ts';

export interface BiomeResult {
  biome: BiomeType;
  /** Physically calibrated LINEAR RGB albedo (0..1) for Three.js PBR vertex colors & satellite baking. */
  colorR: number;
  colorG: number;
  colorB: number;
  temperatureC: number;
  moisture: number;
  vegetationDensity: number;
}

/**
 * Converts perceptual sRGB (0..1) into true linear PBR reflectance so Three.js
 * vertexColors & linearToSrgbByte texture baking never suffer double-gamma bleaching.
 */
function srgbToLinear(c: number): number {
  const clamped = Math.max(0.0, Math.min(1.0, c));
  return clamped <= 0.04045
    ? clamped / 12.92
    : Math.pow((clamped + 0.055) / 1.055, 2.4);
}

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

/**
 * Classifies natural biomes and physically calibrated Earth surface PBR albedos
 * from latitude, longitude, elevation, landmask, and regional climate belts.
 */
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

  // 1. Marine & Underwater Bathymetry Biomes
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
    // Tropical coral reef shelf (Caribbean / Mesoamerican Barrier Reef / Indo-Pacific)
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

  // 2. Climate Temperature (physically calibrated Earth sea-level curve + 6.5°C/km lapse rate)
  const seaLevelTemp = 29.0 - 0.08 * absLat - 0.0072 * absLat * absLat;
  const temperatureC = seaLevelTemp - elevationMeters * 0.0065 + noiseVal * 2.5;

  // 3. Regional Aridity & Moisture Model
  let moisture = 0.55 + noiseVal * 0.22;
  const subtropBand = Math.exp(-((absLat - 25.0) ** 2) / 95.0);
  moisture -= subtropBand * 0.26;
  const itcz = Math.exp(-(latDeg * latDeg) / 140.0);
  moisture += itcz * 0.32;

  const inSahara = latDeg > 13 && latDeg < 33 && lonDeg > -17 && lonDeg < 37;
  const inArabia = latDeg > 14 && latDeg < 33 && lonDeg >= 37 && lonDeg < 60;
  const inAtacama = latDeg > -29 && latDeg < -16 && lonDeg > -72 && lonDeg < -67;
  const inOutback = latDeg > -31 && latDeg < -18 && lonDeg > 118 && lonDeg < 142;
  const inSonora = latDeg > 23 && latDeg < 36 && lonDeg > -117 && lonDeg < -104;
  const inGobi = latDeg > 37 && latDeg < 46 && lonDeg > 80 && lonDeg < 114;
  if (inSahara || inArabia || inAtacama) moisture -= 0.65;
  else if (inOutback || inSonora || inGobi) moisture -= 0.45;

  const inCentralAmerica = latDeg > 7 && latDeg < 21 && lonDeg > -94 && lonDeg < -77;
  const inAmazon = latDeg > -14 && latDeg < 6 && lonDeg > -76 && lonDeg < -48;
  const inCongo = latDeg > -6 && latDeg < 6 && lonDeg > 12 && lonDeg < 31;
  if (inCentralAmerica || inAmazon || inCongo) moisture += 0.35;

  moisture = Math.max(0.02, Math.min(1.0, moisture));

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

  // 5. Polar Ice Caps & High-Altitude Glaciers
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

  // 8. Terrestrial Biomes by Temperature & Moisture
  if (temperatureC < 1.5) {
    return makeBiome(
      'tundra',
      0.42 + detailNoise * 0.05,
      0.43 + detailNoise * 0.05,
      0.34 + detailNoise * 0.04,
      temperatureC,
      moisture,
      0.14,
    );
  }

  if (moisture < 0.22) {
    const dune = detailNoise * 0.07;
    return makeBiome(
      'desert',
      0.66 + dune,
      0.53 + dune * 0.8,
      0.36 + dune * 0.6,
      temperatureC,
      moisture,
      0.03,
    );
  }

  if (moisture < 0.36) {
    return makeBiome(
      'scrubland',
      0.47 + detailNoise * 0.05,
      0.43 + detailNoise * 0.04,
      0.27 + detailNoise * 0.03,
      temperatureC,
      moisture,
      0.2,
    );
  }

  if (temperatureC > 21.0 && moisture > 0.62) {
    const lush = detailNoise * 0.05;
    return makeBiome(
      'tropical_rainforest',
      0.13 + lush,
      0.29 + lush,
      0.12 + lush * 0.5,
      temperatureC,
      moisture,
      0.92,
    );
  }

  if (temperatureC > 19.0) {
    return makeBiome(
      'tropical_savanna',
      0.39 + detailNoise * 0.05,
      0.44 + detailNoise * 0.04,
      0.21 + detailNoise * 0.03,
      temperatureC,
      moisture,
      0.42,
    );
  }

  if (temperatureC < 8.5) {
    return makeBiome(
      'boreal_forest',
      0.15 + detailNoise * 0.04,
      0.26 + detailNoise * 0.04,
      0.16 + detailNoise * 0.04,
      temperatureC,
      moisture,
      0.72,
    );
  }

  if (moisture > 0.52) {
    return makeBiome(
      'temperate_forest',
      0.20 + detailNoise * 0.05,
      0.34 + detailNoise * 0.05,
      0.17 + detailNoise * 0.04,
      temperatureC,
      moisture,
      0.76,
    );
  }

  return makeBiome(
    'grassland',
    0.34 + detailNoise * 0.05,
    0.43 + detailNoise * 0.05,
    0.22 + detailNoise * 0.04,
    temperatureC,
    moisture,
    0.34,
  );
}

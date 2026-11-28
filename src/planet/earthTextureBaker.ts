import * as THREE from 'three';

import {getGlobalCityLightAnchors} from '../geospatial/americasAtlas.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {fbm3D, ridged3D, smoothstep} from '../geospatial/noise.ts';

export interface BakedEarthTextures {
  albedoMap: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  specularMaskMap: THREE.DataTexture;
  nightLightsMap: THREE.DataTexture;
  width: number;
  height: number;
  dispose: () => void;
}

const DEG_TO_RAD = Math.PI / 180.0;

/**
 * 100% Offline Planetary Texture Baker (Zero Network Calls).
 *
 * Deterministically synthesizes four equirectangular GPU maps aligned with the
 * WGS84 GeospatialPipeline & Americas Atlas:
 * 1. albedoMap (sRGB): Natural-color satellite landmasses, rainforests, deserts,
 *    snow-capped cordilleras, coral reef shelves, and deep pelagic bathymetry.
 * 2. normalMap (Linear): Sobel 3D topographic relief normal map derived from
 *    real-world elevation & mountain ranges so continents read as genuine 3D
 *    relief from orbit instead of flat painted polygons.
 * 3. specularMaskMap (Linear): R = Ocean Mask (for solar glint), G = Roughness,
 *    B = Shallow/Reef scattering factor.
 * 4. nightLightsMap (sRGB): Warm amber-gold metropolitan lights plotted at real
 *    WGS84 coordinates for Americas & global cities, towns, and coastal corridors.
 */
export function bakeOfflineEarthTextures(
  pipeline: GeospatialPipeline,
  isSoftwareGl: boolean,
): BakedEarthTextures {
  const width = isSoftwareGl ? 768 : 1536;
  const height = isSoftwareGl ? 384 : 768;
  const texelCount = width * height;

  const elevField = new Float32Array(texelCount);
  const landField = new Float32Array(texelCount);
  const albedoBytes = new Uint8Array(texelCount * 4);
  const normalBytes = new Uint8Array(texelCount * 4);
  const specBytes = new Uint8Array(texelCount * 4);
  const nightBytes = new Uint8Array(texelCount * 4);

  // Precompute trig tables per row & column for fast offline baking
  const cosLatArr = new Float32Array(height);
  const sinLatArr = new Float32Array(height);
  const latDegArr = new Float32Array(height);
  for (let y = 0; y < height; y++) {
    // DataTexture row 0 = v=0 = South Pole (-90°), row H-1 = v=1 = North Pole (+90°)
    const v = (y + 0.5) / height;
    const latDeg = v * 180.0 - 90.0;
    const latRad = latDeg * DEG_TO_RAD;
    latDegArr[y] = latDeg;
    cosLatArr[y] = Math.cos(latRad);
    sinLatArr[y] = Math.sin(latRad);
  }

  const cosLonArr = new Float32Array(width);
  const sinLonArr = new Float32Array(width);
  const lonDegArr = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    const u = (x + 0.5) / width;
    const lonDeg = u * 360.0 - 180.0;
    const lonRad = lonDeg * DEG_TO_RAD;
    lonDegArr[x] = lonDeg;
    cosLonArr[x] = Math.cos(lonRad);
    sinLonArr[x] = Math.sin(lonRad);
  }

  // Pass 1: Sample terrain, satellite albedo, smooth coastal SDF, and ocean/roughness mask
  for (let y = 0; y < height; y++) {
    const latDeg = latDegArr[y];
    const cosLat = cosLatArr[y];
    const sinLat = sinLatArr[y];
    const rowOff = y * width;

    for (let x = 0; x < width; x++) {
      const lonDeg = lonDegArr[x];
      const idx = rowOff + x;
      const p4 = idx * 4;

      const sample = pipeline.sampleTerrain(latDeg, lonDeg, false);
      const nx = cosLat * cosLonArr[x];
      const ny = cosLat * sinLonArr[x];
      const nz = sinLat;

      // Multi-frequency geological satellite detail (mountain chains, river valleys, deserts)
      const satMicro = fbm3D(nx * 58.0, ny * 58.0, nz * 58.0, 2);
      const satRidge = ridged3D(nx * 72.0, ny * 72.0, nz * 72.0, 2);

      const isIceOcean = sample.biome === 'glacier_ice' && sample.elevationMeters < 0;
      const isWater = !sample.isLand && !isIceOcean;

      // Store relief height for Sobel 3D normal baking (accentuate mountain chains & cordilleras)
      let reliefH: number;
      if (sample.isLand) {
        const mtnFactor = smoothstep(260, 2100, sample.elevationMeters);
        reliefH =
          sample.elevationMeters * 1.15 +
          satRidge * (240 + mtnFactor * 1450) +
          satMicro * 130;
      } else {
        reliefH = Math.max(-600, sample.elevationMeters * 0.08);
      }
      elevField[idx] = reliefH;
      landField[idx] = isWater ? 0.0 : 1.0;

      // Smooth signed shoreline field encoded into specBytes[p4 + 3] (0.5 = coastline)
      // Enables infinite-resolution GPU coastline sharpening with zero blocky texel stairs!
      const coastSdf = isIceOcean
        ? 0.9
        : Math.max(0.0, Math.min(1.0, 0.5 + (sample.elevationMeters / 220.0) * 0.5));

      let sr: number;
      let sg: number;
      let sb: number;
      let oceanMask = 0.0;
      let roughness = 0.88;
      let shelfGlow = 0.0;

      if (isWater) {
        oceanMask = 1.0;
        roughness = 0.18;
        const depth = -sample.elevationMeters;
        const reefBoost =
          sample.biome === 'coral_reef' ||
          (Math.abs(latDeg) < 28 && depth < 110)
            ? 1.0
            : 0.0;

        if (depth < 75) {
          const t = depth / 75;
          shelfGlow = (1.0 - t) * (0.7 + reefBoost * 0.3);
          // Vibrant tropical Caribbean / Bahamas / Belize turquoise barrier reef shelves
          sr = (0.042 + reefBoost * 0.058) * (1 - t) + 0.022 * t;
          sg = (0.31 + reefBoost * 0.26) * (1 - t) + 0.155 * t;
          sb = (0.45 + reefBoost * 0.20) * (1 - t) + 0.34 * t;
        } else if (depth < 450) {
          const t = (depth - 75) / 375;
          shelfGlow = (1.0 - t) * 0.24;
          sr = 0.022 * (1 - t) + 0.009 * t;
          sg = 0.155 * (1 - t) + 0.062 * t;
          sb = 0.34 * (1 - t) + 0.21 * t;
        } else {
          const t = Math.min(1.0, (depth - 450) / 5200);
          sr = 0.009 * (1 - t) + 0.004 * t;
          sg = 0.062 * (1 - t) + 0.022 * t;
          sb = 0.21 * (1 - t) + 0.098 * t;
        }
        const curr = satMicro * 0.011;
        sr = Math.max(0.002, sr + curr * 0.35);
        sg = Math.max(0.012, sg + curr * 0.75);
        sb = Math.max(0.055, sb + curr * 1.05);
      } else {
        // Rich satellite landmass imagery: lush rainforests, arid basins, snow-dusted peaks
        const grain = 1.0 + satMicro * 0.20 + (satRidge - 0.35) * 0.14;
        sr = sample.colorR * grain;
        sg = sample.colorG * grain;
        sb = sample.colorB * grain;

        if (sample.elevationMeters > 2_750) {
          const snow = smoothstep(2_750, 4_400, sample.elevationMeters + satRidge * 720);
          sr = sr * (1 - snow) + 0.80 * snow;
          sg = sg * (1 - snow) + 0.83 * snow;
          sb = sb * (1 - snow) + 0.87 * snow;
          roughness = 0.88 * (1 - snow) + 0.50 * snow;
        } else if (sample.biome === 'glacier_ice') {
          roughness = 0.44;
        } else if (sample.biome === 'desert') {
          roughness = 0.92;
        } else {
          roughness = 0.85;
        }
      }

      albedoBytes[p4] = linearToSrgbByte(sr);
      albedoBytes[p4 + 1] = linearToSrgbByte(sg);
      albedoBytes[p4 + 2] = linearToSrgbByte(sb);
      albedoBytes[p4 + 3] = 255;

      specBytes[p4] = Math.round(oceanMask * 255);
      specBytes[p4 + 1] = Math.round(roughness * 255);
      specBytes[p4 + 2] = Math.round(Math.min(1, shelfGlow) * 255);
      specBytes[p4 + 3] = Math.round(coastSdf * 255);
    }
  }

  // Pass 2: Sobel 3D Relief Normal Map (tangent space: X = East, Y = North, Z = Up)
  const normalScale = isSoftwareGl ? 0.0020 : 0.00255;
  for (let y = 0; y < height; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(height - 1, y + 1);
    const latWeight = Math.max(0.28, cosLatArr[y]);

    for (let x = 0; x < width; x++) {
      const xm = (x - 1 + width) % width;
      const xp = (x + 1) % width;
      const idx = y * width + x;
      const p4 = idx * 4;

      if (landField[idx] < 0.5) {
        normalBytes[p4] = 128;
        normalBytes[p4 + 1] = 128;
        normalBytes[p4 + 2] = 255;
        normalBytes[p4 + 3] = 255;
        continue;
      }

      const hTL = elevField[yp * width + xm];
      const hT = elevField[yp * width + x];
      const hTR = elevField[yp * width + xp];
      const hL = elevField[y * width + xm];
      const hR = elevField[y * width + xp];
      const hBL = elevField[ym * width + xm];
      const hB = elevField[ym * width + x];
      const hBR = elevField[ym * width + xp];

      const dEast = (hTR + 2 * hR + hBR - (hTL + 2 * hL + hBL)) * 0.25;
      const dNorth = (hTL + 2 * hT + hTR - (hBL + 2 * hB + hBR)) * 0.25;

      const gx = (-dEast * normalScale) / latWeight;
      const gy = -dNorth * normalScale;
      const gz = 1.0;
      const invLen = 1.0 / Math.hypot(gx, gy, gz);

      normalBytes[p4] = Math.max(0, Math.min(255, Math.round((gx * invLen * 0.5 + 0.5) * 255)));
      normalBytes[p4 + 1] = Math.max(0, Math.min(255, Math.round((gy * invLen * 0.5 + 0.5) * 255)));
      normalBytes[p4 + 2] = Math.max(0, Math.min(255, Math.round((gz * invLen * 0.5 + 0.5) * 255)));
      normalBytes[p4 + 3] = 255;
    }
  }

  // Pass 3: Night-Side City Lights (real WGS84 Americas + Global anchors + urban clusters)
  const anchors = getGlobalCityLightAnchors();
  const lightAccum = new Float32Array(texelCount);

  for (let a = 0; a < anchors.length; a++) {
    const anchor = anchors[a];
    const cx = ((anchor.lonDeg + 180.0) / 360.0) * width;
    const cy = ((anchor.latDeg + 90.0) / 180.0) * height;
    const radiusPx = Math.max(
      1.6,
      (width / 1024) * (2.2 + anchor.intensity * 6.5),
    );
    const rCeil = Math.ceil(radiusPx * 1.5);
    const cosLat = Math.max(0.25, Math.cos(anchor.latDeg * DEG_TO_RAD));

    for (let dy = -rCeil; dy <= rCeil; dy++) {
      const py = Math.floor(cy + dy);
      if (py < 0 || py >= height) continue;
      for (let dx = -rCeil; dx <= rCeil; dx++) {
        const px = (Math.floor(cx + dx) + width) % width;
        const idx = py * width + px;
        if (landField[idx] < 0.5) continue;

        const dLatPx = py + 0.5 - cy;
        const dLonPx = (dx) * cosLat;
        const dist = Math.hypot(dLonPx, dLatPx);
        if (dist > radiusPx * 1.45) continue;

        const core = Math.exp(-(dist * dist) / Math.max(0.45, radiusPx * radiusPx * 0.24));
        const sprawl =
          Math.exp(-(dist * dist) / Math.max(1.2, radiusPx * radiusPx * 0.95)) * 0.42;
        // Organic street-grid speckle modulation
        const speckle =
          0.65 +
          0.35 *
            Math.sin(px * 12.9898 + py * 78.233 + a * 3.17) *
            Math.cos(px * 39.12 - py * 19.47);
        const val = (core + sprawl) * anchor.intensity * Math.max(0.35, speckle);
        lightAccum[idx] = Math.min(1.8, lightAccum[idx] + val);
      }
    }
  }

  for (let i = 0; i < texelCount; i++) {
    const intensity = lightAccum[i];
    if (intensity <= 0.008) continue;
    const clamped = Math.min(1.0, intensity);
    const p4 = i * 4;
    // Warm sodium-vapor amber outskirts transitioning to bright cream-gold urban cores
    const r = Math.min(1.0, clamped * 1.15);
    const g = Math.min(1.0, Math.pow(clamped, 1.15) * 0.84);
    const b = Math.min(1.0, Math.pow(clamped, 1.65) * 0.48);
    nightBytes[p4] = linearToSrgbByte(r);
    nightBytes[p4 + 1] = linearToSrgbByte(g);
    nightBytes[p4 + 2] = linearToSrgbByte(b);
    nightBytes[p4 + 3] = 255;
  }

  const makeTex = (
    data: Uint8Array,
    colorSpace: THREE.ColorSpace,
  ): THREE.DataTexture => {
    const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
    tex.colorSpace = colorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = isSoftwareGl ? 2 : 8;
    tex.needsUpdate = true;
    return tex;
  };

  const albedoMap = makeTex(albedoBytes, THREE.SRGBColorSpace);
  const normalMap = makeTex(normalBytes, THREE.NoColorSpace);
  const specularMaskMap = makeTex(specBytes, THREE.NoColorSpace);
  const nightLightsMap = makeTex(nightBytes, THREE.SRGBColorSpace);

  return {
    albedoMap,
    normalMap,
    specularMaskMap,
    nightLightsMap,
    width,
    height,
    dispose: () => {
      albedoMap.dispose();
      normalMap.dispose();
      specularMaskMap.dispose();
      nightLightsMap.dispose();
    },
  };
}

function linearToSrgbByte(linear: number): number {
  const c = Math.max(0, Math.min(1, linear));
  const srgb = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1.0 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(srgb * 255)));
}

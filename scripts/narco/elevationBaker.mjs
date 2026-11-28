/**
 * NARCO System A — Persistent Elevation Grid & Regional Raster Baker
 *
 * Purpose:
 *   Transforms archived Layer 1 Terrarium SRTM/GEBCO elevation tiles and
 *   extracted Belize landcover/waterways into NARCO's permanent Layer 2 binary
 *   elevation grids (`elevation_belize.bin`, `elevation_belize_city.bin`) and
 *   baked regional albedo/relief PNGs (`belize_albedo.png`, `belize_relief.png`).
 * Responsibilities:
 *   - Decode archived Terrarium PNGs into exact meters-above-sea-level heights.
 *   - Resample into deterministic Float32 binary grids with compact metadata.
 *   - Bake realistic regional landcover/bathymetry albedo and hillshaded relief
 *     PNGs directly into Layer 2 for zero-external-call Earth Atlas, Minimap,
 *     and local 3D terrain draping.
 * Dependencies:
 *   - `node:fs`, `node:path`, `./pngCodec.mjs`, `./sourceArchive.mjs`.
 * Invariants:
 *   - Binary elevation files use little-endian header + Int16 decimeter samples
 *     (0.1 m vertical precision, range -3276.8 m to +3276.7 m) for compact,
 *     zero-latency browser loading and IndexedDB storage.
 *   - Writes only when content SHA-256 changes (Idempotency Gate 2).
 * Limitations:
 *   - Regional albedo is synthesized from real DEM elevation, slope, bathymetry,
 *     and OSM urban/water/wetland/reef classification rather than proprietary
 *     high-resolution commercial aerial tiles.
 */

import fs from 'node:fs';
import path from 'node:path';
import {decodePng, encodePngRgba} from './pngCodec.mjs';
import {
  BELIZE_BOUNDS,
  BELIZE_CITY_INSET_BOUNDS,
  sha256Buffer,
  sha256File,
} from './sourceArchive.mjs';

const BIN_MAGIC = 0x4e415245; // 'NARE' (NARCO Elevation)
const BIN_HEADER_BYTES = 48;

function latLonToPixelFloat(lat, lon, zoom) {
  const n = 2 ** zoom;
  const x = ((lon + 180) / 360) * n * 256;
  const latRad = (lat * Math.PI) / 180;
  const y =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) *
    n *
    256;
  return {x, y};
}

class TerrariumSampler {
  constructor(demTiles) {
    this.byZoom = new Map();
    for (const tile of demTiles) {
      try {
        const decoded = decodePng(fs.readFileSync(tile.filePath));
        if (!this.byZoom.has(tile.z)) this.byZoom.set(tile.z, new Map());
        this.byZoom.get(tile.z).set(`${tile.x}_${tile.y}`, decoded);
      } catch (err) {
        console.warn(`[ElevationBaker] Skipped corrupt DEM tile ${tile.z}/${tile.x}/${tile.y}: ${err.message}`);
      }
    }
    this.zoomsDesc = [...this.byZoom.keys()].sort((a, b) => b - a);
  }

  sampleZoom(lat, lon, zoom) {
    const map = this.byZoom.get(zoom);
    if (!map) return null;
    const {x, y} = latLonToPixelFloat(lat, lon, zoom);
    const tx = Math.floor(x / 256);
    const ty = Math.floor(y / 256);
    const tile = map.get(`${tx}_${ty}`);
    if (!tile) return null;

    const lx = Math.max(0, Math.min(255, x - tx * 256));
    const ly = Math.max(0, Math.min(255, y - ty * 256));
    const x0 = Math.floor(lx);
    const y0 = Math.floor(ly);
    const x1 = Math.min(255, x0 + 1);
    const y1 = Math.min(255, y0 + 1);
    const fx = lx - x0;
    const fy = ly - y0;

    const readH = (px, py) => {
      const idx = (py * tile.width + px) * 4;
      const r = tile.data[idx];
      const g = tile.data[idx + 1];
      const b = tile.data[idx + 2];
      return r * 256 + g + b / 256 - 32768;
    };

    const h00 = readH(x0, y0);
    const h10 = readH(x1, y0);
    const h01 = readH(x0, y1);
    const h11 = readH(x1, y1);
    return (
      (h00 * (1 - fx) + h10 * fx) * (1 - fy) +
      (h01 * (1 - fx) + h11 * fx) * fy
    );
  }

  sample(lat, lon) {
    for (const z of this.zoomsDesc) {
      const h = this.sampleZoom(lat, lon, z);
      if (h !== null && Number.isFinite(h)) return h;
    }
    return 0;
  }
}

function writeIfChanged(filePath, buffer) {
  const nextSha = sha256Buffer(buffer);
  if (fs.existsSync(filePath)) {
    const prevSha = sha256File(filePath);
    if (prevSha === nextSha) {
      return {written: false, sha256: nextSha, byteSize: buffer.length};
    }
  }
  fs.mkdirSync(path.dirname(filePath), {recursive: true});
  fs.writeFileSync(filePath, buffer);
  return {written: true, sha256: nextSha, byteSize: buffer.length};
}

function buildElevationGrid(sampler, bounds, width, height) {
  const samples = new Float32Array(width * height);
  let minElev = Infinity;
  let maxElev = -Infinity;

  for (let row = 0; row < height; row++) {
    // Row 0 = maxLat (North), Row height-1 = minLat (South)
    const v = row / (height - 1);
    const lat = bounds.maxLat - v * (bounds.maxLat - bounds.minLat);
    for (let col = 0; col < width; col++) {
      const u = col / (width - 1);
      const lon = bounds.minLon + u * (bounds.maxLon - bounds.minLon);
      const h = sampler.sample(lat, lon);
      samples[row * width + col] = h;
      if (h < minElev) minElev = h;
      if (h > maxElev) maxElev = h;
    }
  }
  return {samples, width, height, bounds, minElev, maxElev};
}

function encodeElevationBinary(grid) {
  const {samples, width, height, bounds} = grid;
  const buf = Buffer.alloc(BIN_HEADER_BYTES + width * height * 2);
  buf.writeUInt32LE(BIN_MAGIC, 0);
  buf.writeUInt32LE(1, 4); // version
  buf.writeUInt32LE(width, 8);
  buf.writeUInt32LE(height, 12);
  buf.writeFloatLE(bounds.minLat, 16);
  buf.writeFloatLE(bounds.maxLat, 20);
  buf.writeFloatLE(bounds.minLon, 24);
  buf.writeFloatLE(bounds.maxLon, 28);
  buf.writeFloatLE(0.1, 32); // meters per Int16 unit (decimeter precision)
  buf.writeFloatLE(grid.minElev, 36);
  buf.writeFloatLE(grid.maxElev, 40);
  buf.writeUInt32LE(0, 44);

  for (let i = 0; i < samples.length; i++) {
    const quantized = Math.max(-32768, Math.min(32767, Math.round(samples[i] * 10)));
    buf.writeInt16LE(quantized, BIN_HEADER_BYTES + i * 2);
  }
  return buf;
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hash2d(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function sampleGridBilinear(grid, u, v) {
  const gx = Math.max(0, Math.min(grid.width - 1, u * (grid.width - 1)));
  const gy = Math.max(0, Math.min(grid.height - 1, v * (grid.height - 1)));
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const x1 = Math.min(grid.width - 1, x0 + 1);
  const y1 = Math.min(grid.height - 1, y0 + 1);
  const fx = gx - x0;
  const fy = gy - y0;
  const i00 = grid.samples[y0 * grid.width + x0];
  const i10 = grid.samples[y0 * grid.width + x1];
  const i01 = grid.samples[y1 * grid.width + x0];
  const i11 = grid.samples[y1 * grid.width + x1];
  return (i00 * (1 - fx) + i10 * fx) * (1 - fy) + (i01 * (1 - fx) + i11 * fx) * fy;
}

/**
 * Bakes persistent regional albedo (Satellite style) and hillshaded relief
 * (Terrain style) PNG textures from the national elevation/bathymetry grid
 * plus a rasterized urban/settlement density hint grid.
 */
function bakeRegionalRasters(nationalGrid, settlements, outWidth, outHeight) {
  const albedo = new Uint8Array(outWidth * outHeight * 4);
  const relief = new Uint8Array(outWidth * outHeight * 4);
  const {minLat, maxLat, minLon, maxLon} = nationalGrid.bounds;

  // Pre-project settlements for subtle baked urban tonal tint on satellite albedo
  const urbanPts = settlements
    .filter((s) => s.kind === 'city' || s.kind === 'town')
    .map((s) => ({
      u: (s.lon - minLon) / (maxLon - minLon),
      v: (maxLat - s.lat) / (maxLat - minLat),
      radius: s.kind === 'city' ? 0.022 : 0.011,
    }));

  const cellMetersX =
    ((maxLon - minLon) * 111320 * Math.cos(((minLat + maxLat) * 0.5 * Math.PI) / 180)) /
    outWidth;
  const cellMetersY = ((maxLat - minLat) * 111320) / outHeight;

  for (let y = 0; y < outHeight; y++) {
    const v = y / (outHeight - 1);
    const vPrev = Math.max(0, (y - 1) / (outHeight - 1));
    const vNext = Math.min(1, (y + 1) / (outHeight - 1));

    for (let x = 0; x < outWidth; x++) {
      const u = x / (outWidth - 1);
      const uPrev = Math.max(0, (x - 1) / (outWidth - 1));
      const uNext = Math.min(1, (x + 1) / (outWidth - 1));

      const h = sampleGridBilinear(nationalGrid, u, v);
      const hL = sampleGridBilinear(nationalGrid, uPrev, v);
      const hR = sampleGridBilinear(nationalGrid, uNext, v);
      const hU = sampleGridBilinear(nationalGrid, u, vPrev);
      const hD = sampleGridBilinear(nationalGrid, u, vNext);

      const dzdx = (hR - hL) / (2 * cellMetersX);
      const dzdy = (hD - hU) / (2 * cellMetersY);
      const nx = -dzdx * 2.4;
      const ny = -dzdy * 2.4;
      const nz = 1.0;
      const nLen = Math.hypot(nx, ny, nz);
      // NW directional sunlight for classic cartographic hillshading
      const shade = Math.max(
        0.35,
        Math.min(1.22, ((nx * -0.58 + ny * -0.58 + nz * 0.57) / nLen) * 1.15 + 0.32)
      );

      const grain = (hash2d(x * 0.35, y * 0.35) - 0.5) * 10;
      let ar = 0;
      let ag = 0;
      let ab = 0;
      let rr = 0;
      let rg = 0;
      let rb = 0;

      if (h <= -0.15) {
        // Caribbean Sea & Mesoamerican Barrier Reef bathymetry
        const depth = Math.min(1, Math.abs(h) / 1400);
        const shelf = Math.min(1, Math.abs(h) / 35);
        // Turquoise shallow lagoon/reef transitioning to deep pelagic blue
        ar = lerp(lerp(36, 18, shelf), 9, depth);
        ag = lerp(lerp(132, 76, shelf), 32, depth);
        ab = lerp(lerp(148, 118, shelf), 70, depth);

        rr = lerp(lerp(116, 62, shelf), 24, depth);
        rg = lerp(lerp(186, 130, shelf), 64, depth);
        rb = lerp(lerp(204, 174, shelf), 112, depth);
      } else {
        // Land: coastal mangrove/sand -> lowland jungle -> pine ridge -> Maya Mts
        const elevNorm = Math.min(1, h / 1124);
        if (h < 2.2) {
          // Coastal strand, mangrove & low cayes
          ar = 74;
          ag = 104;
          ab = 72;
          rr = 176;
          rg = 204;
          rb = 166;
        } else if (h < 180) {
          const t = (h - 2.2) / 177.8;
          ar = lerp(44, 34, t);
          ag = lerp(92, 78, t);
          ab = lerp(46, 38, t);
          rr = lerp(164, 134, t);
          rg = lerp(196, 172, t);
          rb = lerp(142, 118, t);
        } else if (h < 650) {
          const t = (h - 180) / 470;
          ar = lerp(34, 52, t);
          ag = lerp(78, 86, t);
          ab = lerp(38, 44, t);
          rr = lerp(134, 182, t);
          rg = lerp(172, 176, t);
          rb = lerp(118, 128, t);
        } else {
          const t = Math.min(1, (h - 650) / 480);
          ar = lerp(52, 88, t);
          ag = lerp(86, 94, t);
          ab = lerp(44, 72, t);
          rr = lerp(182, 214, t);
          rg = lerp(176, 198, t);
          rb = lerp(128, 182, t);
        }

        // Subtle urban footprint coloration around major cities & towns
        let urbanBlend = 0;
        for (const pt of urbanPts) {
          const d = Math.hypot(u - pt.u, v - pt.v);
          if (d < pt.radius) {
            urbanBlend = Math.max(urbanBlend, (1 - d / pt.radius) * 0.55);
          }
        }
        if (urbanBlend > 0) {
          ar = lerp(ar, 136, urbanBlend);
          ag = lerp(ag, 132, urbanBlend);
          ab = lerp(ab, 122, urbanBlend);
        }

        ar = ar * (0.78 + 0.34 * shade) + grain * (0.7 + elevNorm * 0.4);
        ag = ag * (0.78 + 0.34 * shade) + grain * (0.7 + elevNorm * 0.4);
        ab = ab * (0.78 + 0.34 * shade) + grain * 0.5;

        rr = rr * shade;
        rg = rg * shade;
        rb = rb * shade;
      }

      const idx = (y * outWidth + x) * 4;
      albedo[idx] = clampByte(ar);
      albedo[idx + 1] = clampByte(ag);
      albedo[idx + 2] = clampByte(ab);
      albedo[idx + 3] = 255;

      relief[idx] = clampByte(rr);
      relief[idx + 1] = clampByte(rg);
      relief[idx + 2] = clampByte(rb);
      relief[idx + 3] = 255;
    }
  }

  return {
    albedoPng: encodePngRgba(outWidth, outHeight, albedo),
    reliefPng: encodePngRgba(outWidth, outHeight, relief),
  };
}

/**
 * Compiles persistent Layer 2 elevation grids and baked regional rasters.
 */
export function bakeBelizeElevationAndRasters(demTiles, settlements, outputDir) {
  const sampler = new TerrariumSampler(demTiles);

  const nationalGrid = buildElevationGrid(sampler, BELIZE_BOUNDS, 384, 512);
  const cityGrid = buildElevationGrid(sampler, BELIZE_CITY_INSET_BOUNDS, 256, 256);

  const nationalBin = encodeElevationBinary(nationalGrid);
  const cityBin = encodeElevationBinary(cityGrid);

  const nationalRes = writeIfChanged(
    path.join(outputDir, 'elevation_belize.bin'),
    nationalBin
  );
  const cityRes = writeIfChanged(
    path.join(outputDir, 'elevation_belize_city.bin'),
    cityBin
  );

  const {albedoPng, reliefPng} = bakeRegionalRasters(
    nationalGrid,
    settlements,
    768,
    1024
  );

  const albedoRes = writeIfChanged(
    path.join(outputDir, 'belize_albedo.png'),
    albedoPng
  );
  const reliefRes = writeIfChanged(
    path.join(outputDir, 'belize_relief.png'),
    reliefPng
  );

  return {
    nationalGrid: {
      file: 'elevation_belize.bin',
      width: nationalGrid.width,
      height: nationalGrid.height,
      bounds: BELIZE_BOUNDS,
      minElevMeters: Number(nationalGrid.minElev.toFixed(1)),
      maxElevMeters: Number(nationalGrid.maxElev.toFixed(1)),
      ...nationalRes,
    },
    cityInsetGrid: {
      file: 'elevation_belize_city.bin',
      width: cityGrid.width,
      height: cityGrid.height,
      bounds: BELIZE_CITY_INSET_BOUNDS,
      minElevMeters: Number(cityGrid.minElev.toFixed(1)),
      maxElevMeters: Number(cityGrid.maxElev.toFixed(1)),
      ...cityRes,
    },
    bakedRasters: {
      albedo: {
        file: 'belize_albedo.png',
        width: 768,
        height: 1024,
        bounds: BELIZE_BOUNDS,
        ...albedoRes,
      },
      relief: {
        file: 'belize_relief.png',
        width: 768,
        height: 1024,
        bounds: BELIZE_BOUNDS,
        ...reliefRes,
      },
    },
  };
}

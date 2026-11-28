/**
 * NARCO System B — Persistent Binary Elevation & Bathymetry Grid Sampler
 *
 * Purpose:
 *   Loads and samples NARCO's pre-compiled Layer 2 binary elevation grids
 *   (`elevation_belize.bin` national grid + `elevation_belize_city.bin` coastal
 *   inset) with zero external runtime network requests.
 * Responsibilities:
 *   - Parse little-endian `NARE` binary elevation files into Int16 typed arrays.
 *   - Provide fast, zero-allocation synchronous bilinear elevation/bathymetry
 *     sampling in meters for terrain streaming, character grounding, and UI.
 *   - Prioritize higher-resolution Belize City inset seamlessly over national
 *     Belize grid with smooth edge feathering.
 * Dependencies:
 *   - `./worldRegistryTypes.ts`.
 * Invariants:
 *   - Synchronous `sampleElevation(lat, lon)` returns `null` outside Belize
 *     coverage so callers fall back to NARCO's global WGS84 planetary baseline.
 *   - Never triggers any external HTTP request.
 * Limitations:
 *   - Resolution is governed by System A's compiled grid density (Z11 city
 *     inset + Z8 national grid); higher-resolution LiDAR grids can drop in
 *     using the exact same `NARE` binary format.
 */

import type {GeoBounds} from './worldRegistryTypes';

const BIN_MAGIC = 0x4e415245; // 'NARE'
const BIN_HEADER_BYTES = 48;

export interface ParsedElevationGrid {
  id: string;
  width: number;
  height: number;
  bounds: GeoBounds;
  metersPerUnit: number;
  minElev: number;
  maxElev: number;
  samples: Int16Array;
  byteLength: number;
}

export function parseNarcoElevationBinary(
  id: string,
  buffer: ArrayBuffer
): ParsedElevationGrid | null {
  if (buffer.byteLength < BIN_HEADER_BYTES) return null;
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  if (magic !== BIN_MAGIC) return null;

  const width = view.getUint32(8, true);
  const height = view.getUint32(12, true);
  const minLat = view.getFloat32(16, true);
  const maxLat = view.getFloat32(20, true);
  const minLon = view.getFloat32(24, true);
  const maxLon = view.getFloat32(28, true);
  const metersPerUnit = view.getFloat32(32, true);
  const minElev = view.getFloat32(36, true);
  const maxElev = view.getFloat32(40, true);

  const expectedBytes = BIN_HEADER_BYTES + width * height * 2;
  if (buffer.byteLength < expectedBytes) return null;

  const samples = new Int16Array(buffer, BIN_HEADER_BYTES, width * height);
  return {
    id,
    width,
    height,
    bounds: {minLat, maxLat, minLon, maxLon},
    metersPerUnit,
    minElev,
    maxElev,
    samples,
    byteLength: buffer.byteLength,
  };
}

function sampleSingleGrid(
  grid: ParsedElevationGrid,
  lat: number,
  lon: number
): number | null {
  const {minLat, maxLat, minLon, maxLon} = grid.bounds;
  if (lat < minLat || lat > maxLat || lon < minLon || lon > maxLon) {
    return null;
  }

  const u = (lon - minLon) / (maxLon - minLon);
  const v = (maxLat - lat) / (maxLat - minLat);
  const gx = Math.max(0, Math.min(grid.width - 1, u * (grid.width - 1)));
  const gy = Math.max(0, Math.min(grid.height - 1, v * (grid.height - 1)));

  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const x1 = Math.min(grid.width - 1, x0 + 1);
  const y1 = Math.min(grid.height - 1, y0 + 1);
  const fx = gx - x0;
  const fy = gy - y0;

  const s = grid.samples;
  const w = grid.width;
  const h00 = s[y0 * w + x0];
  const h10 = s[y0 * w + x1];
  const h01 = s[y1 * w + x0];
  const h11 = s[y1 * w + x1];

  const raw =
    (h00 * (1 - fx) + h10 * fx) * (1 - fy) +
    (h01 * (1 - fx) + h11 * fx) * fy;
  return raw * grid.metersPerUnit;
}

export class NarcoElevationGrid {
  private nationalGrid: ParsedElevationGrid | null = null;
  private cityInsetGrid: ParsedElevationGrid | null = null;
  private revision=0;

  /** Changes only when an actual elevation grid is replaced. */
  getRevision():number{return this.revision;}

  setNationalGrid(grid: ParsedElevationGrid): void {
    if(this.nationalGrid!==grid){this.nationalGrid=grid;this.revision++;}
  }

  setCityInsetGrid(grid: ParsedElevationGrid): void {
    if(this.cityInsetGrid!==grid){this.cityInsetGrid=grid;this.revision++;}
  }

  isLoaded(): boolean {
    return this.nationalGrid !== null || this.cityInsetGrid !== null;
  }

  getSummary(): {
    nationalLoaded: boolean;
    cityInsetLoaded: boolean;
    totalBytes: number;
    minElevMeters: number;
    maxElevMeters: number;
  } {
    return {
      nationalLoaded: this.nationalGrid !== null,
      cityInsetLoaded: this.cityInsetGrid !== null,
      totalBytes:
        (this.nationalGrid?.byteLength ?? 0) +
        (this.cityInsetGrid?.byteLength ?? 0),
      minElevMeters: this.nationalGrid?.minElev ?? 0,
      maxElevMeters: this.nationalGrid?.maxElev ?? 0,
    };
  }

  /**
   * Synchronously samples persistent Belize DEM/bathymetry elevation in meters.
   * Blends smoothly along the Belize City inset boundary to eliminate steps.
   */
  sampleElevation(lat: number, lon: number): number | null {
    const nat = this.nationalGrid
      ? sampleSingleGrid(this.nationalGrid, lat, lon)
      : null;

    if (this.cityInsetGrid) {
      const city = sampleSingleGrid(this.cityInsetGrid, lat, lon);
      if (city !== null) {
        if (nat === null) return city;
        const b = this.cityInsetGrid.bounds;
        const margin = 0.012;
        const edgeDist = Math.min(
          lat - b.minLat,
          b.maxLat - lat,
          lon - b.minLon,
          b.maxLon - lon
        );
        if (edgeDist >= margin) return city;
        const t = Math.max(0, Math.min(1, edgeDist / margin));
        return nat + (city - nat) * t;
      }
    }

    return nat;
  }
}

export const narcoElevationGrid = new NarcoElevationGrid();

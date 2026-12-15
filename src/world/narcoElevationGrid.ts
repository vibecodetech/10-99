/**
 * src/world/narcoElevationGrid.ts — Exposes immutable grid inputs to ../planet/architectureStream.ts for worker cloning.
 * Implemented R211. See tests/architecture-stream.ts, r211-map.md, r211-release-audit.md and CHANGELOG.md.
 * File: src/world/narcoElevationGrid.ts — persistent binary elevation grid sampler
 * Layer: L2 read-only sampled terrain; owns loaded grid references/revision.
 * Consumers: narcoWorldRepo.ts, geospatial/terrainSampleCore.ts, inlandRiverDatum.ts,
 * terrain and road construction via GeospatialPipeline. Public ParsedElevationGrid,
 * parseNarcoElevationBinary, NarcoElevationGrid and narcoElevationGrid.
 * Units WGS84 degrees and existing game vertical datum metres; no geoid conversion.
 * R114: dispatch NARE v3 binary64 via elevationBinary64.ts; v1/v2 legacy
 * reads retained for current browser release, explicitly versioned and noncompliant.
 * Tests: tests/elevation-binary-contract.ts, tests/inland-terrain-continuity.ts.
 * Knowledge: R45 Master Register, world-reconstruction.md, CHANGELOG.md.
 * Status: R114 codec integration; no deployed grid replacement or survey acceptance.
 *
 * Purpose:
 *   Loads and samples NARCO's pre-compiled Layer 2 binary elevation grids
 *   (`elevation_belize.bin` national grid + `elevation_belize_city.bin` coastal
 *   inset) with zero external runtime network requests.
 * Responsibilities:
 *   - Parse legacy v1/v2 and dispatch v3 binary64 terrain payloads.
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
import {parseElevationBinary64} from './elevationBinary64.ts';

const BIN_MAGIC = 0x4e415245; // 'NARE'
const V1_HEADER_BYTES=48,V2_HEADER_BYTES=64;

export interface ParsedElevationGrid {
  id: string;
  version: 1|2|3;
  width: number;
  height: number;
  bounds: GeoBounds;
  metersPerUnit: number;
  minElev: number;
  maxElev: number;
  samples: Int16Array|Float32Array|Float64Array;
  byteLength: number;
}

export function parseNarcoElevationBinary(
  id: string,
  buffer: ArrayBuffer
): ParsedElevationGrid | null {
  if(buffer.byteLength<8)return null;
  const view=new DataView(buffer),version=view.getUint32(4,true);
  // New L2 writes are binary64; existing browser assets remain explicitly legacy.
  if(version===3)return parseElevationBinary64(id,buffer);
  if(buffer.byteLength<V1_HEADER_BYTES)return null;
  // Distinguish the legacy compact format from the full-range metre format.
  if(view.getUint32(0,true)!==BIN_MAGIC||version!==1&&version!==2)return null;
  const header=version===1?V1_HEADER_BYTES:V2_HEADER_BYTES,elementBytes=version===1?2:4;
  if(buffer.byteLength<header)return null;
  const width=view.getUint32(8,true),height=view.getUint32(12,true);
  // V2 retains source coordinates as Float64 rather than quantizing longitude.
  const minLat=version===1?view.getFloat32(16,true):view.getFloat64(16,true);
  const maxLat=version===1?view.getFloat32(20,true):view.getFloat64(24,true);
  const minLon=version===1?view.getFloat32(24,true):view.getFloat64(32,true);
  const maxLon=version===1?view.getFloat32(28,true):view.getFloat64(40,true);
  const metersPerUnit=version===1?view.getFloat32(32,true):1;
  const minElev=view.getFloat32(version===1?36:48,true),maxElev=view.getFloat32(version===1?40:52,true);
  // Reject malformed bounds, scale, dimensions and truncated or extra payload.
  if(width<2||height<2||width>Math.floor((buffer.byteLength-header)/elementBytes/height)||
    ![minLat,maxLat,minLon,maxLon,metersPerUnit,minElev,maxElev].every(Number.isFinite)||
    minLat< -90||maxLat>90||minLon< -180||maxLon>180||minLat>=maxLat||minLon>=maxLon||
    metersPerUnit<=0||minElev>maxElev||buffer.byteLength!==header+width*height*elementBytes)return null;
  const samples=version===1?new Int16Array(buffer,header,width*height):new Float32Array(buffer,header,width*height);
  // Historical v1 extrema can describe pre-quantization saturation; retain
  // compatibility without silently claiming those depths were preserved.
  // V2 has exact finite payload extrema and rejects corruption/no-data.
  if(version===2){
    let min=Infinity,max=-Infinity;
    for(const h of samples){if(!Number.isFinite(h))return null;min=Math.min(min,h);max=Math.max(max,h);}
    if(min!==minElev||max!==maxElev)return null;
  }
  return {
    id,
    version,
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
  // Invalid coordinates must not index a typed array with NaN.
  if(!Number.isFinite(lat)||!Number.isFinite(lon))throw RangeError('Invalid elevation query coordinate');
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

  /** Structured-clone inputs for construction. Never transfer the live buffers. */
  constructionInputs(){return {national:this.nationalGrid,city:this.cityInsetGrid};}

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
    // Validate even before any grid has hydrated; absence is not invalid input.
    if(!Number.isFinite(lat)||!Number.isFinite(lon))
      throw RangeError('Invalid elevation query coordinate');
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

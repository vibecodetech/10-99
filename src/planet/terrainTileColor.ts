/**
 * File: src/planet/terrainTileColor.ts — conservative distant terrain palette.
 * L3 presentation only: owns the open-ocean material fallback, not terrain
 * height, wet/dry classification, bathymetry, landcover, water physics or IO.
 * Depends on ../types.ts (type); consumers terrainTile.ts,
 * tests/terrain-screen-detail.ts, oceanPatchMaterial.ts and tests/ocean-patch-material.ts.
 * RGB is linear reflectance, stage in metres. R224 exports the shared palette;
 * see r224-video-audit.md. No palette value or source change.
 * Deterministic, preserves land, inland water and ice colors; refuses to
 * visualize unqualified seabed depth as measured shallow-water geography.
 * Uniform marine color is a provisional material, not satellite imagery.
 * KB r180-terrain-audit.md; CHANGELOG v0.1.141-alpha baseline. Candidate.
 */
import type {TerrainSample} from '../types.ts';
export type TerrainColorSample=Pick<TerrainSample,'colorR'|'colorG'|'colorB'|'isInlandWaterway'|'biome'>;
export type LinearTerrainColor=readonly [number,number,number];
export const MARINE_SURFACE:LinearTerrainColor=[.018,.075,.15];

/** Open sea appearance is independent of provisional bed depth and tile LOD. */
export function terrainTileColor(sample:TerrainColorSample,stage:number|null):LinearTerrainColor {
  // The validated stage supplied by terrainWaterStage determines wet ownership.
  if(stage!==null&&!Number.isFinite(stage))throw new RangeError('Invalid terrain color stage');
  if(stage===0&&!sample.isInlandWaterway&&sample.biome!=='glacier_ice')return MARINE_SURFACE;
  const rgb:LinearTerrainColor=[sample.colorR,sample.colorG,sample.colorB];
  if(!rgb.every(v=>Number.isFinite(v)&&v>=0&&v<=1))throw new RangeError('Invalid terrain color');
  return rgb;
}

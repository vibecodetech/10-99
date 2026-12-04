/**
 * File: src/world/ellipsoidalTerrainSampler.ts — explicit WGS84 height normalization.
 * L2 research adapter; owns datum admission and signed vertical conversion only.
 * Depends on terrainVerticalContract.ts and geoidUndulationGrid.ts contract; callers use parsed RHE1/RHE2 readers
 * or regionalHeightfieldMosaic.ts / maskedRegionalHeightfieldMosaic.ts metadata.
 * Consumer tests/geoid-vertical-datum.ts and offline source probes. Public
 * TerrainVerticalSource, TerrainVerticalReader, createEllipsoidalTerrainSampler.
 * Input: WGS84 degrees and positive-up metres (DTM/DSM only), EPSG:5773/3855
 * gravity-related or EPSG:4979 ellipsoidal. Output: EPSG:4979 metres, h=H+N.
 * Reject missing units, unknown datum, wrong/missing geoid, bathymetry with
 * unreviewed depth convention, double conversion and nonfinite data. Missing
 * terrain stays null, with no geoid lookup. No ECEF mutation, resampling,
 * ground selection, network, file writes, or GPU/collision integration.
 * R59: capture sample function and metadata once before admission.
 * R68 sampleReference retains H/N/h and datum, numeric sample delegates to the same operation.
 * Deterministic synchronous sampling; caller owns immutable source and verified grid.
 * Tests tests/geoid-vertical-datum.ts, R56 PROJ reference evidence, world-reconstruction.md,
 * geodesy-physics.md, CHANGELOG.md, R56 register. Experimental research only.
 */
import {isOpenedGeoidUndulationGrid,type GeoidUndulationGrid} from './geoidUndulationGrid.ts';

import {admitTerrainVerticalSource,validTerrainCoordinate,validateTerrainHeight,referenceTerrainHeight,type TerrainVerticalReaderOf} from './terrainVerticalContract.ts';
export type {TerrainVerticalSource} from './terrainVerticalContract.ts';
export type TerrainVerticalReader=TerrainVerticalReaderOf<number|null>;
/** Create one explicitly referenced sampler without changing original source bytes. */
export function createEllipsoidalTerrainSampler(source:TerrainVerticalReader,geoid?:GeoidUndulationGrid){
 if(geoid!==undefined&&!isOpenedGeoidUndulationGrid(geoid))throw new RangeError('Terrain datum: matching reviewed geoid required');
 const {sourceSample,output}=admitTerrainVerticalSource(source,geoid);
 const sampleReference=(lat:number,lon:number)=>{
  if(!validTerrainCoordinate(lat,lon))return null;
  const H=validateTerrainHeight(sourceSample(lat,lon));if(H===null)return null;
  // Apply the same explicit datum conversion; do not query the geoid for missing terrain.
  return referenceTerrainHeight(output.sourceVerticalDatum,H,geoid?.sample(lat,lon));
 };
 const sample=(lat:number,lon:number)=>sampleReference(lat,lon)?.ellipsoidHeightM??null;
 return Object.freeze({...output,sample,sampleReference});
}

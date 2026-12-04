/**
 * File: src/world/nativeTerrainPeriodicAxis.ts — one-cell longitude closure.
 * L2 research; owns the shared proof of an integral trimmed circular native
 * lattice and standalone geographical lookup. Depends on nativeTerrainAxis.ts.
 * Consumers nativeTerrainMosaicGrid.ts, regionalHeightfield.ts, maskedTerrainLayout.ts;
 * raw node/chunk addressing remains owned by the individual readers.
 * Public oneCellLongitudePeriod, planNativeLongitudeSampling. WGS84 degrees,
 * native integer columns; virtual final column aliases the original first one.
 * No new samples, polar handling, source admission, cache, I/O or physical authority.
 * Deterministic; no extrapolation into multi-cell gaps or nonintegral periods.
 * Tests terrain-periodic-seam.ts; R75/R76 registers, world-reconstruction.md.
 * Experimental native research readers; no live gameplay acceptance.
 */
import {nativeTerrainAxis,resolveNativeLongitude} from './nativeTerrainAxis.ts';

/** Require exactly one missing closing cell on a representable circular lattice.
 * The strict index-alignment tolerance is the same as mosaic placement. */
export function oneCellLongitudePeriod(spacing:number,lastCol:number):number|null{
 const revolution=360/spacing,period=Math.round(revolution);
 return Number.isSafeInteger(period)&&period>=3&&Math.abs(revolution-period)<=1e-9&&lastCol===period-1?period:null;
}

/** Preserve raw sample bounds while making a proved closing cell queryable. */
export function planNativeLongitudeSampling(west:number,east:number,width:number){
 const stored=nativeTerrainAxis(west,east,width);
 const period=oneCellLongitudePeriod((east-west)/(width-1),width-1);
 const axis=period===null?stored:nativeTerrainAxis(west,west+360,period+1);
 const locate=(lon:number):number|null=>{
  // A geographical query may use either signed endpoint, but no invalid
  // longitude or arbitrary exterior point is normalized into a valid region.
  if(!Number.isFinite(lon)||Math.abs(lon)>180)return null;
  const direct=resolveNativeLongitude(lon,axis.contains);
  if(direct!==null)return axis(direct);
  if(period===null)return null;
  const lifted=lon+360;
  return axis.contains(lifted)?axis(lifted):null;
 };
 // Only the geographical sampling path uses the alias. Diagnostic raw access
 // and original source chunk identities must never accept a virtual index.
 const storageColumn=(column:number):number=>period!==null&&column===period?0:column;
 return Object.freeze({locate,storageColumn,lastColumn:period??width-1});
}

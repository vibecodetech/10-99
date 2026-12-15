/**
 * File: src/planet/architectureDemand.ts — L3 building detail selection.
 * Owns immutable selection strings only. No spawn choice, physics or IO.
 * Depends on ../world/worldRegistryTypes.ts, ../geodesy/localWgs84Metric.ts.
 * Consumers architectureStream.ts, scripts/bakeArchitecture.ts.
 * Public demandCell, detailMask, architectureLongitudeOffset, DetailCell. WGS84 degrees and metres.
 * Pure, deterministic, no coordinate changes. Invalid focus throws.
 * Conservative footprint boxes overselect near the seam and poles.
 * Tests tests/architecture-stream.ts. Implemented R210; R212 candidate shares
 * wrapped longitude with movement admission. r211-release-audit.md,
 * r212-architecture-seam-audit.md, CHANGELOG.md (next release pending).
 */
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
import {localWgs84Metric} from '../geodesy/localWgs84Metric.ts';

export type DetailCell={lat:number;lon:number};

// Quantize demand only. Every point in the cell gets the same overlapping
// detail margin. Player, source and projected coordinates remain untouched.
export function demandCell(lat:number,lon:number):DetailCell{
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)
  throw RangeError('Invalid architecture focus');
 return {lat:Math.round(lat*500)/500,lon:Math.round(lon*500)/500};
}

// Signed shortest longitude offset in degrees for valid WGS84 endpoints.
// The same seam convention governs footprint selection and movement overlap.
export function architectureLongitudeOffset(lon:number,reference:number):number{
 const delta=lon-reference;
 return delta>180?delta-360:delta< -180?delta+360:delta;
}

// Include large structures by bounds, not centroid. Keep at least ~180 m
// of lead distance at cell edges. A seam-spanning footprint may overselect.
export function detailMask(chunk:NarcoChunkData,cell:DetailCell):string{
 const metric=Math.abs(cell.lat)===90?{metersPerLat:110000,metersPerLon:0}:localWgs84Metric(cell.lat);
 const dy=.001+190/metric.metersPerLat;
 const dx=.001+190/Math.max(1,metric.metersPerLon);
 let mask='';
 for(const building of chunk.buildings){
  let north=-Infinity,south=Infinity,west=Infinity,east=-Infinity;
  for(const [lat,lon] of building.footprint){
   const offset=architectureLongitudeOffset(lon,cell.lon);
   north=Math.max(north,lat);south=Math.min(south,lat);
   west=Math.min(west,offset);east=Math.max(east,offset);
  }
  // The order is the original owner order, including suppressed compound parts.
  mask+=north>=cell.lat-dy&&south<=cell.lat+dy&&west<=dx&&east>=-dx?'1':'0';
 }
 return mask;
}

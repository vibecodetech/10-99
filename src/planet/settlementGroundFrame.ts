/**
 * File: src/planet/settlementGroundFrame.ts — fallback settlement ground queries.
 * Purpose: align authored ENU road/plot metres with terrain sampling and occupancy.
 * Responsibilities: sample projected local ground height; inverse ground occupancy
 * coordinate; reject far-side tangent projection aliases.
 * Non-responsibilities: survey, settlement generation, collision, DEM datum,
 * permanent construction, map labels, road/plot ownership policy.
 * Layer/state: L3 geometry query; caller owns chart, sampler and layout.
 * Depends on: localTerrainFrame.ts type contract; consumer settlementBuilder.ts.
 * Public: sampleSettlementGroundY, settlementOccupancyPoint. Units: WGS84
 * degrees, east/north/up metres; underlying height datum unchanged.
 * Contract: finite local chart offsets (<=1000 m), occupancy square +/-420 m.
 * Determinism: pure given sampler; no IO or permanent changes.
 * Failure: invalid elevation/coordinate throws; outside occupancy returns null.
 * Limits: authored fallback layouts remain provisional; projected local height
 * retains tangent curvature, not a new sea-level conversion.
 * Tests: tests/settlement-ground-scale.ts; geodesy-physics.md; CHANGELOG.md.
 * Status: candidate implementation, CI blocked at prior baseline.
 */
import type {LocalTerrainFrame} from './localTerrainFrame.ts';
export type SettlementChart=Pick<LocalTerrainFrame,'coordinate'|'point'>;

/** Sample at the source coordinate corresponding to the authored metre offset. */
export function sampleSettlementGroundY(frame:SettlementChart,eastM:number,northM:number,
 sampleElevation:(lat:number,lon:number)=>number):number{
 // The chart uses south-positive Z; settlement plans use north-positive N.
 const coord=frame.coordinate(eastM,-northM);
 const elev=sampleElevation(coord.latDeg,coord.lonDeg);
 if(!Number.isFinite(elev))throw new RangeError('Nonfinite settlement ground elevation');
 const local={x:0,y:0,z:0};
 frame.point(coord.latDeg,coord.lonDeg,elev,local);
 return local.y;
}

/** Match the visible fallback plan, not a second degrees-to-metres approximation. */
export function settlementOccupancyPoint(frame:SettlementChart,lat:number,lon:number):
 {eastM:number;northM:number}|null{
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)
  throw new RangeError('Invalid settlement occupancy coordinate');
 const local={x:0,y:0,z:0};
 frame.point(lat,lon,0,local);
 // The reference ellipsoid drops only centimetres across a 420 m square.
 // A far-side point may share tangent X/Z but cannot share local surface Y.
 if(local.y< -1||Math.abs(local.x)>420||Math.abs(local.z)>420)return null;
 return {eastM:local.x,northM:-local.z};
}

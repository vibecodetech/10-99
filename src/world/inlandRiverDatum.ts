/**
 * File: src/world/inlandRiverDatum.ts — provisional inland river stage.
 * Purpose: stop excavating elevated rivers down to sea level.
 * Responsibilities: derive a local surface offset from unmodified persisted
 * DEM at source vertices, shared by terrain and water ribbon construction.
 * Non-responsibilities: surveyed water stages, bathymetry, hydraulic flow,
 * geoid conversion, source acquisition or coordinate edits.
 * Layer/state: L2 derived policy; owns no state. Depends on narcoElevationGrid.ts,
 * geospatial/urbanTerrainPolicy.ts; consumers narcoHydrology.ts and
 * planet/chunkCorridorTopology.ts; tests/inland-terrain-continuity.ts.
 * Units: existing game height datum metres, WGS84 degrees.
 * Contract: zero offset in coastal city envelope, absent DEM or <=8 m;
 * smooth provisional transition from 8 to 16 m; no artificial elevation gain.
 * Determinism: source revision dependent, synchronous, no network.
 * Limits: coarse DSM is not measured water stage; unsampled regions remain
 * on legacy policy. Survey and hydrological conditioning are mandatory.
 * Knowledge: recording-audit-register.md; CHANGELOG v0.1.39.
 * Status: candidate, full validation pending.
 */
import {narcoElevationGrid} from './narcoElevationGrid.ts';
import {inBelizeCityTerrainRegion} from '../geospatial/urbanTerrainPolicy.ts';

export function inlandRiverOffset(lat:number,lon:number):number{
 // Preserve the established coastal reconstruction contract.
 if(inBelizeCityTerrainRegion(lat,lon))return 0;
 const raw=narcoElevationGrid.sampleElevation(lat,lon);
 if(raw===null||raw<=8)return 0;
 // Estimated surface one metre below sampled source, with a smooth
 // transition to the existing coastal stage; not a surveyed water elevation.
 const t=Math.min(1,(raw-8)/8);
 return Math.max(0,raw-1-.04)*t*t*(3-2*t);
}

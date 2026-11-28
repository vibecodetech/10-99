/**
 * File: src/geospatial/urbanTerrainPolicy.ts — shared regional terrain/water policy.
 * Purpose: keep Belize City's mapped hydrology independent of rendering detail;
 * select a local water handoff only where the current city terrain is reconstructed.
 * Non-responsibilities: DEM edits, flood simulation, surveyed boundaries, shaders.
 * Layer: L2 sampling / L3 presentation contract; stateless.
 * Depends on: none. Consumers: geospatialPipeline.ts, earthSceneScript.ts,
 * terrainQuadtree.ts, tests/urban-engine-continuity.ts.
 * Units: WGS84 degrees, metres; deterministic; no IO.
 * Contract: geographic scope is the existing urban correction envelope, not a
 * municipal boundary. Outside it, retain previous global terrain policy.
 * Limits: unresolved coastline/DEM accuracy and coarse interpolation remain.
 * Tests: tests/urban-engine-continuity.ts. Knowledge: planetary-continuity.md.
 * Status: implemented; CI and aerial visual verification pending.
 */
export function inBelizeCityTerrainRegion(lat:number,lon:number):boolean{
  return lat>=17.465&&lat<=17.540&&lon>=-88.255&&lon<=-88.165;
}
export function useMappedHydrology(highDetail:boolean,lat:number,lon:number):boolean{
  return highDetail||inBelizeCityTerrainRegion(lat,lon);
}
export function needsUrbanTileRefresh(tileRevision:number,currentRevision:number,level:number,lat:number,lon:number):boolean{
  // Refresh detailed resident urban tiles, not the entire planetary cache.
  return tileRevision!==currentRevision&&level>=7&&inBelizeCityTerrainRegion(lat,lon);
}

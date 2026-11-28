/**
 * File: src/geospatial/urbanTerrainPolicy.ts — shared regional terrain/water policy.
 * Purpose: keep Belize City's mapped hydrology independent of rendering detail;
 * select a local water handoff only where the current city terrain is reconstructed.
 * Non-responsibilities: DEM edits, flood simulation, surveyed boundaries, shaders.
 * Layer: L2 sampling / L3 presentation contract; stateless.
 * Depends on: none. Consumers: geospatialPipeline.ts, earthSceneScript.ts,
 * terrainQuadtree.ts, terrainTile.ts, tests/urban-engine-continuity.ts.
 * Units: WGS84 degrees, metres; deterministic; no IO.
 * Contract: geographic scope is the existing urban correction envelope, not a
 * municipal boundary. Outside it, retain previous global terrain policy.
 * Contract: refresh eligibility follows actual vertex membership at every LOD.
 * Limits: unresolved coastline/DEM accuracy and coarse interpolation remain;
 * nonurban source freshness is outside this regional policy.
 * Tests: tests/urban-engine-continuity.ts.
 * Knowledge: .aistudio/knowledge/project_engineering_reference/artifacts/planetary-continuity.md;
 * CHANGELOG.md (0.1.7-alpha).
 * Status: implemented; CI and aerial visual verification pending.
 */
export function inBelizeCityTerrainRegion(lat:number,lon:number):boolean{
  return lat>=17.465&&lat<=17.540&&lon>=-88.255&&lon<=-88.165;
}
export function useMappedHydrology(highDetail:boolean,lat:number,lon:number):boolean{
  return highDetail||inBelizeCityTerrainRegion(lat,lon);
}
/** Refresh only geometry whose sampled vertices depend on the urban policy. */
export function needsUrbanTileRefresh(tileRevision:number,currentRevision:number,samplesUrbanTerrain:boolean):boolean{
  // The immutable vertex membership avoids centre-only and LOD-only exclusions.
  return tileRevision!==currentRevision&&samplesUrbanTerrain;
}

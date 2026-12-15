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
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/planetary-continuity.md;
 * CHANGELOG.md (0.1.7-alpha).
 * R228: resolveMappedWaterHandoff uses the published resident patch anchor
 * before camera location; R229 consumer src/planet/sceneWaterHandoff.ts mediates
 * both sceneWorldPresentation.ts and sceneTerrainWarmup.ts.
 * Tests: scene-world-presentation.ts, scene-simulation-routing.ts, mapped-water-handoff.ts.
 * KB artifacts/r228-handoff-audit.md. Status: R228 staged, GPU verification pending.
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

/** Geographic identity of the already published terrain patch (not the camera). */
export interface WaterHandoffAnchor {readonly latDeg:number;readonly lonDeg:number}
/** Structural view of the current cutout; retired cutouts need no anchor. */
export interface WaterHandoffCutout {readonly radius:number;readonly anchor?:WaterHandoffAnchor}

/** Select one render ownership mode for warmup and steady-state frames. */
export function resolveMappedWaterHandoff(cutout:WaterHandoffCutout,camera:WaterHandoffAnchor):boolean{
  // Do not confuse a malformed cutout with retirement: the two renderers
  // must not silently choose different owners for the same physical patch.
  if(!Number.isFinite(cutout.radius)||cutout.radius<0)throw new RangeError('Invalid water handoff cutout radius');
  // Active resident patches own the mode until replaced or retired. Without
  // one, retain the existing camera-based regional fallback (including title).
  const owner=cutout.radius>1?cutout.anchor:camera;
  if(!owner||!Number.isFinite(owner.latDeg)||!Number.isFinite(owner.lonDeg)||
     Math.abs(owner.latDeg)>90||Math.abs(owner.lonDeg)>180)throw new RangeError('Invalid water handoff anchor');
  // Deliberately retain the existing mapped hydrology coverage contract. This
  // selects ownership globally; it does not claim unmapped regions are ready.
  return inBelizeCityTerrainRegion(owner.latDeg,owner.lonDeg);
}

/**
 * File: src/geospatial/persistentTerrainRefresh.ts — national DEM tile dependency.
 * Purpose: refresh sampled national terrain when its DEM loads or changes.
 * Responsibilities: packaged coverage test and revision predicate.
 * Non-responsibilities: tile scheduling, acquisition, elevation values, hydrology.
 * Layer: L3 dependency policy; pure, immutable, no IO.
 * Depends on: packaged public/narco-world/regions/belize/elevation_belize.bin
 * header bounds (outward rounded). Consumers: planet/terrainTile.ts,
 * planet/terrainQuadtree.ts. Tests: tests/inland-terrain-continuity.ts.
 * Units: degrees and integer source revisions. Status: candidate.
 * Knowledge: planetary-continuity.md; CHANGELOG v0.1.39.
 * Limit: future packages need registered coverage; sampled vertices only.
 */
export function inPersistentNationalTerrain(lat:number,lon:number):boolean{
 return lat>=15.6999&&lat<=18.6001&&lon>=-89.3501&&lon<=-87.3499;
}
export function needsNationalTerrainRefresh(tileRevision:number,revision:number,sampled:boolean):boolean{
 return sampled&&tileRevision!==revision;
}

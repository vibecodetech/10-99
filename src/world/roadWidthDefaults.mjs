/**
 * File: src/world/roadWidthDefaults.mjs — provisional Belize carriageway widths.
 * L2/L3 shared policy; pure SI output, no source edits, roads, shoulders,
 * sidewalks, parcel geometry, or survey. Consumers scripts/narco/roadRecordSemantics.mjs,
 * scripts/narco/roadSemantics.mjs, src/planet/roadDimensionPolicy.ts; roadWidthDefaults.d.mts supplies types.
 * Evidence: CDB George Price Highway Belize City–Hattieville procurement
 * (7.2 m carriageway, separate 2 m shoulders); NACTO lane width guide;
 * owner 2026-11-29 proposed 20–25 ft highways, 15–20 ft streets, 8–12 ft alleys.
 * Only defaults; explicit widths, verified overlays and existing unclassified
 * legacy estimates retain precedence. No claim of actual local measurement.
 * Public fallbackRoadWidthM, fallbackLaneWidthM. Metres, international foot .3048 m.
 * Deterministic; invalid lane count handled by importer. No IO.
 * Tests tests/road-width-defaults.ts, tests/road-semantics.mjs.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.50-alpha. Candidate.
 */
const FT=.3048;
const major=new Set(['motorway','trunk','primary','motorway_link','trunk_link','primary_link']);
const pedestrian=new Set(['footway','pedestrian','steps','cycleway','path']);
const narrowService=new Set(['alley','driveway','parking_aisle']);
/** Per-lane estimates when the lane count is explicitly tagged. */
export function fallbackLaneWidthM(highway){
 return major.has(highway)?3.6:10*FT;
}
/** Carriageway only; lane count, shoulder, verge and reserve are separate.
 * A motorway without lanes defaults to two lanes per mapped way, not a
 * speculative four-lane single ribbon. Existing explicit lane tags take precedence. */
export function fallbackRoadWidthM(highway,service='',oneway=''){
 if(highway==='runway')return 30;
 if(highway==='taxiway')return 15;
 if(pedestrian.has(highway))return 2.2;
 if(highway==='track')return 3.5;
 if(highway==='service'&&narrowService.has(service))return 10*FT;
 const single=['yes','1','true','-1'].includes(String(oneway).toLowerCase());
 if(major.has(highway))return single?3.6:7.2;
 if(highway==='secondary'||highway==='secondary_link'||highway==='tertiary'||highway==='tertiary_link')return single?11*FT:22*FT;
 if(highway==='living_street')return single?10*FT:14*FT;
 if(highway==='service')return single?10*FT:12*FT;
 return single?10*FT:18*FT;
}

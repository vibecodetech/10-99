/**
 * File: scripts/narco/terrainReferenceRowContract.mts — derived reference admission.
 * L2 offline; validates CSV-safe identities, WGS84 degrees, ellipsoid metres,
 * finite nonnegative uncertainty or null, and bounded unique subset labels.
 * Depends on node:assert/strict; consumed by replayTerrainReferenceObservations.mts.
 * Mirrors terrainReferenceRowContract.py, not a runtime API. No data conversion,
 * source ranking, independence inference, ground classification or I/O.
 * Reject invalid shape, numeric ranges, duplicates and reserved aggregate `all`.
 * Tests: tests/terrain-reference-row-contract.ts, terrain-reference-observations.py.
 * R85 register and world-reconstruction.md. Experimental offline only.
 */
import assert from 'node:assert/strict';

export type ReferenceRow=[string,string,number,number,number,number,number,number|null,string[]];
export type ObservationSet={schema:1;status:'conditional-reference';verticalDatum:'EPSG:4979';unit:'m';rows:ReferenceRow[]};
const MAX_ROWS=1_000_000, MAX_REGIONS=512, HEIGHT_LIMIT=100_000;

/** Validate the entire evidence set before opening geographical sources. */
export function validateReferenceRows(value:unknown): asserts value is ObservationSet {
 assert.ok(value!==null&&typeof value==='object'&&!Array.isArray(value),'invalid reference descriptor');
 const obs=value as ObservationSet;
 assert.ok(obs.schema===1&&obs.status==='conditional-reference'&&obs.verticalDatum==='EPSG:4979'&&obs.unit==='m','invalid reference descriptor');
 assert.ok(Array.isArray(obs.rows)&&obs.rows.length>0&&obs.rows.length<=MAX_ROWS,'invalid reference row extent');
 const identities=new Set<string>(),regions=new Set<string>();
 for(const row of obs.rows){
  // Identity must survive CSV serialization without coercion or delimiter ambiguity.
  assert.ok(Array.isArray(row)&&row.length===9,'invalid reference row width');
  const [id,beam,a,b,lat,lon,h,u,tags]=row;
  assert.ok(typeof id==='string'&&id.length>0&&!/[^A-Za-z0-9_. -]/.test(id)&&typeof beam==='string'&&beam.length>0&&!/[^A-Za-z0-9_-]/.test(beam),'invalid reference identity');
  assert.ok(Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&a>=0&&b>=a,'invalid segment identity');
  // Explicit geographic limits prevent periodic aliasing of invalid observations.
  assert.ok(Number.isFinite(lat)&&Math.abs(lat)<=90&&Number.isFinite(lon)&&Math.abs(lon)<=180&&Number.isFinite(h)&&Math.abs(h)<=HEIGHT_LIMIT&&(u===null||(Number.isFinite(u)&&u>=0&&u<=HEIGHT_LIMIT)),'invalid reference quantity');
  assert.ok(Array.isArray(tags)&&tags.length<=MAX_REGIONS&&tags.every(t=>typeof t==='string'&&t!=='all'&&t.length>0&&!/[^A-Za-z0-9_-]/.test(t))&&new Set(tags).size===tags.length,'invalid or reserved reference region');
  for(const tag of tags)regions.add(tag);
  assert.ok(regions.size<=MAX_REGIONS,'reference region budget exceeded');
  const key=JSON.stringify([id,beam,a,b]);assert.ok(!identities.has(key),'duplicate reference identity');identities.add(key);
 }
}

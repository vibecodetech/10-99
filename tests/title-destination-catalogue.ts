/**
 * File: tests/title-destination-catalogue.ts — real native catalogue + title filtering regression.
 * Depends on archived public/narco-world/regions/belize/search_index.json, locationPresets.ts,
 * titleDestinationCatalogue.ts; consumer scripts/validateGeometry.mjs. CPU only; no IO beyond
 * local fixture read, no renderer or spawn acceptance. WGS84 degrees, exact source values.
 * Verifies country membership, categories, preserved distinct identities, invalid input and
 * absence of orbital/linear records. Explicit assertion failures. Knowledge gameplay.md; R100.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildTitleDestinationCatalogue, destinationCountries,filterTitleDestinations,parseSpawnCoordinate,DESTINATION_CATEGORIES} from '../src/geospatial/titleDestinationCatalogue.ts';
import {GLOBAL_LOCATIONS} from '../src/geospatial/locationPresets.ts';
import type {NarcoSearchEntry} from '../src/world/worldRegistryTypes.ts';

const native=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/search_index.json','utf8')) as NarcoSearchEntry[];
const catalogue=buildTitleDestinationCatalogue(native,'Belize');
const countries=destinationCountries(catalogue);
assert.ok(countries.includes('Belize')&&countries.includes('Mexico')&&countries.includes('Guatemala'));
assert.ok(!countries.includes('Space'));
assert.ok(countries.includes('Nepal')&&!countries.some(country=>country.includes(' / ')));
for(const place of catalogue.filter(x=>x.country.includes(' / ')))for(const country of place.country.split(' / '))assert.ok(filterTitleDestinations(catalogue,country,'','All').includes(place));
assert.equal(new Set(catalogue.map(x=>x.id)).size,catalogue.length);
// Every supported atlas record preserves exact source coordinates, excluding orbit.
for(const source of GLOBAL_LOCATIONS.filter(x=>x.kind!=='orbit')){
 const actual=catalogue.find(x=>x.id===`atlas:${source.id}`);assert.ok(actual,source.id);
 assert.deepEqual([actual.latDeg,actual.lonDeg,actual.country],[source.latDeg,source.lonDeg,source.country]);
}
// Compare admitted native records to the original source by identity, including duplicate names.
const nativeById=new Map(native.map(x=>[x.id,x]));
const mapped=catalogue.filter(x=>x.source==='Mapped index');
for(const entry of mapped){
 const original=nativeById.get(entry.id.slice('mapped:Belize:'.length));
 if(!original){assert.equal(entry.id,'mapped:Belize:w_780381204');continue;}
 assert.deepEqual([entry.latDeg,entry.lonDeg,entry.name],[original.lat,original.lon,original.name]);
 assert.equal(entry.country,'Belize');
}
const eligible=native.filter(x=>x.category==='settlement'||x.category==='landmark'||x.category==='transport'||(x.category==='road'&&x.kind==='bridge')||(x.category==='landform'&&['peak','cave_entrance','volcano','waterfall','viewpoint'].includes(x.kind)));
for(const source of eligible)assert.ok(mapped.some(x=>x.id===`mapped:Belize:${source.id}`),source.id);
assert.equal(mapped.filter(x=>x.kind==='coastline').length,0);
assert.ok(filterTitleDestinations(catalogue,'Belize','BelCan Bridge','POIs').some(x=>x.id==='mapped:Belize:w_780381204'));
assert.ok(filterTitleDestinations(catalogue,'Belize','Manuel Esquivel Overpass','POIs').some(x=>x.id==='mapped:Belize:w_295708238'));
assert.ok(filterTitleDestinations(catalogue,'Belize',"Ben's Bluff",'Vistas').some(x=>x.kind==='viewpoint'));
assert.ok(filterTitleDestinations(catalogue,'Belize','Area de Picnic','POIs').length);
for(const category of DESTINATION_CATEGORIES)assert.ok(filterTitleDestinations(catalogue,'Belize','',category).length,category);
assert.equal(filterTitleDestinations(catalogue,'Mexico','BelCan Bridge','All').length,0);
assert.ok(filterTitleDestinations(catalogue,'Mexico','','All').every(x=>x.country==='Mexico'));
assert.equal(filterTitleDestinations(catalogue,'Belize','does-not-exist-01837','All').length,0);
assert.deepEqual(parseSpawnCoordinate('17.504275','-88.196351'),{latDeg:17.504275,lonDeg:-88.196351});
assert.deepEqual(parseSpawnCoordinate('0','0'),{latDeg:0,lonDeg:0});
for(const [lat,lon] of [['','-88'],['abc','-88'],['17oops','-88'],['90','-88'],['17','181'],['17','Infinity'],['0x10','0']])assert.equal(parseSpawnCoordinate(lat,lon),null);
console.log(`Title destinations PASS: ${countries.length} countries/territories; ${catalogue.length} records, ${mapped.length} mapped; ${filterTitleDestinations(catalogue,'Belize','','All').length} Belize records`);
console.log('Country inventory:',countries.join(', '));

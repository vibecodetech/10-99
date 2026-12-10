/**
 * File: tests/covered-culvert-surface.ts — underground versus exposed query regression.
 * Node engineering test; depends on native drain fixture, reconstructionCorrections,
 * subsurfaceWaterwayPolicy, narcoHydrology. WGS84 degrees/metres. No IO except fixture.
 * Consumer validateGeometry.mjs; deterministic. Tests exact legacy match, newer
 * evidence precedence, and surface-only ranking with competing open channels.
 * Knowledge consolidated-repair-working.md; uncommitted; no hydraulic simulation.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reconstructWaterway} from '../src/world/reconstructionCorrections.ts';
import {isSubsurfaceWaterway} from '../src/world/subsurfaceWaterwayPolicy.ts';
import {NarcoHydrologyIndex} from '../src/world/narcoHydrology.ts';
import type {NarcoWaterway,NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const f=JSON.parse(readFileSync(new URL('./data/coney-native-drain.json',import.meta.url),'utf8')) as {native:NarcoWaterway;archived:NarcoWaterway};
const corrected=reconstructWaterway(f.archived);
assert.ok(isSubsurfaceWaterway(corrected));assert.equal(f.archived.enclosure,undefined);
assert.equal(corrected.coords,f.archived.coords);assert.equal(corrected.width,f.archived.width);
const changed={...f.archived,coords:f.archived.coords.slice(1)};assert.equal(reconstructWaterway(changed),changed);
const open={...f.archived,enclosure:{kind:'open',source:'osm_covered',value:'no'} as const};assert.equal(reconstructWaterway(open),open);
assert.ok(!isSubsurfaceWaterway({...open,enclosure:{kind:'covered',source:'osm_covered',value:'yes'}}));
// Competing exposed canal remains available even when an underground way wins generic ranking.
const a=10,b=-80;
const buried:NarcoWaterway={...f.native,id:'test-buried',coords:[[a,b-.001],[a,b+.001]],width:4,widthEvidence:{source:'osm_width',value:'4'}};
const exposed:NarcoWaterway={...buried,id:'test-open',coords:[[a+.00005,b-.001],[a+.00005,b+.001]],enclosure:{kind:'open',source:'osm_covered',value:'no'}};
const index=new NarcoHydrologyIndex();index.ingestChunk({waterways:[buried,exposed]} as NarcoChunkData);
assert.ok(index.queryWaterway(a,b)?.subsurface);
const surface=index.querySurfaceWaterway(a,b);assert.ok(surface&&!surface.subsurface&&surface.distM>4&&surface.distM<7);
console.log('Covered culvert exact source restoration, explicit-evidence precedence and competing exposed-channel ranking PASS');

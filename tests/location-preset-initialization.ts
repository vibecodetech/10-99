/**
 * File: tests/location-preset-initialization.ts — atlas-first ESM initialization regression.
 * Tests foundational constants and the unchanged ordered teleport catalogue; no browser,
 * network or mutable world state. Depends on src/geospatial/americasAtlas.ts,
 * locationPresets.ts, src/constants.ts; registered in scripts/validateGeometry.mjs.
 * WGS84 degrees, SI metres; deterministic, errors propagate. CHANGELOG R94,
 * knowledge geodesy-physics.md. Atlas import intentionally first: previously TDZ failure.
 */
import assert from 'node:assert/strict';
import {ALL_LOCATION_PRESETS,resolveLocationContext} from '../src/geospatial/americasAtlas.ts';
import {GLOBAL_LOCATIONS} from '../src/geospatial/locationPresets.ts';
import {WGS84_A} from '../src/constants.ts';
assert.equal(WGS84_A,6378137);
assert.equal(GLOBAL_LOCATIONS.length,ALL_LOCATION_PRESETS.length+4);
assert.deepEqual(GLOBAL_LOCATIONS.slice(4),ALL_LOCATION_PRESETS);
assert.deepEqual(GLOBAL_LOCATIONS.slice(0,4).map(p=>p.id),['belize-swing-bridge','baron-bliss-lighthouse','belcan-flag-roundabout','belize-city-downtown']);
assert.ok(resolveLocationContext(17.4956,-88.1864,null,[],[],2).settlement);
console.log(`Atlas-first initialization PASS; ${GLOBAL_LOCATIONS.length} ordered teleport presets`);

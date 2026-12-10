/** File: tests/road-ownership.ts. Actual persisted road-owner context, deterministic handoff
 * and uniqueness regression; not mesh or player acceptance. Depends on chunkRoadOwnership.ts
 * and Belize packs; consumer validateGeometry.mjs. WGS84 degrees, deterministic read-only.
 * Failures assert; knowledge recording-audit-register.md; status CI pending.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {assignRoadOwners} from '../src/planet/chunkRoadOwnership.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

const base = 'public/narco-world/regions/belize/chunk_packs/';
const packs = ['pack_r8_c5.json', 'pack_r9_c5.json'];
const chunks: Record<string, NarcoChunkData> = Object.assign({},
  ...packs.map(name => JSON.parse(fs.readFileSync(base + name, 'utf8'))));
const ids = ['bz_r89_c57', 'bz_r89_c58', 'bz_r90_c57'];
const active = ids.map(id => chunks[id]);
const target = 'w_30751890';
assert.equal(active.filter(chunk => chunk.roads.some(road => road.id === target)).length, 3);
let owners = assignRoadOwners(active);
assert.equal(active.filter(chunk => owners.get(target) === chunk.id).length, 1);
const original = owners.get(target);
// The canal crossing and its approach must be built using the same local topology.
assert.equal(original,'bz_r89_c58');
assert.equal(owners.get('w_1092725323'),original);
assert.equal(owners.get('w_1092725322'),original);
const reduced = active.filter(chunk => chunk.id !== original);
owners = assignRoadOwners(reduced);
assert.ok(reduced.some(chunk => owners.get(target) === chunk.id));
assert.equal(assignRoadOwners([...active].reverse()).get(target), original);
const allIds = new Set(active.flatMap(chunk => chunk.roads.map(road => road.id)));
assert.equal(assignRoadOwners(active).size, allIds.size);
console.log('North Front Street has one deterministic owner; ownership transfers on unload.');

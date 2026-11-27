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
const reduced = active.filter(chunk => chunk.id !== original);
owners = assignRoadOwners(reduced);
assert.ok(reduced.some(chunk => owners.get(target) === chunk.id));
assert.equal(assignRoadOwners([...active].reverse()).get(target), original);
const allIds = new Set(active.flatMap(chunk => chunk.roads.map(road => road.id)));
assert.equal(assignRoadOwners(active).size, allIds.size);
console.log('North Front Street has one deterministic owner; ownership transfers on unload.');

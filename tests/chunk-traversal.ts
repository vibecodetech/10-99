import assert from 'node:assert/strict';
import {WorldCollisionSystem, type ChunkCollisionBundle} from '../src/planet/worldCollisionSystem.ts';

const system = new WorldCollisionSystem();
const road = {
  lat1: 17.5, lon1: -88.19, lat2: 17.5, lon2: -88.15, halfWidthM: 4,
  startElevM: 2, endElevM: 2, kind: 'road' as const, roadName: 'Boundary Road', roadWidthM: 8,
};
const wall = {
  lat1: 17.4999, lon1: -88.169, lat2: 17.5001, lon2: -88.169,
  baseElevM: 0, topElevM: 3, thicknessM: 0.1, kind: 'bridge_railing' as const,
};
const building = {
  id: 'test-building', name: 'Test building',
  ring: [[17.49998, -88.16898], [17.50002, -88.16898], [17.50002, -88.16894], [17.49998, -88.16894], [17.49998, -88.16898]] as [number, number][],
  minLat: 17.49998, maxLat: 17.50002, minLon: -88.16898, maxLon: -88.16894,
  baseElevM: 0, roofElevM: 8,
};
const bundle: ChunkCollisionBundle = {
  chunkId: 'west', minLat: 17.49, maxLat: 17.51, minLon: -88.20, maxLon: -88.18,
  strips: [road], disks: [], barriers: [wall], buildings: [building], culvertCount: 0,
};
system.registerChunk(bundle);
for (const lon of [-88.185, -88.1799, -88.175, -88.170, -88.165, -88.155]) {
  const hit = system.querySurface(17.5, lon, 2, 0);
  assert.equal(hit.roadName, 'Boundary Road', `Missing support at ${lon}`);
  assert.equal(system.queryInfrastructureSupportElev(17.5, lon), 2);
}
const contact = system.resolveHorizontalMovement(17.5, -88.16901, 17.5, -88.169001, 2);
assert.equal(contact.blocked, true, 'Railing outside owner bounds should block');
assert.equal(contact.hitKind, 'bridge_railing');
assert.equal(system.isPointInsideBuilding(17.5, -88.16896, 2, 0), true);
// A lower query must not select an inaccessible ordinary road from above.
assert.equal(system.querySurface(17.5, -88.17, -1, -2).hasCollider, false);
assert.equal(system.querySpawnSurface(17.5, -88.17, -2).elevM, 2);
system.setChunkActive('west', false);
assert.equal(system.querySurface(17.5, -88.17, 2, 0).hasCollider, false);
assert.equal(system.isPointInsideBuilding(17.5, -88.16896, 2, 0), false);
console.log('Continuous cross-boundary road support, railing, building and unload checks passed');

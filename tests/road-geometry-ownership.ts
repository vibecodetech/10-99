import assert from 'node:assert/strict';
import fs from 'node:fs';
import {assignRoadOwners} from '../src/planet/chunkRoadOwnership.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {narcoElevationGrid, parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

const base = 'public/narco-world/regions/belize/';
for (const [id, key] of [['belize', 'national'], ['belize_city', 'city']] as const) {
  const bytes = fs.readFileSync(base + 'elevation_' + id + '.bin');
  const grid = parseNarcoElevationBinary(id, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  if (!grid) throw new Error('Missing elevation grid');
  if (key === 'national') narcoElevationGrid.setNationalGrid(grid);
  else narcoElevationGrid.setCityInsetGrid(grid);
}
narcoHydrology.ingestOverview(JSON.parse(fs.readFileSync(base + 'overview_vectors.json', 'utf8')));
const files = ['pack_r8_c5.json', 'pack_r9_c5.json'];
const all: Record<string, NarcoChunkData> = Object.assign({}, ...files.map(
  file => JSON.parse(fs.readFileSync(base + 'chunk_packs/' + file, 'utf8'))));
const chunkIds = ['bz_r89_c57', 'bz_r89_c58', 'bz_r90_c57'];
const chunks = chunkIds.map(id => all[id]);
for (const chunk of chunks) narcoHydrology.ingestChunk(chunk);
const pipe = new GeospatialPipeline();
function run(active: NarcoChunkData[]) {
  const owners = assignRoadOwners(active);
  let nonownerStrips = 0, ownerStrips = 0;
  for (const chunk of active) {
    const lat = (chunk.bounds.minLat + chunk.bounds.maxLat) / 2;
    const lon = (chunk.bounds.minLon + chunk.bounds.maxLon) / 2;
    const mlon = 111320 * Math.cos(lat * Math.PI / 180);
    const corridor = resolveChunkCorridorTopology(chunk, lat, lon, 111132, mlon, pipe);
    const result = buildChunkRoadsGeometry(chunk, lat, lon, 111132, mlon, pipe, corridor,
      id => owners.get(id) === chunk.id);
    const count = result.strips.filter(s => s.roadName === 'North Front Street').length;
    if (owners.get('w_30751890') === chunk.id) ownerStrips += count;
    else nonownerStrips += count;
  }
  assert.ok(ownerStrips > 0, 'owner must emit road support');
  // Other differently identified North Front Street ways remain legitimate.
  return {owner: owners.get('w_30751890'), ownerStrips, nonownerStrips};
}
const first = run(chunks);
const reduced = run(chunks.filter(chunk => chunk.id !== first.owner));
assert.notEqual(first.owner, reduced.owner);
console.log('Full road builders completed before and after owner unload', first, reduced);

const fixtureRoad = chunks[0].roads.find(road => road.id === 'w_30751890');
assert.ok(fixtureRoad);
const fixture = chunks.map(chunk => ({...chunk, roads: [fixtureRoad], buildings: [], waterways: [], naturalAreas: [], pois: []}));
for (const active of [fixture, fixture.slice(1)]) {
  const owners = assignRoadOwners(active);
  let emitted = 0;
  for (const chunk of active) {
    const lat = (chunk.bounds.minLat + chunk.bounds.maxLat) / 2;
    const lon = (chunk.bounds.minLon + chunk.bounds.maxLon) / 2;
    const mlon = 111320 * Math.cos(lat * Math.PI / 180);
    const corridor = resolveChunkCorridorTopology(chunk, lat, lon, 111132, mlon, pipe);
    const geometry = buildChunkRoadsGeometry(chunk, lat, lon, 111132, mlon, pipe, corridor,
      id => owners.get(id) === chunk.id);
    // Ownership is material-independent: all physical carriageway batches count.
    if (geometry.asphalt||geometry.concreteRoad||geometry.unpaved) {
      emitted++;
      assert.equal(chunk.id, owners.get(fixtureRoad.id));
    }
  }
  assert.equal(emitted, 1, 'Exactly one chunk must emit the shared road');
}
console.log('Shared-road geometry emitted once before and after owner handoff');

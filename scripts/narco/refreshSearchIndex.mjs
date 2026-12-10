// Regenerates Atlas entries from the packaged world without fetching source data.
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';

const root = new URL('../../public/narco-world/', import.meta.url);
const region = new URL('regions/belize/', root);
const indexFile = new URL('search_index.json', region);
const manifestFile = new URL('manifest.json', root);
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const hash = data => createHash('sha256').update(data).digest('hex');
const entries = new Map(read(indexFile).map(entry => [entry.id, entry]));
const packs = new URL('chunk_packs/', region);

for (const file of readdirSync(packs).sort()) {
  if (!file.endsWith('.json')) continue;
  for (const chunk of Object.values(read(new URL(file, packs)))) {
    function add({id, name, kind}, point, category) {
      if (name && point) {
        entries.set(id, {id, name, kind, category, lat: point[0], lon: point[1], region: 'Belize'});
      }
    }
    for (const b of chunk.buildings) add(b, b.center, 'landmark');
    for (const w of chunk.waterways) add(w, w.coords[Math.floor(w.coords.length / 2)], 'landform');
  }
}
const data = JSON.stringify([...entries.values()]);
const manifest = read(manifestFile);
const belize = manifest.regions.find(item => item.geographicalCoverage.iso3 === 'BLZ');
const artifact = belize.artifacts.searchIndex;
const digest = hash(data);
if (artifact.sha256 !== digest) {
  belize.dataSizeBytes += Buffer.byteLength(data) - artifact.bytes;
  Object.assign(artifact, {sha256: digest, bytes: Buffer.byteLength(data)});
  belize.counts.searchEntries = entries.size;
  manifest.buildId = manifest.buildId.replace(/-atlas-[a-f0-9]+$/, '') + '-atlas-' + digest.slice(0, 12);
  writeFileSync(indexFile, data);
  writeFileSync(manifestFile, JSON.stringify(manifest));
}
console.log(entries.size, 'indexed features');

import {searchInternalIndex} from '../src/world/narcoSearchIndex.ts';
import type {NarcoSearchEntry} from '../src/world/worldRegistryTypes.ts';

const entries: NarcoSearchEntry[] = [
  {id: 'r1', name: 'Haulover Creek', kind: 'river', category: 'landform', lat: 17.5, lon: -88.19, region: 'Belize'},
  {id: 'r2', name: 'Haulover Creek', kind: 'river', category: 'landform', lat: 17.501, lon: -88.19, region: 'Belize'},
  {id: 's1', name: 'Haulover Creek', kind: 'stream', category: 'landform', lat: 17.5, lon: -88.19, region: 'Belize'},
  {id: 'r3', name: 'Haulover Creek', kind: 'river', category: 'landform', lat: 18.1, lon: -88.19, region: 'Belize'},
];
const hits = searchInternalIndex(entries, 'Haulover Creek', 10);
if (hits.map(hit => hit.id).join(',') !== 'r1,s1,r3') {
  throw new Error(`Unexpected Atlas results: ${JSON.stringify(hits)}`);
}
console.log('Search groups nearby same-type segments while preserving distinct locations and types.');

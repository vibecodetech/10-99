import {searchInternalIndex} from '../src/world/narcoSearchIndex.ts';
import type {NarcoSearchEntry} from '../src/world/worldRegistryTypes.ts';

const entries: NarcoSearchEntry[] = [
  {id: 'r1', name: 'Haulover Creek', kind: 'river', category: 'landform', lat: 17.5, lon: -88.19, region: 'Belize'},
  {id: 'r2', name: 'Haulover Creek', kind: 'river', category: 'landform', lat: 17.501, lon: -88.19, region: 'Belize'},
  {id: 's1', name: 'Haulover Creek', kind: 'stream', category: 'landform', lat: 17.5, lon: -88.19, region: 'Belize'},
  {id: 'r3', name: 'Haulover Creek', kind: 'river', category: 'landform', lat: 18.1, lon: -88.19, region: 'Belize'},
];
const hits = searchInternalIndex(entries, 'Haulover Creek', 10);
if (hits.map(hit => hit.id).join(',') !== 'r1,r2,s1,r3') {
  throw new Error(`Unexpected Atlas results: ${JSON.stringify(hits)}`);
}
console.log('Search preserves distinct source identities.');

const renamed: NarcoSearchEntry={id:'w_295708238',name:'Manuel Esquivel Overpass',kind:'bridge',category:'road',lat:17.504,lon:-88.196,region:'Belize'};
if(searchInternalIndex([renamed],'Pallotti Overpass',10)[0]?.id!==renamed.id)throw Error('Historical bridge alias missing');

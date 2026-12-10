/**
 * Purpose: verify all shipped world bytes against the manifest before deployment.
 * Responsibility: read-only artifact validation; no acquisition or regeneration.
 * Depends on civilSourceValidation.mjs, siteSourceValidation.mjs and
 * reviewedGroundAdmission.mjs plus Node fs/path/crypto. Optional
 * --world-root points at an independently staged narco-world directory.
 * Verify declared civil source identity, counts, shared building entrance
 * identity and duplicate consistency (buildingEntranceEvidence.mjs)
 * alongside existing byte hashes. Legacy unknown coverage remains readable.
 * Tests civil-source-evidence.mjs; world-reconstruction.md; staged.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {validateCivilChunkEvidence,validateCivilRegionEvidence} from './narco/civilSourceValidation.mjs';
import {validateSiteChunkEvidence,validateSiteRegionEvidence} from './narco/siteSourceValidation.mjs';
import {validateBuildingEntranceBindings} from './narco/buildingEntranceEvidence.mjs';
import {validateGroundChunk} from './narco/reviewedGroundAdmission.mjs';
const staged=process.argv.slice(2).find(arg=>arg.startsWith('--world-root='));
if(staged&&!staged.slice('--world-root='.length))throw Error('Empty staged world root');
const worldRoot=staged?path.resolve(staged.slice('--world-root='.length)):path.resolve('public/narco-world');
const manifest=JSON.parse(fs.readFileSync(path.join(worldRoot,'manifest.json'),'utf8'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
let assets=0,chunks=0;
const failures=[];
function check(bytes,expected,label){
  if(hash(bytes)!==expected) failures.push(label+' checksum mismatch');
}
for(const region of manifest.regions){
  const prefix='/narco-world/';
  if(!region.artifacts.basePath.startsWith(prefix))throw Error('Invalid artifact base prefix');
  const base=path.resolve(worldRoot,region.artifacts.basePath.slice(prefix.length));
  if(!base.startsWith(worldRoot+path.sep)) throw Error('Invalid artifact base path');
  const civilSeen=new Map(),siteSeen=new Map(),mappedEntranceBuildings=[];
  for(const [key,a] of Object.entries(region.artifacts)){
    if(!a||typeof a!=='object'||!a.file) continue;
    const file=path.resolve(base,a.file);
    if(!file.startsWith(base+path.sep)) throw Error('Invalid artifact path');
    check(fs.readFileSync(file),a.sha256,region.datasetId+':'+key);assets++;
  }
  const packs=new Map();
  for(const [id,entry] of Object.entries(region.chunks)){
    try{
      let payload;
      if(entry.pack){
        if(!packs.has(entry.pack)) packs.set(entry.pack,JSON.parse(fs.readFileSync(path.join(base,'chunk_packs',entry.pack+'.json'),'utf8')));
        payload=packs.get(entry.pack)[id];
      }else payload=JSON.parse(fs.readFileSync(path.join(base,'chunks',id+'.json'),'utf8'));
      if(!payload||payload.id!==id) throw Error('missing or wrong chunk identity');
      check(JSON.stringify(payload),entry.sha256,id);chunks++;
      validateCivilChunkEvidence(payload,entry,civilSeen);
      validateSiteChunkEvidence(payload,entry,siteSeen);
      // Region-wide check after every native site node is available.
      for(const b of payload.buildings??[])if(Object.hasOwn(b,'mappedEntrances'))mappedEntranceBuildings.push(b);
      validateGroundChunk(payload,entry,region);
    }catch(e){failures.push(id+': '+e.message);}
  }
  try{validateCivilRegionEvidence(region,civilSeen);validateSiteRegionEvidence(region,siteSeen);validateBuildingEntranceBindings(mappedEntranceBuildings,siteSeen);}catch(e){failures.push(region.datasetId+': '+e.message);}
}
console.log('Verified packaged world: '+assets+' artifact files, '+chunks+' chunk records; failures='+failures.length);
if(failures.length){console.error(failures.slice(0,30).join('\n'));process.exitCode=1;}

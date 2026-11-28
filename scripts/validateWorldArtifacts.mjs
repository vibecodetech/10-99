/**
 * Purpose: verify all shipped world bytes against the manifest before deployment.
 * Responsibility: read-only artifact validation; no acquisition or regeneration.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const publicRoot=path.resolve('public');
const manifest=JSON.parse(fs.readFileSync(path.join(publicRoot,'narco-world/manifest.json'),'utf8'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
let assets=0,chunks=0;
const failures=[];
function check(bytes,expected,label){
  if(hash(bytes)!==expected) failures.push(label+' checksum mismatch');
}
for(const region of manifest.regions){
  const base=path.resolve(publicRoot,region.artifacts.basePath.replace(/^\//,''));
  if(!base.startsWith(publicRoot+path.sep)) throw Error('Invalid artifact base path');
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
    }catch(e){failures.push(id+': '+e.message);}
  }
}
console.log('Verified packaged world: '+assets+' artifact files, '+chunks+' chunk records; failures='+failures.length);
if(failures.length){console.error(failures.slice(0,30).join('\n'));process.exitCode=1;}

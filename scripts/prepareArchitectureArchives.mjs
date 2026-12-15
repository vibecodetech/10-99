/**
 * File: scripts/prepareArchitectureArchives.mjs — construction-time context gate.
 * Owns sequential subprocess orchestration and artifact recovery catalogue.
 * Depends on package.json prebuild, architectureArchiveContexts.json,
 * bakeArchitecture.ts, architectureArchiveDisk.mjs and Node fs/child_process.
 * Consumers npm run build (including CI), preparePagesRelease.mjs.
 * WGS84 degrees; no spawn restriction, runtime network, or source mutation.
 * Exact verified existing packets are reused; missing contexts are constructed
 * before Vite. Failed subprocess stops the build. Archive bytes are retained.
 * R214 candidate. tests/architecture-archive-disk.mjs; r214-release-audit.md.
 */
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {readArchitectureCatalogue} from './architectureArchiveDisk.mjs';

const contexts=JSON.parse(fs.readFileSync('scripts/architectureArchiveContexts.json','utf8'));
if(!Array.isArray(contexts)||!contexts.length)throw Error('No required architecture contexts');
const identities=new Set();
// Each context has a fresh construction process; coordinate data is for
// offline coverage only and never changes the selected gameplay destination.
for(const context of contexts){
 const {id,lat,lon}=context;
 if(typeof id!=='string'||!id||identities.has(id)||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)
  throw Error('Invalid architecture context');
 identities.add(id);
 const result=spawnSync(process.execPath,['--import','tsx','scripts/bakeArchitecture.ts',String(lat),String(lon),'--ensure'],{stdio:'inherit'});
 if(result.error||result.status!==0)throw Error('Architecture preparation failed: '+id+' '+(result.error??result.signal??result.status));
}
const {catalogue}=readArchitectureCatalogue('src/planet/architectureCatalog.ts');
// Include a machine-readable copy alongside binary parts in CI production
// artifacts so the exact native assets can be recovered and committed.
const file='public/architecture/catalogue.json';
fs.writeFileSync(file+'.tmp',JSON.stringify(catalogue,null,2)+'\n');
fs.renameSync(file+'.tmp',file);

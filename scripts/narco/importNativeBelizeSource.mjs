/**
 * File: scripts/narco/importNativeBelizeSource.mjs — offline source-only import CLI.
 * L1 archive → L2 source catalogue; no DEM substitution, runtime networking,
 * world publication or version changes. Caller supplies PBF bytes and new candidate path.
 * Depends on node fs/path/url/child_process, sourceArchiveSnapshot.mjs, belizeOsmExtractor.mjs,
 * nativeSourceCatalogue.mjs, catalogueManifest.mjs, validateNativeSourceCatalogue.mjs. Consumer manual
 * construction workflow, tests/osm-pbf-extraction.mjs (catalogue contract).
 * WGS84 native precision, SHA-256, exact source bytes. Stage under temporary
 * sibling then validate before rename. Existing destination never overwritten.
 * User-provided provenance is not an independently authenticated provider URL.
 * Emits the observed manifest digest for separate retention and later construction.
 * Knowledge consolidated-repair-working.md, r147-catalogue-pin-audit.md; uncommitted.
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {extractBelizeOsm} from './belizeOsmExtractor.mjs';
import {storeSourceSnapshot} from './sourceArchiveSnapshot.mjs';
import {writeNativeSourceCatalogue} from './nativeSourceCatalogue.mjs';
import {validateNativeSourceCatalogue} from './validateNativeSourceCatalogue.mjs';
import {readCatalogueManifest} from './catalogueManifest.mjs';
/** Use a separate extraction process so its country-scale geometry heap is
 * released before independent validation allocates its own inventories. */
function writeCandidate(input,temp){
 if(!path.basename(temp).startsWith('.native-source-')||!temp.split(path.sep).includes('.10-99-staging')||fs.readdirSync(temp).length)throw Error('Invalid empty native-source staging directory');
 const bytes=fs.readFileSync(input),snapshot=storeSourceSnapshot(temp,bytes,'.osm.pbf');
 const source={relPath:snapshot.relPath,sha256:snapshot.sha256,byteSize:snapshot.byteSize,provenance:'user-supplied PBF; provider and survey accuracy not independently authenticated',originalName:path.basename(input),license:'ODbL for OpenStreetMap data; attribution © OpenStreetMap contributors'};
 const extracted=extractBelizeOsm(snapshot.filePath);
 writeNativeSourceCatalogue(temp,extracted,source);
}
/** Own the staging lifecycle only; a failed worker or validator cannot
 * publish an incomplete catalogue. No mutation of prior accepted paths. */
async function run(input,destination){
 if(!input||!destination)throw Error('Usage: importNativeBelizeSource.mjs <input.osm.pbf> <new-candidate-directory>');
 const output=path.resolve(destination),parent=path.dirname(output);
 if(fs.existsSync(output))throw Error('Candidate already exists; choose a new directory');
 if(!output.split(path.sep).includes('.10-99-staging'))throw Error('Candidate must be inside a .10-99-staging directory');
 fs.mkdirSync(parent,{recursive:true});
 if(fs.realpathSync(parent)!==parent)throw Error('Candidate parent must not resolve through symlinks');
 const temp=fs.mkdtempSync(path.join(parent,'.native-source-'));
 try{
  const child=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--write-only',path.resolve(input),temp],{stdio:'inherit'});
  if(child.error||child.status!==0)throw Error('Native source extraction worker failed: '+(child.error??child.signal??child.status));
  // Capture observed bytes through the bounded reader, then require exactly that
  // identity during full validation. This receipt is not external provenance.
  const {manifest,manifestSha256}=readCatalogueManifest(temp);
  const validation=await validateNativeSourceCatalogue(temp,undefined,manifestSha256);
  if(fs.existsSync(output))throw Error('Candidate destination appeared during import');
  fs.renameSync(temp,output);
  console.log(JSON.stringify({output,manifestSha256,stats:manifest.stats,validation},null,2));
 }catch(error){fs.rmSync(temp,{recursive:true,force:true});throw error;}
}
const args=process.argv.slice(2);
if(args.length===3&&args[0]==='--write-only')writeCandidate(args[1],args[2]);
else if(args.length===2)await run(...args);
else throw Error('Usage: importNativeBelizeSource.mjs <input.osm.pbf> <new-candidate-directory>');

/**
 * File: scripts/verifyTerrainReleaseStage.mjs — exact static terrain release verification.
 * L2 construction/release gate. Depends on Node fs/path/crypto, terrainAssetCatalogue.ts,
 * authenticatedTerrainManifest.ts, maskedTerrainLayout.ts, geoidNativeLayout.ts.
 * Consumers stageTerrainCatalogue.mjs, preparePagesRelease.mjs, tests/terrain-asset-catalogue.ts.
 * Public verifyTerrainObjectSet, verifyStagedTerrainAssets, readBoundedTerrainFile.
 * Owns static filesystem inventory, original-pack reconstruction and native header binding.
 * Does not survey or resample source, grant gameplay authority, deploy or write anything.
 * Bytes/SHA-256, trusted offline filesystem, bounded per-file reads; rejects symlinks,
 * unlisted files, stale/missing objects, wrong manifest/pack/header and unreviewed catalogue.
 * R67 verifies the on-disk catalogue checksum even for direct object-set callers.
 * Full native semantic validation is a separate reviewed construction prerequisite.
 * R66 register, operations.md, world-reconstruction.md. Implemented local release gate;
 * actual hosting and game integration not verified.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {verifyTerrainAssetCatalogue,isTerrainAssetCatalogue,verifyCatalogueTerrainMetadata} from '../src/world/terrainAssetCatalogue.ts';
import {verifyTerrainRangeManifest} from '../src/world/authenticatedTerrainManifest.ts';
import {maskedTerrainMetadataLength,parseMaskedTerrainLayout} from '../src/world/maskedTerrainLayout.ts';
import {parseGeoidNativeLayout} from '../src/world/geoidNativeLayout.ts';

const fail=why=>{throw Error('Terrain release stage: '+why);};
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const buffer=bytes=>Uint8Array.from(bytes).buffer;
function directory(folder){if(!fs.lstatSync(folder).isDirectory())fail('not a real directory '+folder);}
/** No links or oversized reads; trusted offline directory must be quiescent during verification. */
export function readBoundedTerrainFile(file,max,exact){
 const stat=fs.lstatSync(file);
 if(!stat.isFile()||stat.size<1||stat.size>max||(exact!==undefined&&stat.size!==exact))fail('invalid file or extent '+file);
 const data=fs.readFileSync(file);if(data.length!==stat.size)fail('changed file extent '+file);return data;
}
function exactNames(folder,names){
 directory(folder);const actual=fs.readdirSync(folder).sort();const expected=[...names].sort();
 if(actual.length!==expected.length||actual.some((name,i)=>name!==expected[i]))fail('missing or unexpected entries in '+folder);
}
/** Verify every listed object plus complete pack hash, retaining only a bounded native header. */
export async function verifyTerrainObjectSet(root,catalogue,{cataloguePresent=false}={}){
 if(!isTerrainAssetCatalogue(catalogue))fail('authenticated catalogue required');
 exactNames(root,[...catalogue.entries.map(e=>e.manifestSha256),...(cataloguePresent?['catalogue.json']:[])]);
 // A staged catalogue is itself part of the verified inventory, not just a filename.
 if(cataloguePresent&&digest(readBoundedTerrainFile(path.join(root,'catalogue.json'),1048576))!==catalogue.sha256)fail('catalogue checksum mismatch');
 let objects=0,bytes=0,largest=0;
 for(const entry of catalogue.entries){
  const folder=path.join(root,entry.manifestSha256);directory(folder);
  const descriptor=readBoundedTerrainFile(path.join(folder,'manifest.json'),1048576,entry.manifestBytes);
  const manifest=await verifyTerrainRangeManifest(buffer(descriptor),entry.manifestSha256);
  if(manifest.size!==entry.packBytes||manifest.packSha256!==entry.packSha256)fail('manifest identity differs from catalogue '+entry.id);
  exactNames(folder,['manifest.json',...manifest.chunks.map((_,i)=>`${i}.bin`)]);
  const whole=createHash('sha256'),header=Buffer.alloc(Math.min(manifest.size,65544));let captured=0;
  // Hash all bytes, including the exact final partial object. Never allocate a full pack.
  for(let i=0;i<manifest.chunks.length;i++){
   const length=Math.min(manifest.chunkBytes,manifest.size-i*manifest.chunkBytes);
   const block=readBoundedTerrainFile(path.join(folder,`${i}.bin`),1048576,length);
   if(digest(block)!==manifest.chunks[i])fail('chunk checksum mismatch '+entry.id+'/'+i);
   whole.update(block);if(captured<header.length){captured+=block.copy(header,captured,0,Math.min(block.length,header.length-captured));}
   objects++;bytes+=block.length;largest=Math.max(largest,block.length);
  }
  if(whole.digest('hex')!==manifest.packSha256)fail('complete pack checksum mismatch '+entry.id);
  // The exact bytes are tied to the reviewed source classification, not just a filename.
  if(entry.kind==='rhe2'){
   const length=maskedTerrainMetadataLength(buffer(header.subarray(0,8)),manifest.size);
   const layout=parseMaskedTerrainLayout(buffer(header.subarray(8,8+length)),manifest.size);
   verifyCatalogueTerrainMetadata(entry,layout.meta);
  }else parseGeoidNativeLayout(new DataView(buffer(header.subarray(0,44))),manifest.size);
 }
 return Object.freeze({sha256:catalogue.sha256,admission:catalogue.admission,packs:catalogue.entries.length,objects,bytes,largestObjectBytes:largest});
}
/** Optional legacy-compatible release gate. Staged assets require an independent trust anchor. */
export async function verifyStagedTerrainAssets(worldRoot,expected){
 const root=path.join(worldRoot,'terrain-packs');let exists=true;
 try{fs.lstatSync(root);}catch(error){if(error.code!=='ENOENT')throw error;exists=false;}
 if(!exists){if(expected!==undefined)fail('trusted catalogue supplied but staged assets missing');return null;}
 if(typeof expected!=='string'||!/^[a-f0-9]{64}$/.test(expected))fail('TERRAIN_CATALOGUE_SHA256 required for staged assets');
 directory(root);
 const raw=readBoundedTerrainFile(path.join(root,'catalogue.json'),1048576);
 const catalogue=await verifyTerrainAssetCatalogue(buffer(raw),expected);
 return verifyTerrainObjectSet(root,catalogue,{cataloguePresent:true});
}

/**
 * File: scripts/stageTerrainCatalogue.mjs — explicit offline immutable catalogue staging.
 * L2 release tooling; depends on Node fs/path/url, terrainAssetCatalogue.ts,
 * verifyTerrainReleaseStage.mjs. Consumer operator/CI staging and tests/terrain-asset-catalogue.ts.
 * Public stageTerrainCatalogue(catalogueFile, expectedHash, objectRoot, worldRoot).
 * No automatic production/public path selection, download, asset deletion or deployment.
 * Authenticates a reviewed external catalogue, verifies source and copied object sets,
 * reserves a new directory exclusively and publishes the catalogue last. No replacement.
 * Trusted local single-writer filesystem; crash may leave incomplete directory, which the
 * final release gate rejects; remove only explicitly owned temporary stage on handled error.
 * Bytes/SHA-256; full-pack hashes verified without whole-pack allocation; no geometry changes.
 * R66 register, operations.md. Experimental release staging, not activated gameplay.
 */
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {verifyTerrainAssetCatalogue} from '../src/world/terrainAssetCatalogue.ts';
import {readBoundedTerrainFile,verifyTerrainObjectSet} from './verifyTerrainReleaseStage.mjs';

export async function stageTerrainCatalogue(catalogueFile,expected,objectRoot,worldRoot){
 const raw=readBoundedTerrainFile(catalogueFile,1048576);
 const catalogue=await verifyTerrainAssetCatalogue(Uint8Array.from(raw).buffer,expected);
 if(!fs.lstatSync(worldRoot).isDirectory())throw Error('Terrain staging requires real existing world root');
 const target=path.join(worldRoot,'terrain-packs');
 // Preflight the whole source set before exposing any destination bytes.
 await verifyTerrainObjectSet(objectRoot,catalogue);
 fs.mkdirSync(target); // exclusive; existing complete or interrupted stages are never overwritten
 try{
  for(const entry of catalogue.entries){
   const from=path.join(objectRoot,entry.manifestSha256),to=path.join(target,entry.manifestSha256);
   fs.mkdirSync(to);
   for(const name of fs.readdirSync(from))fs.copyFileSync(path.join(from,name),path.join(to,name),fs.constants.COPYFILE_EXCL);
  }
  // The copied files, not the source directory, must pass exact reconstruction again.
  const result=await verifyTerrainObjectSet(target,catalogue);
  fs.writeFileSync(path.join(target,'catalogue.json'),raw,{flag:'wx'});
  return result;
 }catch(error){fs.rmSync(target,{recursive:true,force:true});throw error;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [catalogue,sha,source,destination,...extra]=process.argv.slice(2);
 if(!catalogue||!sha||!source||!destination||extra.length)throw Error('Usage: node scripts/stageTerrainCatalogue.mjs <reviewed-catalogue.json> <expected-sha256> <verified-object-root> <existing-world-root>');
 console.log(JSON.stringify(await stageTerrainCatalogue(catalogue,sha,source,destination)));
}

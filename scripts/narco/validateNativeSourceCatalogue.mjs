/**
 * File: scripts/narco/validateNativeSourceCatalogue.mjs — read-only catalogue verification.
 * L2 source-only verification; no runtime IO, geometry construction or survey.
 * Depends on node fs/path/crypto/readline, nativeSourceCatalogue.mjs families,
 * civilSourceValidation.mjs, siteSourceValidation.mjs, buildingEntranceEvidence.mjs.
 * Consumer importNativeBelizeSource.mjs, tests/osm-pbf-extraction.mjs; CLI standalone.
 * Public validateNativeSourceCatalogue; optional materialized chunk selection.
 * Consumer readNativeConstructionSource.mjs and world-builder catalogue route. SHA-256/UTF-8; WGS84 native source geometry.
 * Exact file bytes, record identity, membership, regional count, semantic and
 * entrance checks. Every row referenced; missing or conflicting entries fail.
 * No claim of physical area accuracy or reviewed geometry. Deterministic.
 * Knowledge consolidated-repair-working.md; uncommitted.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {SOURCE_FAMILIES} from './nativeSourceCatalogue.mjs';
import {validateCivilChunkEvidence,validateCivilRegionEvidence} from './civilSourceValidation.mjs';
import {validateSiteChunkEvidence,validateSiteRegionEvidence} from './siteSourceValidation.mjs';
import {validateBuildingEntranceBindings} from './buildingEntranceEvidence.mjs';
import {archivePath} from './sourceArchiveSnapshot.mjs';
const require=(ok,message)=>{if(!ok)throw Error(message);};
/** Check exact bytes before parsing, without reading the national catalogue
 * into a single string. Artifact paths cannot escape the candidate root. */
async function verifiedFile(root,meta){
 require(meta&&Number.isSafeInteger(meta.bytes)&&meta.bytes>=0&&/^[a-f0-9]{64}$/.test(meta.sha256),'Invalid catalogue artifact metadata');
 const file=archivePath(root,meta.file),digest=createHash('sha256');let bytes=0;
 for await(const block of fs.createReadStream(file)){bytes+=block.length;digest.update(block);}
 require(bytes===meta.bytes&&digest.digest('hex')===meta.sha256,'Native catalogue artifact checksum mismatch '+meta.file);
 return file;
}
export async function validateNativeSourceCatalogue(root,selection=undefined){
 const manifestBytes=fs.readFileSync(archivePath(root,'source-manifest.json'));
 const manifest=JSON.parse(manifestBytes);
 require(manifest.schema===1&&manifest.kind==='native-source-catalogue'&&manifest.physicalConstructionStatus==='NOT_CONSTRUCTED','Invalid native source catalogue schema');
 const source=manifest.source;
 const sourceFile=await verifiedFile(root,{file:source.relPath,sha256:source.sha256,bytes:source.byteSize});
 const chunks=JSON.parse(fs.readFileSync(await verifiedFile(root,manifest.artifacts.membership),'utf8'));
 // Selection is construction-time only. Every table still undergoes full
 // validation; retain only requested records in addition to validation state.
 const materialize=selection!==undefined;
 const selected=selection===null?Object.keys(chunks):selection??[];
 require(Array.isArray(selected)&&new Set(selected).size===selected.length&&selected.every(id=>Object.hasOwn(chunks,id)),'Unknown or duplicate source chunk selection');
 const wanted=new Map(),records=new Map();
 if(materialize)for(const family of SOURCE_FAMILIES){
  wanted.set(family,new Set(selected.flatMap(id=>chunks[id].refs[family])));records.set(family,new Map());
 }
 const table=new Map(),civilSeen=new Map(),siteSeen=new Map(),buildings=[];
 for(const family of SOURCE_FAMILIES){
  const meta=manifest.artifacts[family],file=await verifiedFile(root,meta),ids=new Set();
  let previous='';
  // Stream NDJSON one source record at a time; preserve exact native tags.
  const lines=createInterface({input:fs.createReadStream(file),crlfDelay:Infinity});
  for await(const line of lines){
   const r=JSON.parse(line);require(typeof r.id==='string'&&r.id>previous,'Invalid/duplicate native catalogue ID '+family+' '+r.id);previous=r.id;ids.add(r.id);
   if(materialize&&wanted.get(family).has(r.id))records.get(family).set(r.id,r);
   if(family==='civilFeatures')validateCivilChunkEvidence({id:r.id,roads:[],civilFeatures:[r]},{civilFeatures:1},civilSeen);
   if(family==='siteFeatures')validateSiteChunkEvidence({id:r.id,siteFeatures:[r]},{siteFeatures:1},siteSeen);
   if(family==='roads')validateCivilChunkEvidence({id:r.id,roads:[r]},{},new Map());
   if(family==='buildings'&&Object.hasOwn(r,'mappedEntrances'))buildings.push(r);
  }
  require(ids.size===meta.count,'Catalogue record count mismatch '+family);table.set(family,ids);
 }
 const seen=new Map(SOURCE_FAMILIES.map(f=>[f,new Set()])),memberships=Object.fromEntries(SOURCE_FAMILIES.map(f=>[f,0])),directory={};
 for(const [id,c] of Object.entries(chunks)){
  require(id===`bz_r${c.row}_c${c.col}`&&Number.isSafeInteger(c.row)&&Number.isSafeInteger(c.col)&&c.row>=0&&c.col>=0,'Invalid catalogue chunk '+id);
  require(c.bounds&&[c.bounds.minLat,c.bounds.maxLat,c.bounds.minLon,c.bounds.maxLon].every(Number.isFinite)&&c.bounds.minLat<c.bounds.maxLat&&c.bounds.minLon<c.bounds.maxLon,'Invalid catalogue bounds '+id);
  for(const family of SOURCE_FAMILIES){
   const refs=c.refs?.[family];require(Array.isArray(refs)&&new Set(refs).size===refs.length,'Invalid catalogue membership '+id+' '+family);
   for(const ref of refs){require(table.get(family).has(ref),'Missing catalogue reference '+id+' '+family+' '+ref);seen.get(family).add(ref);}
   memberships[family]+=refs.length;
  }
  directory[id]={civilFeatures:c.refs.civilFeatures.length,siteFeatures:c.refs.siteFeatures.length};
 }
 require(Object.keys(chunks).length===manifest.chunkCount,'Catalogue chunk count mismatch');
 for(const family of SOURCE_FAMILIES)require(seen.get(family).size===table.get(family).size&&memberships[family]===manifest.memberships[family],'Unreferenced or miscounted native catalogue records '+family);
 const region={datasetId:'native-source-candidate',counts:manifest.stats,chunks:directory};
 validateCivilRegionEvidence(region,civilSeen);validateSiteRegionEvidence(region,siteSeen);validateBuildingEntranceBindings(buildings,siteSeen);
 const overviewFile=await verifiedFile(root,manifest.artifacts.overview),searchFile=await verifiedFile(root,manifest.artifacts.search);
 const summary={chunks:manifest.chunkCount,unique:Object.fromEntries([...table].map(([f,v])=>[f,v.size])),memberships,sourceSha256:source.sha256};
 if(!materialize)return summary;
 // Recreate original extractor key order and ordered membership exactly,
 // sharing record objects between chunks, not rebuilding simplified shapes.
 const chunkMap=new Map();
 for(const id of selected){
  const c=chunks[id],chunk={id,row:c.row,col:c.col,bounds:c.bounds};
  for(const family of SOURCE_FAMILIES)chunk[family]=c.refs[family].map(ref=>records.get(family).get(ref));
  chunkMap.set(id,chunk);
 }
 return {summary,manifest,manifestSha256:createHash('sha256').update(manifestBytes).digest('hex'),sourceFile,extracted:{chunkMap,stats:manifest.stats,overview:JSON.parse(fs.readFileSync(overviewFile,'utf8')),searchEntries:JSON.parse(fs.readFileSync(searchFile,'utf8'))}};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(!process.argv[2])throw Error('Usage: validateNativeSourceCatalogue.mjs <candidate-root>');
 console.log(JSON.stringify(await validateNativeSourceCatalogue(path.resolve(process.argv[2])),null,2));
}

/**
 * File: scripts/narco/validateNativeSourceCatalogue.mjs — read-only catalogue verification.
 * L2 source-only verification; no runtime IO, geometry construction or survey.
 * Depends on node:path/url, catalogueManifest.mjs, catalogueJson.mjs,
 * catalogueArtifactBytes.mjs, nativeSourceCatalogue.mjs families,
 * civilSourceValidation.mjs, siteSourceValidation.mjs, buildingEntranceEvidence.mjs.
 * Consumer importNativeBelizeSource.mjs, tests/osm-pbf-extraction.mjs; CLI standalone.
 * Public validateNativeSourceCatalogue(root, selection, expectedManifestSha256);
 * unpinned use is diagnostic only, construction adapter requires the pin.
 * Consumer readNativeConstructionSource.mjs and world-builder catalogue route. SHA-256/UTF-8; WGS84 native source geometry.
 * Exact file bytes, record identity, membership, regional count, semantic and
 * entrance checks. Every row referenced; missing or conflicting entries fail.
 * No claim of physical area accuracy or reviewed geometry. Deterministic.
 * Road metadata is checked by roadRecordSemantics.mjs; tests/osm-pbf-extraction.mjs.
 * R135: catalogueSpatialMembership.mjs replays source-cell ownership;
 * r135-spatial-membership-audit.md. R146 uses bounded regular-file manifest bootstrap;
 * catalogue-manifest-admission.mjs, r146-manifest-admission-audit.md.
 * R147 externally pinned manifest verification precedes source IO; r147-catalogue-pin-audit.md.
 * Knowledge consolidated-repair-working.md, r134-source-identity-audit.md; uncommitted.
 */
import path from 'node:path';
import {readCatalogueManifest} from './catalogueManifest.mjs';
import {parseCatalogueJson,readCatalogueRows} from './catalogueJson.mjs';
import {verifiedArtifactBlocks,readVerifiedArtifact} from './catalogueArtifactBytes.mjs';
import {fileURLToPath} from 'node:url';
import {BELIZE_SOURCE_GRID,assertSourceChunk,indexSourceMembership,sourceMembershipMatches} from './catalogueSpatialMembership.mjs';
import {SOURCE_FAMILIES} from './nativeSourceCatalogue.mjs';
import {assertNativeRoadSemantics} from './roadRecordSemantics.mjs';
import {validateCivilChunkEvidence,validateCivilRegionEvidence} from './civilSourceValidation.mjs';
import {validateSiteChunkEvidence,validateSiteRegionEvidence} from './siteSourceValidation.mjs';
import {validateBuildingEntranceBindings} from './buildingEntranceEvidence.mjs';
import {archivePath} from './sourceArchiveSnapshot.mjs';
const require=(ok,message)=>{if(!ok)throw Error(message);};
export async function validateNativeSourceCatalogue(root,selection=undefined,expectedManifestSha256=undefined){
 // Pin comparison, if requested, precedes parsing and any artifact IO.
 // Without an external expectation this API provides diagnostic integrity only.
 const {manifest,manifestSha256}=readCatalogueManifest(root,expectedManifestSha256);
 require(manifest.schema===1&&manifest.kind==='native-source-catalogue'&&manifest.physicalConstructionStatus==='NOT_CONSTRUCTED','Invalid native source catalogue schema');
 const source=manifest.source;
 // Raw source is verified but not decoded here; returned path is not a lease.
 for await(const block of verifiedArtifactBlocks(root,{file:source.relPath,sha256:source.sha256,bytes:source.byteSize})){ /* exhaust exact source stream */ }
 const sourceFile=archivePath(root,source.relPath);
 const chunks=parseCatalogueJson(readVerifiedArtifact(root,manifest.artifacts.membership),'chunks.json');
 for(const [id,chunk] of Object.entries(chunks))assertSourceChunk(BELIZE_SOURCE_GRID,id,chunk);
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
 let spatialMismatch;
 for(const family of SOURCE_FAMILIES){
  const meta=manifest.artifacts[family],ids=new Set();
  const membership=indexSourceMembership(chunks,family);
  let previous='';
  // Stage records from the exact stream being hashed. No result escapes
  // until every stream is exhausted and all validation succeeds.
  for await(const r of readCatalogueRows(root,meta)){
   require(typeof r.id==='string'&&r.id>previous,'Invalid/duplicate native catalogue ID '+family+' '+r.id);previous=r.id;ids.add(r.id);
   if(materialize&&wanted.get(family).has(r.id))records.get(family).set(r.id,r);
   if(family==='civilFeatures')validateCivilChunkEvidence({id:r.id,roads:[],civilFeatures:[r]},{civilFeatures:1},civilSeen);
   if(family==='siteFeatures')validateSiteChunkEvidence({id:r.id,siteFeatures:[r]},{siteFeatures:1},siteSeen);
   if(family==='roads'){
    // Rehashed metadata must still match the producer before materialization.
    assertNativeRoadSemantics(r);
    validateCivilChunkEvidence({id:r.id,roads:[r]},{},new Map());
   }
   if(family==='buildings'&&Object.hasOwn(r,'mappedEntrances'))buildings.push(r);
   // Compare actual cells against source geometry without storing all records.
   if(!sourceMembershipMatches(BELIZE_SOURCE_GRID,family,r,membership.get(r.id)))spatialMismatch??=`${family} ${r.id}`;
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
 require(!spatialMismatch,`Spatial catalogue membership mismatch ${spatialMismatch}`);
 const region={datasetId:'native-source-candidate',counts:manifest.stats,chunks:directory};
 validateCivilRegionEvidence(region,civilSeen);validateSiteRegionEvidence(region,siteSeen);validateBuildingEntranceBindings(buildings,siteSeen);
 // Validate writer-owned overview/search even for read-only validation.
 const overview=parseCatalogueJson(readVerifiedArtifact(root,manifest.artifacts.overview),'overview.json');
 const searchEntries=parseCatalogueJson(readVerifiedArtifact(root,manifest.artifacts.search),'search.json');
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
 return {summary,manifest,manifestSha256,sourceFile,extracted:{chunkMap,stats:manifest.stats,overview,searchEntries}};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(!process.argv[2])throw Error('Usage: validateNativeSourceCatalogue.mjs <candidate-root>');
 console.log(JSON.stringify(await validateNativeSourceCatalogue(path.resolve(process.argv[2])),null,2));
}

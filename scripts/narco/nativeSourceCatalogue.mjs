/**
 * File: scripts/narco/nativeSourceCatalogue.mjs — deduplicated source construction inventory.
 * L2 construction-time only. Owns family record tables and exact chunk membership;
 * never constructs surfaces, changes coordinates, publishes game packs or loads at runtime.
 * Depends on node:fs/path/crypto and existing civil/site validators; consumers
 * importNativeBelizeSource.mjs, validateNativeSourceCatalogue.mjs, tests/osm-pbf-extraction.mjs.
 * Public buildNativeSourceCatalogue, writeNativeSourceCatalogue, SOURCE_FAMILIES.
 * Native WGS84 degrees, source IDs, UTF-8 NDJSON and SHA-256; deterministic order.
 * catalogueJson.mjs enforces exact JSON.stringify and LF row framing on read;
 * catalogueArtifactBytes.mjs binds parsed bytes to writer digests.
 * Every distinct record is stored once per family. Per-chunk reference arrays
 * preserve extractor order exactly, including boundary membership. Conflicting
 * copies, duplicate membership and invalid source geometry fail explicitly.
 * Non-responsibilities: DEM acquisition, physical grade/survey, GPU residency.
 * Road metadata is checked by roadRecordSemantics.mjs; tests/osm-pbf-extraction.mjs.
 * R135: catalogueSpatialMembership.mjs validates exact source-cell ownership;
 * see r135-spatial-membership-audit.md.
 * R146: catalogueManifest.mjs owns the schema-1 bootstrap byte policy and writer.
 * Tests catalogue-manifest-admission.mjs; r146-manifest-admission-audit.md.
 * Knowledge consolidated-repair-working.md; uncommitted; actual PBF validation required.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {BELIZE_SOURCE_GRID,assertSourceMembership} from './catalogueSpatialMembership.mjs';
import {assertNativeRoadSemantics} from './roadRecordSemantics.mjs';
import {validateCivilChunkEvidence,validateCivilRegionEvidence} from './civilSourceValidation.mjs';
import {validateSiteChunkEvidence,validateSiteRegionEvidence} from './siteSourceValidation.mjs';
import {validateBuildingEntranceBindings} from './buildingEntranceEvidence.mjs';
import {writeCatalogueManifest} from './catalogueManifest.mjs';
export const SOURCE_FAMILIES=Object.freeze(['roads','buildings','waterways','naturalAreas','pois','civilFeatures','siteFeatures']);
const require=(ok,message)=>{if(!ok)throw Error(message);};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const compare=(a,b)=>a<b?-1:a>b?1:0;

/** Keep native records verbatim; separate membership from geometry.
 * The decoder shares object identity across chunks. Only distinct object
 * instances need byte comparisons; a conflict cannot hide behind one ID. */
export function buildNativeSourceCatalogue(extracted){
 const tables=new Map(SOURCE_FAMILIES.map(f=>[f,new Map()]));
 const chunks={},counts=Object.fromEntries(SOURCE_FAMILIES.map(f=>[f,0]));
 const civilSeen=new Map(),siteSeen=new Map(),entranceBuildings=[];
 for(const [id,c] of [...extracted.chunkMap].sort(([a],[b])=>compare(a,b))){
  require(id===c.id&&/^bz_r\d+_c\d+$/.test(id),'Invalid source catalogue chunk '+id);
  const refs={};
  for(const family of SOURCE_FAMILIES){
   const table=tables.get(family),records=c[family];
   require(Array.isArray(records),'Missing source catalogue family '+family+' '+id);
   const local=new Set(),fresh=[];
   for(const record of records){
    require(record&&typeof record.id==='string'&&record.id.length>0&&!local.has(record.id),'Duplicate/invalid source membership '+id+' '+family+' '+record?.id);
    local.add(record.id);
    const previous=table.get(record.id);
    require(!previous||previous===record||JSON.stringify(previous)===JSON.stringify(record),'Conflicting native source '+family+' '+record.id);
    if(!previous){table.set(record.id,record);fresh.push(record);}
   }
   // Validate expensive native rings once, not once per intersected cell.
   if(family==='civilFeatures')validateCivilChunkEvidence({id,roads:[],civilFeatures:fresh},{civilFeatures:fresh.length},civilSeen);
   if(family==='siteFeatures')validateSiteChunkEvidence({id,siteFeatures:fresh},{siteFeatures:fresh.length},siteSeen);
   if(family==='roads'){
    // Validate each unique record before persisting a source catalogue.
    for(const road of fresh)assertNativeRoadSemantics(road);
    validateCivilChunkEvidence({id,roads:fresh},{},new Map());
   }
   if(family==='buildings')for(const b of fresh)if(Object.hasOwn(b,'mappedEntrances'))entranceBuildings.push(b);
   refs[family]=[...local];counts[family]+=local.size;
  }
  chunks[id]={row:c.row,col:c.col,bounds:c.bounds,refs};
 }
 const region={datasetId:'native-source-candidate',counts:extracted.stats,chunks:Object.fromEntries(Object.entries(chunks).map(([id,c])=>[id,{civilFeatures:c.refs.civilFeatures.length,siteFeatures:c.refs.siteFeatures.length}]))};
 validateCivilRegionEvidence(region,civilSeen);validateSiteRegionEvidence(region,siteSeen);
 validateBuildingEntranceBindings(entranceBuildings,siteSeen);
 // Prevent wrong-cell source placement before any output file is created.
 assertSourceMembership(BELIZE_SOURCE_GRID,chunks,tables);
 return {tables,chunks,counts};
}
/** Incremental writes avoid the giant single-string limit. File hashes bind
 * exact bytes. Files are exclusively created in a caller-owned staging root. */
function writeLines(root,file,rows){
 const fd=fs.openSync(path.join(root,file),'wx'),digest=createHash('sha256');let bytes=0,count=0;
 try{for(const row of rows){const line=Buffer.from(JSON.stringify(row)+'\n');let offset=0;while(offset<line.length){const n=fs.writeSync(fd,line,offset,line.length-offset);if(n<=0)throw Error('Incomplete native catalogue write '+file);offset+=n;}digest.update(line);bytes+=line.length;count++;}}finally{fs.closeSync(fd);}
 return {file,sha256:digest.digest('hex'),bytes,count};
}
function writeJson(root,file,value){
 const bytes=Buffer.from(JSON.stringify(value));fs.writeFileSync(path.join(root,file),bytes,{flag:'wx'});
 return {file,sha256:hash(bytes),bytes:bytes.length};
}
/** Source-only catalogue, not a game manifest. Original extraction order
 * within a chunk is preserved by refs; table order is canonical by ID. */
export function writeNativeSourceCatalogue(root,extracted,source){
 require(/^[a-f0-9]{64}$/.test(source?.sha256??'')&&Number.isSafeInteger(source.byteSize)&&source.byteSize>0,'Invalid source catalogue archive identity');
 const {tables,chunks,counts}=buildNativeSourceCatalogue(extracted),artifacts={};
 for(const [family,table] of tables){
  const keys=[...table.keys()].sort(compare);
  artifacts[family]=writeLines(root,family+'.ndjson',(function*(){for(const id of keys)yield table.get(id);})());
 }
 artifacts.membership=writeJson(root,'chunks.json',chunks);
 artifacts.overview=writeJson(root,'overview.json',extracted.overview);
 artifacts.search=writeJson(root,'search.json',extracted.searchEntries);
 const manifest={schema:1,kind:'native-source-catalogue',physicalConstructionStatus:'NOT_CONSTRUCTED',source,stats:extracted.stats,chunkCount:Object.keys(chunks).length,memberships:counts,artifacts};
 // Manifest publication shares the bounded schema-1 reader contract.
 writeCatalogueManifest(root,manifest);
 return manifest;
}

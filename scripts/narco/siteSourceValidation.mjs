/**
 * File: scripts/narco/siteSourceValidation.mjs — verify persisted source semantics.
 * L2 read-only validation, owns per-region duplicate identity map supplied
 * by caller. Depends on siteSourceEvidence.mjs and siteRelationEvidence.mjs.
 * Consumer validateWorldArtifacts.mjs; tests site-source-evidence.mjs.
 * WGS84 source degrees, ordered decimal IDs, raw tags. Deterministic;
 * reject mismatched counts, altered derived fields, inconsistent member
 * references, and duplicate source bytes; legacy absence stays unknown.
 * No geometric survey, collision, source download or permanent writes.
 * Knowledge notes/continuation.md. Status: staged.
 */
import {makeSiteRecord,sitePoint,siteTags} from './siteSourceEvidence.mjs';
import {reconstructSiteRelation} from './siteRelationEvidence.mjs';
const require=(condition,message)=>{if(!condition)throw Error(message);};
const validId=v=>typeof v==='string'&&/^[1-9]\d*$/.test(v)&&Number.isSafeInteger(Number(v));
function validateMember(m){
 require(m&&['node','way','relation'].includes(m.type)&&typeof m.role==='string'&&validId(m.ref),'Invalid site relation member');
 if(m.coordinates!==undefined||m.nodeRefs!==undefined){
  require(m.type!=='relation'&&Array.isArray(m.coordinates)&&Array.isArray(m.nodeRefs)&&m.coordinates.length===m.nodeRefs.length&&m.nodeRefs.every(validId),'Invalid site member coordinates');
  if(m.type==='node')require(m.nodeRefs.length===1&&m.nodeRefs[0]===m.ref,'Invalid site node member');
  for(const p of m.coordinates)if(p!==null)sitePoint(p);
 }
 if(m.tags!==undefined)siteTags(m.tags);
}
/** Re-derive the source semantics from raw fields; serialized field order is
 * deterministic by the producer. No hand-edited derived geometry accepted. */
export function validateSiteRecord(record){
 require(record&&validId(record.sourceId),'Invalid site source ID');
 let expected;
 if(record.sourceType==='relation'){
  require(record.relation&&Array.isArray(record.relation.members),'Missing site relation members');
  for(const m of record.relation.members)validateMember(m);
  expected=reconstructSiteRelation(record.sourceId,record.tags,record.relation.members);
 }else expected=makeSiteRecord(record.sourceType,record.sourceId,record.tags,record.nodeRefs,record.coordinates);
 require(expected&&JSON.stringify(expected)===JSON.stringify(record),'Site source geometry/semantics mismatch '+record.id);
}
export function validateSiteChunkEvidence(chunk,entry,seen){
 const payload=Object.hasOwn(chunk,'siteFeatures'),count=Object.hasOwn(entry,'siteFeatures');
 if(!payload&&!count)return;
 require(payload&&count&&Array.isArray(chunk.siteFeatures)&&Number.isSafeInteger(entry.siteFeatures)&&entry.siteFeatures===chunk.siteFeatures.length,'Site chunk count mismatch '+chunk.id);
 const local=new Set();
 for(const r of chunk.siteFeatures){
  validateSiteRecord(r);require(!local.has(r.id),'Duplicate site identity '+r.id);local.add(r.id);
  const bytes=JSON.stringify(r),prior=seen.get(r.id);
  require(!prior||prior.bytes===bytes,'Conflicting site source copies '+r.id);
  seen.set(r.id,{bytes,incomplete:r.geometryKind==='incomplete'||Boolean(r.relation?.issue)});
 }
}
export function validateSiteRegionEvidence(region,seen){
 const keys=['siteSourceRecords','siteIncompleteRecords','siteUnlocatedRecords','buildingIncompleteOutlines'];
 const counts=region.counts,entries=Object.values(region.chunks);
 if(!keys.some(k=>Object.hasOwn(counts,k))&&!entries.some(e=>Object.hasOwn(e,'siteFeatures'))&&!seen.size)return;
 require(keys.every(k=>Number.isSafeInteger(counts[k])&&counts[k]>=0)&&entries.every(e=>Object.hasOwn(e,'siteFeatures')),'Invalid site region evidence '+region.datasetId);
 require(counts.siteSourceRecords===seen.size&&counts.siteIncompleteRecords===[...seen.values()].filter(r=>r.incomplete).length,'Site unique/incomplete inventory mismatch '+region.datasetId);
}

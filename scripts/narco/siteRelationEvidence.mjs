/**
 * File: scripts/narco/siteRelationEvidence.mjs — architectural and hydrologic relation retention.
 * L1→L2; temporary selected member index only. Depends on siteSourceEvidence.mjs
 * civilRelationEvidence.mjs exact ring assembly and siteRingGeometry.mjs. Consumers belizeOsmExtractor.mjs,
 * siteSourceValidation.mjs. Public createSiteRelationCollector/reconstructSiteRelation.
 * WGS84 native degrees, exact source IDs. No inferred part-parent containment,
 * room layouts, surveyed water stage, mesh, IO, or nested relation expansion.
 * Structural relations retain outline/part/level roles, even when incomplete.
 * Multipolygon geometry is admitted only for explicit complete outer/inner ways.
 * Deterministic; resource budget errors explicit. Tests site-source-evidence.mjs;
 * knowledge notes/continuation.md. Status staged, not imported.
 */
import {siteRoles,siteId,sitePoint,siteTags} from './siteSourceEvidence.mjs';
import {assembleSourceRings} from './civilRelationEvidence.mjs';
import {validSiteRing} from './siteRingGeometry.mjs';
const LIMIT=200000;
const compare=(a,b)=>a<b?-1:a>b?1:0;
const selected=tags=>['building','level','multipolygon'].includes(tags.type)&&siteRoles(tags).length>0;
export function reconstructSiteRelation(sourceId,tags,members){
 if(!selected(tags)||!/^[1-9]\d*$/.test(sourceId))throw Error('Invalid site relation identity');
 const record={id:'r_'+sourceId,sourceType:'relation',sourceId,roles:siteRoles(tags),geometryKind:'incomplete',nodeRefs:[],coordinates:[],tags:siteTags(tags),relation:{members,rings:[],issue:null}};
 // A building/level relation describes relationships, not a polygon itself.
 if(tags.type!=='multipolygon'){
  record.geometryKind='relationship';
  record.relation.issue=!members.length||members.some(m=>m.type==='relation'||!m.coordinates||m.coordinates.some(p=>p===null))?'unresolved member geometry':null;
  return record;
 }
 try{
  if(!members.length||members.length>LIMIT||members.some(m=>m.type!=='way'||!['outer','inner'].includes(m.role)))throw Error('unsupported site polygon member');
  if(new Set(members.map(m=>m.ref)).size!==members.length)throw Error('duplicate site relation member');
  const outer=assembleSourceRings(members,'outer'),inner=assembleSourceRings(members,'inner');
  if(!outer.length)throw Error('missing site outer ring');
  if([...outer,...inner].some(r=>!validSiteRing(r.nodeRefs,r.coordinates)))throw Error('invalid site relation outline');
  record.relation.rings=[...outer,...inner];record.geometryKind='multipolygon';
 }catch(e){record.relation.issue=e.message;}
 return record;
}
/** First pass selects relations; second pass captures their exact member ways.
 * Source node members are resolved only after the complete node pass. */
export function createSiteRelationCollector(){
 const relations=new Map(),needed=new Set(),ways=new Map();
 return {
  onRelation(rawId,members,tags){
   if(!selected(tags))return;
   const sourceId=siteId(rawId);if(relations.has(sourceId))throw Error('Duplicate site relation '+sourceId);
   if(members.length>LIMIT)throw Error('Site relation member budget exceeded');
   const refs=members.map(m=>{
    if(!['node','way','relation'].includes(m.type)||typeof m.role!=='string')throw Error('Invalid site relation member');
    return {type:m.type,role:m.role,ref:siteId(m.ref)};
   });
   for(const m of refs)if(m.type==='way')needed.add(m.ref);
   if(needed.size>LIMIT)throw Error('Site relation way budget exceeded');
   relations.set(sourceId,{tags:siteTags(tags),members:refs});
  },
  onWay(rawId,refs,tags,nodeCoords){
   const key=siteId(rawId);if(!needed.has(key))return;
   if(ways.has(key))throw Error('Duplicate site relation way '+key);
   ways.set(key,{nodeRefs:refs.map(siteId),coordinates:refs.map(ref=>nodeCoords.has(ref)?sitePoint(nodeCoords.get(ref)):null),tags:siteTags(tags)});
  },
  records(nodeCoords){return [...relations.keys()].sort(compare).map(key=>{
   const r=relations.get(key);
   const members=r.members.map(m=>m.type==='way'?{...m,...ways.get(m.ref)}:m.type==='node'?{...m,nodeRefs:[m.ref],coordinates:[nodeCoords.has(Number(m.ref))?sitePoint(nodeCoords.get(Number(m.ref))):null]}:{...m});
   return reconstructSiteRelation(key,r.tags,members);
  });},
 };
}

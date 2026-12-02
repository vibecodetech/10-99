/**
 * File: scripts/narco/civilRelationEvidence.mjs — native OSM area relations.
 * L1→L2 source extraction; owns temporary selected relation/member index.
 * Depends on civilSourceEvidence.mjs, civilSourceCoverage.mjs; consumers
 * belizeOsmExtractor.mjs and civilSourceValidation.mjs. Public
 * createCivilRelationCollector, reconstructCivilRelation, relationCoverage,
 * assembleSourceRings (also consumed by siteRelationEvidence.mjs).
 * WGS84 degree coordinates, exact decimal node/way IDs. Deterministic, no IO.
 * Retain original member roles and tags; join only identical node IDs;
 * reject ambiguity instead of guessing a closure. Invalid or unsupported
 * relations retain member evidence and diagnostic status, not physical areas.
 * No survey, relation nesting, empty-role inference, grade or mesh generation.
 * Tests civil-relations.mjs and civil-relation-planning.ts; notes/continuation.md.
 * Status: uncommitted, extractor wiring staged.
 */
import {civilRoles,markingEvidence} from './civilSourceEvidence.mjs';
import {sourceCoverageCells} from './civilSourceCoverage.mjs';
const LIMIT=100000;
const id=n=>{if(!Number.isSafeInteger(n)||n<=0)throw Error('Unsafe relation source ID');return String(n);};
const compare=(a,b)=>a<b?-1:a>b?1:0;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
const copyTags=tags=>Object.fromEntries(Object.entries(tags).sort(([a],[b])=>compare(a,b)));

/** Each endpoint of an open member ring must have degree two. A touching
 * or branching ring requires review, not an arbitrary traversal choice. */
export function assembleSourceRings(members,role){
 const ways=members.filter(m=>m.role===role),adj=new Map(),remaining=new Map();
 const rings=[];
 for(const w of ways){
  const refs=w.nodeRefs;
  if(!refs||refs.length<2||w.coordinates.some(p=>!point(p)))throw Error('missing or incomplete member '+w.ref);
  if(remaining.has(w.ref))throw Error('duplicate member '+w.ref);
  remaining.set(w.ref,w);
  if(refs[0]===refs.at(-1))continue;
  for(const n of [refs[0],refs.at(-1)]){const list=adj.get(n)??[];list.push(w.ref);adj.set(n,list);}
 }
 for(const list of adj.values())if(list.length!==2)throw Error('open or ambiguous member endpoint');
 // Canonical seed order only; native member order is preserved separately.
 for(const seed of [...remaining.keys()].sort(compare)){
  const w=remaining.get(seed);if(!w)continue;remaining.delete(seed);
  const nodeRefs=[...w.nodeRefs],coordinates=w.coordinates.map(p=>[...p]),wayRefs=[seed];
  while(nodeRefs[0]!==nodeRefs.at(-1)){
   const at=nodeRefs.at(-1),choices=(adj.get(at)??[]).filter(ref=>remaining.has(ref));
   if(choices.length!==1)throw Error('unresolved ring continuation');
   const next=remaining.get(choices[0]);remaining.delete(next.ref);wayRefs.push(next.ref);
   const reverse=next.nodeRefs[0]!==at;
   const ns=reverse?[...next.nodeRefs].reverse():next.nodeRefs;
   const ps=reverse?[...next.coordinates].reverse():next.coordinates;
   if(ns[0]!==at||ps[0][0]!==coordinates.at(-1)[0]||ps[0][1]!==coordinates.at(-1)[1])throw Error('inconsistent member endpoint coordinates');
   for(let i=1;i<ns.length;i++){nodeRefs.push(ns[i]);coordinates.push([...ps[i]]);}
   if(nodeRefs.length>LIMIT)throw Error('ring vertex budget exceeded');
  }
  if(nodeRefs.length<4||new Set(nodeRefs.slice(0,-1)).size!==nodeRefs.length-1||coordinates[0][0]!==coordinates.at(-1)[0]||coordinates[0][1]!==coordinates.at(-1)[1])throw Error('degenerate or self-touching source ring');
  const [lat,lon]=coordinates[0];let area2=0;
  for(let i=1;i+1<coordinates.length;i++)area2+=(coordinates[i][1]-lon)*(coordinates[i+1][0]-lat)-(coordinates[i][0]-lat)*(coordinates[i+1][1]-lon);
  if(!Number.isFinite(area2)||area2===0)throw Error('zero-area source ring');
  rings.push({role,wayRefs,nodeRefs,coordinates});
 }
 return rings;
}

/** Raw member list is retained even when a polygon cannot be admitted.
 * Geometric containment/intersection is checked separately in metric space. */
export function reconstructCivilRelation(sourceId,tags,members){
 const roles=civilRoles(tags),record={id:'r_'+sourceId,sourceType:'relation',sourceId,roles,geometryKind:'incomplete',nodeRefs:[],coordinates:[],tags:copyTags(tags),marking:markingEvidence(tags),relation:{members,rings:[],issue:null}};
 try{
  if(tags.type!=='multipolygon'||!roles.some(r=>r==='island_area'||r==='pavement_area'))throw Error('unsupported relation semantics');
  if(!members.length||members.length>LIMIT)throw Error('invalid relation member count');
  if(members.some(m=>m.type!=='way'||!['outer','inner'].includes(m.role)))throw Error('unsupported member type or role');
  if(new Set(members.map(m=>m.ref)).size!==members.length)throw Error('duplicate relation member');
  const outer=assembleSourceRings(members,'outer'),inner=assembleSourceRings(members,'inner');
  if(!outer.length)throw Error('missing outer ring');
  record.relation.rings=[...outer,...inner];record.geometryKind='multipolygon';
 }catch(e){record.relation.issue=e.message;}
 return record;
}

/** First decode pass selects relations. Second pass retains their member
 * ways including untagged ways; no need to retain all national way refs. */
export function createCivilRelationCollector(){
 const relations=new Map(),needed=new Set(),ways=new Map();
 return {
  onRelation(rawId,members,tags){
   if(tags.type!=='multipolygon'||!civilRoles(tags).some(r=>r==='island_area'||r==='pavement_area'))return;
   const sourceId=id(rawId);if(relations.has(sourceId))throw Error('Duplicate civil relation '+sourceId);
   const refs=members.map(m=>({type:m.type,role:m.role,ref:id(m.ref)}));
   for(const m of refs)if(m.type==='way')needed.add(m.ref);
   if(needed.size>LIMIT)throw Error('Civil relation member budget exceeded');
   relations.set(sourceId,{tags:copyTags(tags),members:refs});
  },
  onWay(rawId,refs,tags,nodeCoords){
   const key=id(rawId);if(!needed.has(key))return;
   if(ways.has(key))throw Error('Duplicate civil relation way '+key);
   ways.set(key,{nodeRefs:refs.map(id),coordinates:refs.map(ref=>nodeCoords.has(ref)?[...nodeCoords.get(ref)]:null),tags:copyTags(tags)});
  },
  records(){return [...relations.keys()].sort(compare).map(key=>{
   const r=relations.get(key);return reconstructCivilRelation(key,r.tags,r.members.map(m=>({...m,...(m.type==='way'?ways.get(m.ref):undefined)})));
  });},
 };
}

/** Every complete outer ring covers its own bbox; do not invent a chord
 * between distant islands. Incomplete members cover known finite runs only. */
export function relationCoverage(record,grid){
 const cells=new Map();
 const add=(coords,kind)=>{for(const [r,c] of sourceCoverageCells(coords,grid,kind))cells.set(r+':'+c,[r,c]);};
 if(record.geometryKind==='multipolygon')for(const ring of record.relation.rings)add(ring.coordinates,'area');
 else for(const m of record.relation.members)if(m.coordinates)add(m.coordinates,'incomplete');
 return [...cells.values()].sort(([a,b],[c,d])=>a-c||b-d);
}

/**
 * File: scripts/narco/siteSourceEvidence.mjs — native architectural and water-area evidence.
 * L1→L2 source capture, no mesh generation, survey, level inference or water
 * stage estimation. Depends on civilSourceCoverage.mjs and siteRingGeometry.mjs. Consumers
 * siteRelationEvidence.mjs, siteSourceValidation.mjs, belizeOsmExtractor.mjs
 * (pending wiring); typed contract src/world/siteSourceEvidence.ts.
 * WGS84 native [lat,lon] coordinates, exact decimal OSM IDs and raw tags.
 * Deterministic, no IO. Missing refs or open outlines remain incomplete;
 * a point/line, wetland or entrance is never promoted into an occupied area.
 * Tests site-source-evidence.mjs; knowledge notes/continuation.md. Staged.
 */
import {sourceCoverageCells} from './civilSourceCoverage.mjs';
import {validSiteRing} from './siteRingGeometry.mjs';
const exists=(tags,key)=>typeof tags[key]==='string'&&tags[key]!==''&&tags[key]!=='no';
export function siteRoles(tags){
 const roles=[];
 if(exists(tags,'building'))roles.push('building_outline');
 if(exists(tags,'building:part'))roles.push('building_part');
 if(Object.hasOwn(tags,'entrance'))roles.push(tags.entrance==='no'?'entrance_restriction':'entrance');
 // Explicit door=no is source evidence of an open passage, not an absent tag.
 if(Object.hasOwn(tags,'door'))roles.push('door');
 if(exists(tags,'indoor'))roles.push('indoor');
 if(tags.highway==='elevator')roles.push('elevator');
 if(tags.highway==='steps')roles.push('stairs');
 if(tags.type==='building')roles.push('building_relation');
 if(tags.type==='level')roles.push('level_relation');
 if(tags.natural==='water'||tags.waterway==='riverbank')roles.push('water_area');
 if(tags.natural==='wetland')roles.push('wetland');
 return roles;
}
export const siteId=id=>{
 if(!Number.isSafeInteger(id)||id<=0)throw RangeError('Unsafe site source ID '+id);
 return String(id);
};
export const sitePoint=p=>{
 if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||Math.abs(p[0])>90||Math.abs(p[1])>180)throw RangeError('Invalid site source coordinate');
 return [...p];
};
export function siteTags(tags){
 if(!tags||typeof tags!=='object'||Array.isArray(tags))throw TypeError('Invalid site tags');
 return Object.fromEntries(Object.entries(tags).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>{
  if(typeof v!=='string')throw TypeError('Non-string site tag '+k);return [k,v];
 }));
}
const areas=new Set(['building_outline','building_part','water_area','wetland']);
/** Rebuild from source fields, also used by semantic validation. Geometry
 * classification validates simple way rings; relation containment is a separate proof. */
export function makeSiteRecord(sourceType,sourceId,tags,nodeRefs,coordinates){
 const roles=siteRoles(tags);
 if(!roles.length)return null;
 if(!['node','way'].includes(sourceType)||!/^[1-9]\d*$/.test(sourceId)||nodeRefs.length!==coordinates.length||nodeRefs.some(ref=>typeof ref!=='string'||!/^[1-9]\d*$/.test(ref)))throw Error('Invalid site source identity');
 const points=coordinates.map(p=>p===null?null:sitePoint(p));
 let geometryKind='incomplete';
 if(sourceType==='node'){
  if(nodeRefs.length!==1||nodeRefs[0]!==sourceId||points[0]===null)throw Error('Invalid site source node');
  geometryKind='point';
 }else if(points.length>=2&&points.every(p=>p!==null)){
  const area=roles.some(r=>areas.has(r))||tags.area==='yes'||['room','area','level'].includes(tags.indoor);
  if(area)geometryKind=tags.area!=='no'&&validSiteRing(nodeRefs,points)?'area':'incomplete';
  else geometryKind='line';
 }
 return {id:(sourceType==='node'?'n_':'w_')+sourceId,sourceType,sourceId,roles,geometryKind,nodeRefs:[...nodeRefs],coordinates:points,tags:siteTags(tags)};
}
export const captureSiteNode=(id,lat,lon,tags)=>siteRoles(tags).length?makeSiteRecord('node',siteId(id),tags,[siteId(id)],[[lat,lon]]):null;
export const captureSiteWay=(id,refs,nodeCoords,tags)=>siteRoles(tags).length?makeSiteRecord('way',siteId(id),tags,refs.map(siteId),refs.map(ref=>nodeCoords.get(ref)??null)):null;
/** Relation area rings and raw member geometry retain independent coverage.
 * Bounding-box coverage of areas is only a storage locator, never wetness. */
export function siteCoverage(record,grid){
 if(record.sourceType!=='relation')return sourceCoverageCells(record.coordinates,grid,record.geometryKind);
 const cells=new Map();
 const add=(coords,kind)=>{for(const [r,c] of sourceCoverageCells(coords,grid,kind))cells.set(r+':'+c,[r,c]);};
 if(record.geometryKind==='multipolygon')for(const ring of record.relation.rings)add(ring.coordinates,'area');
 else for(const m of record.relation.members)if(m.coordinates)add(m.coordinates,'incomplete');
 return [...cells.values()].sort(([a,b],[c,d])=>a-c||b-d);
}

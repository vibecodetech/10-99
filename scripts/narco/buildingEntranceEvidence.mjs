/**
 * File: scripts/narco/buildingEntranceEvidence.mjs — persist shared-node building entrances.
 * L1→L2 extraction; owns no archive or mesh. Depends on sourceLength.mjs;
 * consumers belizeOsmExtractor.mjs, ../validateWorldArtifacts.mjs. Contract
 * src/world/buildingEntranceEvidence.ts. Public rememberBuildingEntrance,
 * buildingEntranceEvidence, validateBuildingEntranceBindings. Native WGS84 degrees, explicit SI dimensions.
 * Preserve exact shared node identity even if entrance is in another chunk.
 * No inferred door/width/height or building association by proximity.
 * Missing tags remain unknown; malformed dimensions retained for rejection.
 * Tests osm-pbf-extraction.mjs; knowledge consolidated-repair-working.md.
 * Status: uncommitted; real PBF regeneration pending.
 */
import {parseSourceLengthMeters} from './sourceLength.mjs';
/** Capture tagged entrance/restriction/door nodes from the first source pass. */
export function rememberBuildingEntrance(index,id,lat,lon,tags){
 if(!Object.hasOwn(tags,'entrance')&&!Object.hasOwn(tags,'door'))return;
 if(!Number.isSafeInteger(id)||id<=0||![lat,lon].every(Number.isFinite))throw Error('Invalid entrance source node');
 const sorted=Object.fromEntries(Object.entries(tags).sort(([a],[b])=>a<b?-1:a>b?1:0));
 index.set(id,{sourceNodeId:String(id),coordinate:[lat,lon],tags:sorted,widthM:parseSourceLengthMeters(tags.width),heightM:parseSourceLengthMeters(tags.height)});
}
/** A closed ring repeats its first node; store that entrance exactly once. */
export function buildingEntranceEvidence(refs,index){
 return [...new Set(refs)].flatMap(id=>index.has(id)?[index.get(id)]:[]);
}

/** Validate the complete embedded inventory against region-wide native site
 * records, including entrances stored in a neighboring chunk. Legacy records
 * without the new field are not asserted to have complete source coverage. */
export function validateBuildingEntranceBindings(buildings,siteSeen){
 const require=(condition,message)=>{if(!condition)throw Error(message);};
 for(const b of buildings){
  if(!Object.hasOwn(b,'mappedEntrances'))continue;
  require(Array.isArray(b.mappedEntrances)&&/^b_[1-9]\d*$/.test(b.id),'Invalid mapped building entrance inventory '+b.id);
  const bytes=siteSeen.get('w_'+b.id.slice(2))?.bytes;
  require(typeof bytes==='string','Missing native building outline '+b.id);
  const outline=JSON.parse(bytes);
  require(outline.sourceType==='way'&&outline.geometryKind==='area'&&outline.roles.includes('building_outline')&&JSON.stringify(outline.coordinates)===JSON.stringify(b.footprint),'Mapped building outline mismatch '+b.id);
  const index=new Map();
  for(const ref of new Set(outline.nodeRefs)){
   const entry=siteSeen.get('n_'+ref);
   if(!entry)continue;
   const record=JSON.parse(entry.bytes);
   if(!Object.hasOwn(record.tags,'entrance')&&!Object.hasOwn(record.tags,'door'))continue;
   const coord=outline.coordinates[outline.nodeRefs.indexOf(ref)];
   require(record.sourceType==='node'&&JSON.stringify(record.coordinates[0])===JSON.stringify(coord),'Mapped entrance coordinate mismatch '+b.id+':'+ref);
   rememberBuildingEntrance(index,Number(ref),coord[0],coord[1],record.tags);
  }
  const expected=buildingEntranceEvidence(outline.nodeRefs.map(Number),index);
  require(JSON.stringify(expected)===JSON.stringify(b.mappedEntrances),'Mapped entrance inventory mismatch '+b.id);
 }
}

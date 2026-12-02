/**
 * File: scripts/narco/reviewedGroundAdmission.mjs — source-bound reviewed ground admission.
 * L2 construction and read-only artifact validation. Depends on node:crypto only.
 * Consumers compileReviewedCivilGround.ts, belizeWorldBuilder.mjs, validateWorldArtifacts.mjs.
 * Public createGroundReviewEntry, attachReviewedGround, validateGroundChunk,
 * assertStagingGroundReviewInventory, groundSha.
 * Exact JSON bytes, SHA-256 source archive/checkpoint identity; WGS84/ASL coordinates.
 * No survey, automatic approval, arbitrary geometry inference, publishing or runtime IO.
 * Only complete self-contained chunk reviews; stale sources, mixed structures,
 * duplicate scopes, malformed assets, or missing coverage fail explicitly before mutation.
 * Runtime replacement independently validates actual legacy coverage and obstacle geometry.
 * Tests civil-reviewed-ground.ts and packed-world integration; notes/continuation.md. Staged.
 */
import {createHash} from 'node:crypto';
export const groundSha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const require=(v,msg)=>{if(!v)throw Error(msg);};
const ids=(v,label)=>{require(Array.isArray(v)&&v.every(x=>typeof x==='string'&&x.trim())&&new Set(v).size===v.length,'Invalid reviewed ground '+label);return [...v].sort();};
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const assetFields=['nativeGroundAssembly','nativeGroundBinding'];
function baseChunk(chunk){return Object.fromEntries(Object.entries(chunk).filter(([k])=>!assetFields.includes(k)));}
/** Bind approved physical geometry to original chunk and both actual source archives. */
export function createGroundReviewEntry(chunk,asset,osmSha256,demSha256){
 require(sha(osmSha256)&&sha(demSha256),'Missing source archive identity');
 require(assetFields.every(k=>!Object.hasOwn(chunk,k)),'Source chunk already has reviewed ground');
 const binding={schema:1,sourceChunkSha256:groundSha(chunk),osmSha256,demSha256,assemblySha256:groundSha(asset)};
 validateEntry(chunk,asset,binding,osmSha256,demSha256);
 return {chunkId:chunk.id,binding,assembly:asset};
}
function validateEntry(chunk,asset,binding,osmSha256,demSha256){
 require(binding?.schema===1&&sha(binding.sourceChunkSha256)&&sha(binding.osmSha256)&&sha(binding.demSha256)&&sha(binding.assemblySha256),'Invalid reviewed ground binding');
 require(binding.osmSha256===osmSha256&&binding.demSha256===demSha256,'Stale reviewed ground source archive');
 require(binding.sourceChunkSha256===groundSha(baseChunk(chunk))&&binding.assemblySha256===groundSha(asset),'Stale or altered reviewed ground asset');
 require(asset?.schema===1&&asset.chunkId===chunk.id&&typeof asset.reviewReference==='string'&&asset.reviewReference.trim()&&typeof asset.markingReviewReference==='string'&&asset.markingReviewReference.trim(),'Missing reviewed ground identity');
 const sourceIds=new Set(ids(asset.sourceIds,'source IDs')),native=new Set((chunk.civilFeatures??[]).map(r=>r.id));
 // Derived refuge cells retain their exact path/island provenance. All
 // constituent source IDs must be present in this exact source chunk.
 require(sourceIds.size>0&&[...sourceIds].every(id=>native.has(id)||id.split('@').length===2&&id.split('@').every(x=>native.has(x))),'Unresolved reviewed ground source ID');
 require(equal(ids(asset.roadIds,'road IDs'),ids(chunk.roads.map(r=>r.id),'chunk road IDs')),'Reviewed ground road ownership mismatch');
 require(Array.isArray(asset.gradeEvidence)&&asset.gradeEvidence.length>0&&asset.gradeEvidence.every(g=>sourceIds.has(g.id)&&['measured','source-derived','estimated'].includes(g.basis)&&typeof g.reference==='string'&&g.reference.trim()),'Missing reviewed ground grade provenance');
 const grades=new Set(ids(asset.gradeEvidence.map(g=>g.id),'grade IDs'));
 ids(asset.junctionKeys,'junction keys');ids(asset.roundaboutIds,'roundabout IDs');
 // Until mixed-structure replacement is integrated, do not publish native
 // ground on such chunks. Monuments and measured geometry still have runtime gates.
 require(!chunk.roads.some(r=>r.bridge)&&!chunk.waterways.length,'Mixed structure ground review is unsupported');
 const b=chunk.bounds;
 require(b&&[b.minLat,b.maxLat,b.minLon,b.maxLon].every(Number.isFinite)&&b.minLat<b.maxLat&&b.minLon<b.maxLon,'Invalid reviewed ground bounds');
 const point=(p,n)=>Array.isArray(p)&&p.length===n&&p.every(Number.isFinite)&&p[0]>b.minLat&&p[0]<b.maxLat&&p[1]>b.minLon&&p[1]<b.maxLon;
 const tri=(t,n)=>Array.isArray(t)&&t.length===3&&t.every(p=>point(p,n));
 const area=t=>{const [a,b,c]=t;return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);};
 const allowed=new Set(['asphalt','unpaved','concreteRoad','curb','redCurb','yellowCurb','turf']);
 const walls=new Set(['curb','redCurb','yellowCurb']);
 require(Array.isArray(asset.tops)&&asset.tops.length>0&&asset.tops.length<=12000&&asset.tops.every(t=>grades.has(t.sourceId)&&['road','sidewalk','median','refuge'].includes(t.role)&&allowed.has(t.material)&&tri(t.triangle,3)&&area(t.triangle)<0),'Invalid reviewed ground tops');
 require(Array.isArray(asset.walls)&&asset.walls.length<=24000&&asset.walls.every(t=>grades.has(t.sourceId)&&walls.has(t.material)&&tri(t.triangle,3)),'Invalid reviewed ground walls');
 require(Array.isArray(asset.removals)&&asset.removals.length<=12000&&asset.removals.every(t=>typeof t.reference==='string'&&t.reference.trim()&&tri(t.triangle,2)&&area(t.triangle)!==0),'Invalid reviewed ground removals');
 require(Array.isArray(asset.markings)&&asset.markings.length<=12000&&asset.markings.every(t=>sourceIds.has(t.sourceId)&&['white','yellow'].includes(t.color)&&tri(t.triangle,3)&&area(t.triangle)<0),'Invalid reviewed ground markings');
}
/** Preflight every reviewed chunk before attaching any. A failed candidate
 * must not partially modify the extracted construction inventory. */
export function attachReviewedGround(chunkMap,bundle,osmSha256,demSha256){
 require(bundle?.schema===1&&Array.isArray(bundle.entries)&&bundle.entries.length>0,'Invalid reviewed ground bundle');
 const pending=[],seen=new Set();
 for(const entry of bundle.entries){
  const chunk=chunkMap.get(entry.chunkId);require(chunk&&!seen.has(entry.chunkId),'Unknown or duplicate reviewed ground chunk '+entry.chunkId);
  require(assetFields.every(k=>!Object.hasOwn(chunk,k)),'Reviewed ground already attached '+entry.chunkId);
  validateEntry(chunk,entry.assembly,entry.binding,osmSha256,demSha256);seen.add(entry.chunkId);pending.push([chunk,structuredClone(entry)]);
 }
 for(const [chunk,entry] of pending){chunk.nativeGroundAssembly=entry.assembly;chunk.nativeGroundBinding=entry.binding;}
 return pending.length;
}
/** Existing artifact checksum verifier also verifies the native admission
 * binding and manifest count, so a rehashed but stale source cannot pass. */
export function validateGroundChunk(chunk,entry,region){
 const has=assetFields.map(k=>Object.hasOwn(chunk,k)),declared=Object.hasOwn(entry,'nativeGroundSha256');
 if(!has.some(Boolean)&&!declared)return;
 require(has.every(Boolean)&&declared&&sha(entry.nativeGroundSha256)&&entry.nativeGroundSha256===groundSha(chunk.nativeGroundAssembly),'Reviewed ground manifest mismatch '+chunk.id);
 validateEntry(chunk,chunk.nativeGroundAssembly,chunk.nativeGroundBinding,region.sourceChecksumSha256,region.demSourceChecksumSha256);
}

/** Once a staging directory contains reviewed native assets, a later build
 * cannot remove/replace them by omission or stale review. Choose a distinct
 * staging root for a changed candidate, keeping previous evidence intact. */
export function assertStagingGroundReviewInventory(previous,chunkMap,osmSha256,demSha256){
 const region=previous?.regions?.find(r=>r.datasetId==='narco-belize-complete-v1');
 require(region&&region.chunks,'Invalid previous staging manifest');
 const old=Object.entries(region.chunks).filter(([,v])=>Object.hasOwn(v,'nativeGroundSha256')).map(([id,v])=>[id,v.nativeGroundSha256]).sort(([a],[b])=>a.localeCompare(b));
 if(!old.length)return;
 const next=[...chunkMap].filter(([,c])=>c.nativeGroundAssembly).map(([id,c])=>[id,groundSha(c.nativeGroundAssembly)]).sort(([a],[b])=>a.localeCompare(b));
 require(equal(old,next)&&region.sourceChecksumSha256===osmSha256&&region.demSourceChecksumSha256===demSha256,'Existing reviewed staging inventory would change; use a new staging directory');
}

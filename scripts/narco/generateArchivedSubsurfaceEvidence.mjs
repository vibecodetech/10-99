/**
 * File: scripts/narco/generateArchivedSubsurfaceEvidence.mjs — exact legacy enclosure migration.
 * L1/L2 offline tool; reads verified catalogue and frozen legacy packs, emits TS to stdout.
 * Depends on surfaceWaterwayOverview.mjs, node:fs/crypto/path; output consumed by
 * src/world/subsurfaceWaterwayPolicy.ts. No writes, network, hydraulic or survey inference.
 * WGS84 degrees, legacy metres; deterministic exact ordered coordinates at legacy precision.
 * Requires known source and catalogue checksums; rejects conflicting archived duplicates.
 * Unmatched or explicitly classified records remain unchanged. Overview keys excluded
 * only if all matching legacy owners are buried. Run validateWorldArtifacts.mjs separately.
 * Tests archived-subsurface-migration.ts; knowledge consolidated-repair-working.md; uncommitted.
 */
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {isBuriedSourceWaterway,waterwayOverviewRecord} from './surfaceWaterwayOverview.mjs';
const [catalogue,region]=process.argv.slice(2);
if(!catalogue||!region)throw Error('Usage: generator catalogueDir legacyRegionDir');
const hash=b=>createHash('sha256').update(b).digest('hex');
const manifestBytes=readFileSync(join(catalogue,'source-manifest.json'));
const manifest=JSON.parse(manifestBytes);
const sourceHash='5e6c50552ec723d74ab07d9690f0a4132a2429845b43460315a617011d5ae839';
if(hash(manifestBytes)!=='43fe2de950cf52bfdc24fc4435d0442037ef2a0da8507b2b9e59d130cad254ce'||manifest.source.sha256!==sourceHash||hash(readFileSync(join(catalogue,manifest.source.relPath)))!==sourceHash)throw Error('Unexpected native source');
const nativeBytes=readFileSync(join(catalogue,manifest.artifacts.waterways.file));
if(hash(nativeBytes)!==manifest.artifacts.waterways.sha256)throw Error('Native waterways checksum mismatch');
const native=new Map(),seenNative=new Set();
for(const line of nativeBytes.toString().trimEnd().split('\n')){
 const w=JSON.parse(line);if(seenNative.has(w.id))throw Error('Duplicate native waterway '+w.id);seenNative.add(w.id);if(isBuriedSourceWaterway(w))native.set(w.id,w);
}
const legacy=new Map();
// Preserve all exact legacy owners, not only nearby witness chunks.
for(const file of readdirSync(join(region,'chunk_packs')).sort()){
 if(!file.endsWith('.json'))continue;
 for(const chunk of Object.values(JSON.parse(readFileSync(join(region,'chunk_packs',file)))))for(const w of chunk.waterways){
  if(legacy.has(w.id)&&JSON.stringify(legacy.get(w.id))!==JSON.stringify(w))throw Error('Conflicting legacy waterway '+w.id);
  legacy.set(w.id,w);
 }
}
const rows={},buried=new Set(),exposed=new Set();
const round=x=>Math.round(x*1e6)/1e6;
// Match complete identity; do not transfer a tag to a changed geometry.
for(const [id,w] of [...legacy].sort(([a],[b])=>a.localeCompare(b,'en'))){
 const n=native.get(id),match=n&&w.kind===n.kind&&w.name===n.name&&!w.enclosure&&!w.widthEvidence&&w.coords.length===n.coords.length&&w.coords.every((p,i)=>p[0]===round(n.coords[i][0])&&p[1]===round(n.coords[i][1]));
 if(match)rows[id]=[w.name,w.kind,w.width,w.coords];
 if(['river','canal'].includes(w.kind)&&w.coords.length>=2)(match||isBuriedSourceWaterway(w)?buried:exposed).add(JSON.stringify(waterwayOverviewRecord(w)));
}
const overview=JSON.parse(readFileSync(join(region,'overview_vectors.json')));
const keys=[...new Set(overview.waterways.map(w=>JSON.stringify({name:w.name,kind:w.kind,coords:w.coords})).filter(k=>buried.has(k)&&!exposed.has(k)))].sort();
if(Object.keys(rows).length!==923)throw Error('Frozen source match count changed');
console.log(`/** Generated exact enclosure evidence: do not edit manually.\n * File: src/world/archivedSubsurfaceEvidenceData.ts. L2 immutable lookup.\n * Generator: scripts/narco/generateArchivedSubsurfaceEvidence.mjs.\n * Consumer: subsurfaceWaterwayPolicy.ts; tests archived-subsurface-migration.ts.\n * Source PBF SHA256 ${sourceHash}; © OpenStreetMap contributors, ODbL.\n * Frozen legacy world; WGS84 degrees and legacy widths in metres; not surveyed.\n * No state, IO, network, geometry or hydraulic inference.\n * Knowledge consolidated-repair-working.md; uncommitted.\n */\nexport type ArchivedSubsurfaceRow=readonly [string,string,number,readonly (readonly [number,number])[]];\nexport const ARCHIVED_SUBSURFACE_ROWS:Readonly<Record<string,ArchivedSubsurfaceRow>>={\n${Object.entries(rows).map(([id,row])=>JSON.stringify(id)+':'+JSON.stringify(row)).join(',\n')}\n};\nexport const ARCHIVED_BURIED_OVERVIEW_KEYS:ReadonlySet<string>=new Set(${JSON.stringify(keys)});`);
console.error('Matched '+Object.keys(rows).length+' archived culverts; '+keys.length+' unambiguous legacy overview signatures');

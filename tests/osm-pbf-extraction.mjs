/**
 * File: tests/osm-pbf-extraction.mjs — full native binary import regression.
 * Engineering fixture; depends on Node assert/fs/os/path/zlib, the actual
 * osmPbfDecoder.mjs, belizeOsmExtractor.mjs, civilSourceValidation.mjs and
 * siteSourceValidation.mjs. Consumer scripts/validateGeometry.mjs.
 * Owns disposable synthetic PBF bytes only. WGS84 degrees and nanodegrees;
 * deterministic; no network, source archive writes, or geographic survey.
 * Verify physical-input precision, native tags, untagged relation members,
 * crossed cells, complete land rings and corrupt/truncated source rejection.
 * Fail on any assertion; unsupported data isn't a successful import.
 * Catalogue dependencies: nativeSourceCatalogue.mjs, validateNativeSourceCatalogue.mjs,
 * sourceArchiveSnapshot.mjs, readNativeConstructionSource.mjs; exact
 * complete/selected round-trip, same-stream byte identity, R135 wrong-cell
 * and displaced-bounds controls; catalogueSpatialMembership.mjs.
 * R145: catalogue-file-race-fixture.mjs intercepts actual descriptor closure;
 * r145-file-admission-audit.md. Require observed substitution.
 * R147 independently retained manifest pin, rehashed substitution rejection,
 * missing/malformed pin and importer receipt checks; r147-catalogue-pin-audit.md.
 * Knowledge world-reconstruction.md; uncommitted, fixture-only validation.
 */
import assert from 'node:assert/strict';
import {replaceAfterDescriptorRead} from './catalogue-file-race-fixture.mjs';
import {readNativeConstructionSource} from '../scripts/narco/readNativeConstructionSource.mjs';
import {mkdtempSync,writeFileSync,rmSync,readFileSync,mkdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildNativeSourceCatalogue,writeNativeSourceCatalogue,SOURCE_FAMILIES} from '../scripts/narco/nativeSourceCatalogue.mjs';
import {validateNativeSourceCatalogue} from '../scripts/narco/validateNativeSourceCatalogue.mjs';
import {storeSourceSnapshot} from '../scripts/narco/sourceArchiveSnapshot.mjs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {deflateSync} from 'node:zlib';
import {decodeOsmPbfFile} from '../scripts/narco/osmPbfDecoder.mjs';
import {extractBelizeOsm} from '../scripts/narco/belizeOsmExtractor.mjs';
import {validateCivilChunkEvidence} from '../scripts/narco/civilSourceValidation.mjs';
import {validateBuildingEntranceBindings} from '../scripts/narco/buildingEntranceEvidence.mjs';
import {validateSiteChunkEvidence} from '../scripts/narco/siteSourceValidation.mjs';

// Minimal independent protobuf encoder; never invoke the production decoder
// to construct expected fixture records. Offsets are signed int64 fields.
const concat=(...parts)=>Buffer.concat(parts);
function v(value){
 let n=BigInt.asUintN(64,BigInt(value)),bytes=[];
 while(n>=128n){bytes.push(Number(n&127n)|128);n>>=7n;}
 bytes.push(Number(n));return Buffer.from(bytes);
}
const zig=n=>{n=BigInt(n);return n>=0n?2n*n:-2n*n-1n;};
const field=(number,n)=>concat(v(number*8),v(n));
const bytes=(number,b)=>concat(v(number*8+2),v(b.length),b);
const packed=(number,ns)=>bytes(number,concat(...ns.map(v)));
const delta=ns=>ns.map((n,i)=>zig(n-(ns[i-1]??0)));
const strings=[''];
const intern=s=>{if(!strings.includes(s))strings.push(s);return strings.indexOf(s);};
const tags=(t,keyField,valField)=>concat(packed(keyField,Object.keys(t).map(intern)),packed(valField,Object.values(t).map(intern)));
// Actual native source precision: 100 nanodegrees, not rounded to 6 decimals.
const lat0=17_500_000_000n,lon0=-88_200_000_000n;
const node=(id,y,x,t={})=>bytes(1,concat(field(1,zig(id)),tags(t,2,3),field(8,zig(y)),field(9,zig(x))));
const way=(id,refs,t={})=>bytes(3,concat(field(1,id),tags(t,2,3),packed(8,delta(refs))));
const relation=(id,members,t)=>bytes(4,concat(field(1,id),tags(t,2,3),packed(8,members.map(m=>intern(m.role))),packed(9,delta(members.map(m=>m.ref))),packed(10,members.map(()=>1))));
const group=concat(
 node(1,100007,100001),node(2,100007,700001), // long canal/road spans cells without a vertex
 node(3,100020,100020,{highway:'crossing','crossing:markings':'zebra','crossing:island':'yes'}),
 node(4,100050,100020),node(5,100050,100050),node(6,100020,100050),
 node(7,100030,100030,{entrance:'main',door:'hinged',width:'1.2 m',height:'2.2 m'}),node(8,100040,100030),node(9,100040,100040),node(10,100030,100040),
 way(101,[1,2],{highway:'secondary',lanes:'2',oneway:'yes',sidewalk:'right',surface:'asphalt','lanes:forward':'2'}),
 way(102,[3,4],{highway:'cycleway',width:'1.7',cycleway:'crossing','crossing:markings':'zebra'}),
 way(103,[1,2],{waterway:'canal',width:'8'}),
 way(104,[3,4,5,6,3],{landuse:'grass'}), // metre-scale area, old ~39 m simplifier collapsed it
 way(105,[3,4,5,6],{natural:'water'}), // unclosed area, retained as incomplete site evidence only
 way(106,[7,8,9,10,7],{building:'yes','building:levels':'2'}),
 way(107,[3,4,5]),way(108,[3,6,5]),way(109,[7,8,9,10,7]),
 relation(201,[{ref:107,role:'outer'},{ref:108,role:'outer'},{ref:109,role:'inner'}],{type:'multipolygon','area:highway':'traffic_island'})
);
const block=concat(bytes(1,concat(...strings.map(s=>bytes(1,Buffer.from(s))))),bytes(2,group),field(17,100),field(19,lat0),field(20,lon0));
function frame(blob){
 const header=concat(bytes(1,Buffer.from('OSMData')),field(3,blob.length));
 const len=Buffer.alloc(4);len.writeUInt32BE(header.length);return concat(len,header,blob);
}
const raw=frame(bytes(1,block)),compressed=frame(concat(field(2,block.length),bytes(3,deflateSync(block))));
const dir=mkdtempSync(join(tmpdir(),'1099-osm-pbf-'));
try{
 const f=join(dir,'test.pbf');
 // Exercise both supported encodings through the production two-pass extractor.
 for(const encoded of [raw,compressed]){
  writeFileSync(f,encoded);const imported=extractBelizeOsm(f),chunks=[...imported.chunkMap.values()];
  const roads=chunks.flatMap(c=>c.roads),road=roads.find(r=>r.id==='w_101');assert.ok(road);
  assert.equal(road.sourceTags['lanes:forward'],'2');assert.equal(road.sidewalk,'right');assert.equal(road.oneway,'yes');
  assert.deepEqual(road.sourceNodeIds,['1','2']);assert.ok(Math.abs(road.coords[0][0]-17.5100007)<1e-10);assert.ok(Math.abs(road.coords[0][1]-(-88.1899999))<1e-10);
  const roadCells=chunks.filter(c=>c.roads.some(r=>r.id==='w_101'));assert.ok(roadCells.length>=3);
  assert.deepEqual(chunks.filter(c=>c.waterways.some(r=>r.id==='rw_103')).map(c=>c.id).sort(),roadCells.map(c=>c.id).sort());
  assert.ok(roads.some(r=>r.id==='w_102'&&r.highway==='cycleway'&&r.width===1.7));
  const civil=chunks.flatMap(c=>c.civilFeatures),island=civil.find(r=>r.id==='r_201');assert.equal(island.geometryKind,'multipolygon');
  assert.deepEqual(island.relation.rings.map(r=>r.role),['outer','inner']);assert.equal(island.relation.members[0].tags&&Object.keys(island.relation.members[0].tags).length,0);
  assert.ok(civil.some(r=>r.id==='n_3'&&r.marking==='marked'));
  const areas=chunks.flatMap(c=>c.naturalAreas);assert.equal(areas.find(a=>a.id==='na_104').coords.length,5);assert.ok(!areas.some(a=>a.id==='na_105'));
  assert.equal(imported.stats.naturalIncompleteAreas,1);assert.ok(chunks.flatMap(c=>c.siteFeatures).some(s=>s.id==='w_105'&&s.geometryKind==='incomplete'));
  const buildings=chunks.flatMap(c=>c.buildings),building=buildings.find(b=>b.id==='b_106');
  assert.equal(building.reportedLevels,2);assert.equal(building.mappedEntrances.length,1);
  assert.equal(building.mappedEntrances[0].sourceNodeId,'7');assert.equal(building.mappedEntrances[0].widthM,1.2);
  assert.equal(building.mappedEntrances[0].heightM,2.2);assert.deepEqual(building.mappedEntrances[0].coordinate,building.footprint[0]);
  const seenCivil=new Map(),seenSite=new Map();for(const c of chunks){validateCivilChunkEvidence(c,{civilFeatures:c.civilFeatures.length},seenCivil);validateSiteChunkEvidence(c,{siteFeatures:c.siteFeatures.length},seenSite);}
  assert.equal(seenCivil.size,imported.stats.civilSourceRecords);assert.equal(seenSite.size,imported.stats.siteSourceRecords);
  validateBuildingEntranceBindings(buildings,seenSite);
  assert.throws(()=>validateBuildingEntranceBindings([{...building,mappedEntrances:[]}],seenSite),/inventory mismatch/);
  const altered=structuredClone(building);altered.mappedEntrances[0].widthM=2.4;
  assert.throws(()=>validateBuildingEntranceBindings([altered],seenSite),/inventory mismatch/);
  // Persist the actual binary extraction as a lossless source catalogue.
  // Both encodings must preserve every record and membership in source order.
  const candidate=join(dir,encoded===raw?'catalogue-raw':'catalogue-zlib');mkdirSync(candidate);
  const snapshot=storeSourceSnapshot(candidate,encoded,'.osm.pbf');
  const manifest=writeNativeSourceCatalogue(candidate,imported,{relPath:snapshot.relPath,sha256:snapshot.sha256,byteSize:snapshot.byteSize});
  const checked=await validateNativeSourceCatalogue(candidate);assert.equal(checked.chunks,chunks.length);
  const manifestPath=join(candidate,'source-manifest.json');
  const manifestOriginal=readFileSync(manifestPath);
  const expectedManifestSha256=createHash('sha256').update(manifestOriginal).digest('hex');
  // A changed, internally consistent side table must not acquire authority
  // merely by rewriting its own manifest. Keep the independent original pin.
  const alteredSearch=join(candidate,manifest.artifacts.search.file);
  const originalSearch=readFileSync(alteredSearch);
  const changedSearch=Buffer.from(JSON.stringify([{id:'unapproved-search'}]));
  const changedManifest=structuredClone(manifest);
  changedManifest.artifacts.search={...changedManifest.artifacts.search,bytes:changedSearch.length,sha256:createHash('sha256').update(changedSearch).digest('hex')};
  try{
   writeFileSync(alteredSearch,changedSearch);writeFileSync(manifestPath,JSON.stringify(changedManifest));
   // Diagnostic validation deliberately makes no external trust assertion.
   const diagnostic=await validateNativeSourceCatalogue(candidate,null);
   assert.deepEqual(diagnostic.extracted.searchEntries,[{id:'unapproved-search'}]);
   await assert.rejects(()=>readNativeConstructionSource(candidate,null,expectedManifestSha256),/manifest identity mismatch/i);
  }finally{writeFileSync(alteredSearch,originalSearch);writeFileSync(manifestPath,manifestOriginal);}
  const restored=await readNativeConstructionSource(candidate,null,expectedManifestSha256);
  assert.equal(restored.osm.sha256,snapshot.sha256);
  assert.deepEqual(restored.extracted.stats,imported.stats);
  assert.deepEqual(restored.extracted.overview,JSON.parse(JSON.stringify(imported.overview)));
  for(const c of chunks)assert.equal(JSON.stringify(restored.extracted.chunkMap.get(c.id)),JSON.stringify(c));
  const chosen=await readNativeConstructionSource(candidate,[chunks[0].id],expectedManifestSha256);
  assert.equal(chosen.extracted.chunkMap.size,1);
  assert.equal(JSON.stringify(chosen.extracted.chunkMap.get(chunks[0].id)),JSON.stringify(chunks[0]));
  await assert.rejects(()=>readNativeConstructionSource(candidate,['unknown'],expectedManifestSha256),/Unknown or duplicate/);
  // No pin, malformed pin and a different valid digest must fail closed.
  await assert.rejects(()=>readNativeConstructionSource(candidate),/Expected catalogue manifest SHA-256/);
  await assert.rejects(()=>readNativeConstructionSource(candidate,null,'not-a-digest'),/Expected catalogue manifest SHA-256/);
  await assert.rejects(()=>readNativeConstructionSource(candidate,null,'0'.repeat(64)),/manifest identity mismatch/i);
  await assert.rejects(()=>readNativeConstructionSource(candidate,[chunks[0].id],'0'.repeat(64)),/manifest identity mismatch/i);
  const index=JSON.parse(readFileSync(join(candidate,'chunks.json'),'utf8'));
  for(const family of SOURCE_FAMILIES){
   const lines=readFileSync(join(candidate,family+'.ndjson'),'utf8').split('\n').filter(Boolean).map(JSON.parse);
   const table=new Map(lines.map(r=>[r.id,r]));assert.equal(table.size,lines.length);
   for(const c of chunks)assert.deepEqual(index[c.id].refs[family].map(id=>table.get(id)),c[family]);
  }
  // Replace the path after the actual verified descriptor closes. Require
  // the race to fire exactly once; the parser must retain the consumed bytes.
  const raceFile=join(candidate,'roads.ndjson');
  const raceOriginal=readFileSync(raceFile);
  const raceRows=raceOriginal.toString('utf8').trimEnd().split('\n').map(JSON.parse);
  raceRows[0].name='Unverified replacement';raceRows[0].sourceTags.name=raceRows[0].name;
  const raceReplacement=Buffer.from(raceRows.map(r=>JSON.stringify(r)).join('\n')+'\n');
  try {
   const snapshotResult=await replaceAfterDescriptorRead(raceFile,raceReplacement,'stream',()=>readNativeConstructionSource(candidate,null,expectedManifestSha256));
   const admitted=[...snapshotResult.extracted.chunkMap.values()].flatMap(c=>c.roads).find(r=>r.id===raceRows[0].id);
   assert.notEqual(admitted.name,'Unverified replacement','Parsed road must belong to the verified byte stream');
   assert.deepEqual(readFileSync(raceFile),raceReplacement);
  } finally {writeFileSync(raceFile,raceOriginal);}
  // JSON side tables must be parsed from the verified resident buffer.
  const searchPath=join(candidate,manifest.artifacts.search.file);
  const searchOriginal=readFileSync(searchPath);
  const searchReplacement=Buffer.from(JSON.stringify([{id:'unverified-search'}]));
  try {
   const snapshotResult=await replaceAfterDescriptorRead(searchPath,searchReplacement,'resident',()=>validateNativeSourceCatalogue(candidate,null));
   assert.deepEqual(snapshotResult.extracted.searchEntries,JSON.parse(searchOriginal.toString('utf8')));
   assert.deepEqual(readFileSync(searchPath),searchReplacement);
  } finally {writeFileSync(searchPath,searchOriginal);}
  // Conflicting records must not collapse to the first copy, even when
  // both copies claim the same source ID.
  const conflict=structuredClone(imported);const pair=roadCells.slice(0,2).map(c=>conflict.chunkMap.get(c.id));
  pair[1].roads=pair[1].roads.map(r=>r.id==='w_101'?{...r,width:r.width+1}:r);
  assert.throws(()=>buildNativeSourceCatalogue(conflict),/Conflicting native source/);
  // A valid hash does not prove derived metadata matches retained raw tags.
  const roadTable=join(candidate,'roads.ndjson');
  const originalTable=readFileSync(roadTable), originalRoadMeta={...manifest.artifacts.roads};
  const corruptedRows=originalTable.toString('utf8').trimEnd().split('\n').map(JSON.parse);
  corruptedRows[0].bridge=!corruptedRows[0].bridge;
  const corruptedTable=Buffer.from(corruptedRows.map(r=>JSON.stringify(r)).join('\n')+'\n');
  writeFileSync(roadTable,corruptedTable);
  manifest.artifacts.roads.sha256=createHash('sha256').update(corruptedTable).digest('hex');
  manifest.artifacts.roads.bytes=corruptedTable.length;
  writeFileSync(join(candidate,'source-manifest.json'),JSON.stringify(manifest));
  await assert.rejects(()=>validateNativeSourceCatalogue(candidate),/semantic mismatch bridge/);
  writeFileSync(roadTable,originalTable);manifest.artifacts.roads=originalRoadMeta;
  writeFileSync(join(candidate,'source-manifest.json'),JSON.stringify(manifest));
  // A writer-owned NDJSON row cannot contain two conflicting semantic keys.
  // Rehash the exact bytes to isolate the parser rather than the hash check.
  const duplicateTable=Buffer.from(originalTable.toString('utf8').replace('"bridge":false','"bridge":true,"bridge":false'));
  assert.notDeepEqual(duplicateTable,originalTable);
  writeFileSync(roadTable,duplicateTable);
  manifest.artifacts.roads={...originalRoadMeta,sha256:createHash('sha256').update(duplicateTable).digest('hex'),bytes:duplicateTable.length};
  writeFileSync(join(candidate,'source-manifest.json'),JSON.stringify(manifest));
  await assert.rejects(()=>validateNativeSourceCatalogue(candidate),/Noncanonical catalogue JSON/);
  writeFileSync(roadTable,originalTable);manifest.artifacts.roads=originalRoadMeta;
  writeFileSync(join(candidate,'source-manifest.json'),JSON.stringify(manifest));
  // Apply the same admission contract to the manifest and JSON side tables,
  // including verification-only calls that never materialize the search index.
  const manifestFile=join(candidate,'source-manifest.json');
  const canonicalManifest=JSON.stringify(manifest);
  writeFileSync(manifestFile,canonicalManifest.replace('"schema":1','"schema":0,"schema":1'));
  await assert.rejects(()=>validateNativeSourceCatalogue(candidate),/Noncanonical catalogue JSON/);
  writeFileSync(manifestFile,canonicalManifest);
  for(const family of ['membership','overview','search']) {
   const meta=manifest.artifacts[family],file=join(candidate,meta.file),original=readFileSync(file);
   // Leading whitespace is not emitted by the canonical writer.
   const invalid=Buffer.concat([Buffer.from(' '),original]);writeFileSync(file,invalid);
   manifest.artifacts[family]={...meta,bytes:invalid.length,sha256:createHash('sha256').update(invalid).digest('hex')};
   writeFileSync(manifestFile,JSON.stringify(manifest));
   await assert.rejects(()=>validateNativeSourceCatalogue(candidate),/Noncanonical catalogue JSON/);
   writeFileSync(file,original);manifest.artifacts[family]=meta;writeFileSync(manifestFile,JSON.stringify(manifest));
  }
  // Move a short cycleway to a distant road cell without changing any IDs,
  // membership totals, or artifact checksums. A spatial catalogue must reject
  // the wrong assignment even when its reference graph is internally complete.
  const moved=structuredClone(index);
  const origin=Object.keys(moved).find(id=>moved[id].refs.roads.includes('w_102'));
  const destination=roadCells.find(c=>c.id!==origin&&!moved[c.id].refs.roads.includes('w_102')).id;
  moved[origin].refs.roads=moved[origin].refs.roads.filter(id=>id!=='w_102');
  moved[destination].refs.roads.push('w_102');
  const memberPath=join(candidate,'chunks.json'),originalMembership=readFileSync(memberPath),originalMemberMeta=manifest.artifacts.membership;
  const movedBytes=Buffer.from(JSON.stringify(moved));writeFileSync(memberPath,movedBytes);
  manifest.artifacts.membership={...originalMemberMeta,bytes:movedBytes.length,sha256:createHash('sha256').update(movedBytes).digest('hex')};
  writeFileSync(manifestFile,JSON.stringify(manifest));
  await assert.rejects(()=>validateNativeSourceCatalogue(candidate,null),/Spatial catalogue membership mismatch/);
  await assert.rejects(()=>validateNativeSourceCatalogue(candidate,[destination]),/Spatial catalogue membership mismatch/);
  // Producer must also reject the same wrong-cell source assignment.
  const misplaced=structuredClone(imported);
  const from=misplaced.chunkMap.get(origin),to=misplaced.chunkMap.get(destination);
  to.roads.push(from.roads.find(r=>r.id==='w_102'));from.roads=from.roads.filter(r=>r.id!=='w_102');
  assert.throws(()=>buildNativeSourceCatalogue(misplaced),/Spatial catalogue membership mismatch/);
  // All exact-coverage families must retain each source-owned cell, even
  // when a missing membership is accompanied by corrected aggregate counts.
  for(const family of ['waterways','civilFeatures','siteFeatures','buildings','naturalAreas']){
   const omitted=structuredClone(index),cell=Object.values(omitted).find(c=>c.refs[family].length);
   assert.ok(cell,`expected fixture family ${family}`);
   const removed=cell.refs[family].pop();
   // For a one-cell feature, move instead of removing so the record remains
   // referenced and only the spatial contract (not the count gate) is tested.
   const other=Object.values(omitted).find(c=>c!==cell&&!c.refs[family].includes(removed));
   if(other){other.refs[family].push(removed);}else{
    // A feature present in every cell can only lose a required membership.
    manifest.memberships[family]--;
   }
   const wrong=Buffer.from(JSON.stringify(omitted));writeFileSync(memberPath,wrong);
   manifest.artifacts.membership={...originalMemberMeta,bytes:wrong.length,sha256:createHash('sha256').update(wrong).digest('hex')};
   writeFileSync(manifestFile,JSON.stringify(manifest));
   await assert.rejects(()=>validateNativeSourceCatalogue(candidate),/Spatial catalogue membership mismatch/);
   if(!other)manifest.memberships[family]++;
  }
  // A named cell cannot silently move its geographical bounding box.
  const displaced=structuredClone(index);displaced[origin].bounds.minLat-=.001;
  const displacedBytes=Buffer.from(JSON.stringify(displaced));writeFileSync(memberPath,displacedBytes);
  manifest.artifacts.membership={...originalMemberMeta,bytes:displacedBytes.length,sha256:createHash('sha256').update(displacedBytes).digest('hex')};
  writeFileSync(manifestFile,JSON.stringify(manifest));
  await assert.rejects(()=>validateNativeSourceCatalogue(candidate),/Spatial catalogue chunk bounds mismatch/);
  const wrongBounds=structuredClone(imported);wrongBounds.chunkMap.get(origin).bounds.minLat-=.001;
  assert.throws(()=>buildNativeSourceCatalogue(wrongBounds),/Spatial catalogue chunk bounds mismatch/);
  writeFileSync(memberPath,originalMembership);manifest.artifacts.membership=originalMemberMeta;writeFileSync(manifestFile,JSON.stringify(manifest));
  // Rehash a deliberately broken membership: semantic validation still fails.
  const changed=Object.values(index).find(c=>c.refs.roads.length);changed.refs.roads[0]='missing-road';
  const invalid=Buffer.from(JSON.stringify(index));writeFileSync(join(candidate,'chunks.json'),invalid);
  manifest.artifacts.membership.sha256=createHash('sha256').update(invalid).digest('hex');manifest.artifacts.membership.bytes=invalid.length;
  writeFileSync(join(candidate,'source-manifest.json'),JSON.stringify(manifest));
  await assert.rejects(()=>validateNativeSourceCatalogue(candidate),/Missing catalogue reference/);

 }
 // Exercise the real offline source CLI in an isolated staging directory.
 writeFileSync(f,raw);const destination=join(dir,'.10-99-staging','candidate');
 const cli=resolve('scripts/narco/importNativeBelizeSource.mjs');
 const run=(out)=>spawnSync(process.execPath,[cli,f,out],{encoding:'utf8'});
 const built=run(destination);assert.equal(built.status,0,built.stdout+built.stderr);
 const stable=readFileSync(join(destination,'source-manifest.json'),'utf8');
 // CLI emits a usable identity receipt, verified independently from its output.
 const receipt=JSON.parse(built.stdout);assert.equal(receipt.manifestSha256,createHash('sha256').update(stable).digest('hex'));
 const pinnedImport=await readNativeConstructionSource(destination,null,receipt.manifestSha256);
 assert.equal(pinnedImport.manifestSha256,receipt.manifestSha256);
 const duplicate=run(destination);assert.notEqual(duplicate.status,0);assert.match(duplicate.stderr,/Candidate already exists/);
 assert.equal(readFileSync(join(destination,'source-manifest.json'),'utf8'),stable);
 writeFileSync(f,raw.subarray(0,-1));const invalidRoot=join(dir,'.10-99-staging','invalid');
 assert.notEqual(run(invalidRoot).status,0);assert.equal(existsSync(invalidRoot),false);
 // No truncated or unsupported archive may appear to be a successful import.
 for(const [invalid,pattern] of [[raw.subarray(0,-1),/truncated PBF blob/],[concat(raw,Buffer.from([0])),/Truncated PBF frame length/],[frame(bytes(4,Buffer.from('unsupported'))),/Unsupported PBF blob compression/],[frame(concat(field(2,block.length+1),bytes(3,deflateSync(block)))),/PBF decompressed size mismatch/]]){
  writeFileSync(f,invalid);assert.throws(()=>decodeOsmPbfFile(f,{}),pattern);
 }
}finally{rmSync(dir,{recursive:true,force:true});}
console.log('Actual PBF decoder/extractor PASS: raw + zlib, signed offsets, native tags/precision, cycleway, cross-cell canals, complete local areas, untagged relation members, architecture, shared entrance identity/dimensions lossless catalogue round-trip, conflict and rehashed membership rejection, canonical manifest/table admission, byte substitution control, wrong-cell producer/full/selected reader, five other exact-coverage families and displaced-bounds producer/reader controls, four corrupt-input controls, 10 pinned admission rejections across both encodings and importer receipt round-trip');

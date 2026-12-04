/**
 * R67 direct staged-catalogue identity and runtime review bootstrap controls.
 * File: tests/terrain-asset-catalogue.ts — catalogue, static stage and session integration regression.
 * Depends on terrainAssetCatalogue.ts, terrainCatalogueSession.ts, terrainStreamingBudget.ts,
 * scripts/stageTerrainCatalogue.mjs and verifyTerrainReleaseStage.mjs, Node fs/http/crypto.
 * Consumer scripts/validateGeometry.mjs. Independent synthetic RHE2/GUG1 encoding, metres/degrees.
 * Validates actual local HTTP and filesystem stage, reviewed identity, two-pack seam, no-data,
 * no fallback, failed admission rollback and resource cleanup. Owns only temporary fixtures.
 * Deterministic data; loopback server closes; no external network, production release or survey.
 * R66 register, operations.md and world-reconstruction.md. Experimental regression.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {createHash} from 'node:crypto';import {createServer} from 'node:http';import {once} from 'node:events';
import {gzipSync} from 'node:zlib';
import {verifyTerrainAssetCatalogue} from '../src/world/terrainAssetCatalogue.ts';
import {fetchTerrainManifestBytes} from '../src/world/terrainHttpRequest.ts';
import {openTerrainCatalogueSession} from '../src/world/terrainCatalogueSession.ts';
import {createTerrainStreamingBudget} from '../src/world/terrainStreamingBudget.ts';
import {stageTerrainCatalogue} from '../scripts/stageTerrainCatalogue.mjs';
import {verifyStagedTerrainAssets,verifyTerrainObjectSet} from '../scripts/verifyTerrainReleaseStage.mjs';

const temp=fs.mkdtempSync(path.join(os.tmpdir(),'terrain-catalogue-')),objects=path.join(temp,'objects'),world=path.join(temp,'world');
fs.mkdirSync(objects);fs.mkdirSync(world);
const sha=(b:Uint8Array)=>createHash('sha256').update(b).digest('hex'),ab=(b:Uint8Array)=>Uint8Array.from(b).buffer;
const encode=(v:unknown)=>Buffer.from(JSON.stringify(v));
const empty={readers:0,reservedCacheBytes:0,activeReads:0,reservedReadBytes:0,activeChunks:0,queuedChunks:0,reservedInFlightBytes:0};
const budget=()=>createTerrainStreamingBudget({maxReaders:3,maxCacheBytes:3*65536,maxActiveReads:4,maxReadBytes:4*65536,maxActiveChunks:1,maxQueuedChunks:4,maxInFlightBytes:2*65536});
/** Construct independent native tiles, one missing corner in the eastern pack. */
function terrain(west:number,id:string){
 const meta={version:2,width:2,height:2,bounds:[0,1,west,west+1],tileCells:16,encoding:'float32-masked-le',maxErrorM:.01,surfaceKind:'DTM',horizontalCrs:'EPSG:4326',verticalDatum:'EPSG:3855',verticalUnit:'m',verticalUnitEvidence:'band-tag',sourceRegistration:'Area',verticalDatumEvidence:'raster-tag',sourceSha256:id.repeat(64),sourceName:'fixture.tif',sourceUri:'fixture:terrain',attribution:'fixture',productId:'test-v1',admission:'research-only'};
 const h=encode(meta),bytes=Buffer.alloc(8+h.length+16);bytes.write('RHE2');bytes.writeUInt32LE(h.length,4);h.copy(bytes,8);
 for(let r=0;r<2;r++)for(let c=0;c<2;c++){const o=8+h.length+4*(r*2+c);if(west===2&&r===1&&c===1)bytes.writeUInt32LE(0x7fc00000,o);else bytes.writeFloatLE(100+10*(1-r)+west+c,o);}
 return {bytes,meta};
}
/** Small complete global grid with constant +5 m undulation including poles. */
function grid(){const b=Buffer.alloc(44+4*8);b.write('GUG1');b.writeDoubleBE(-90,4);b.writeDoubleBE(-180,12);b.writeDoubleBE(180,20);b.writeDoubleBE(90,28);b.writeInt32BE(2,36);b.writeInt32BE(4,40);for(let i=0;i<8;i++)b.writeFloatBE(5,44+4*i);return b;}
/** Independent partition and descriptor producer; no engine encoder used. */
function publish(id:string,bytes:Buffer,details:object){
 const packSha256=sha(bytes),descriptor=encode({version:1,size:bytes.length,chunkBytes:65536,packSha256,chunks:[packSha256]}),manifestSha256=sha(descriptor);
 const folder=path.join(objects,manifestSha256);fs.mkdirSync(folder);fs.writeFileSync(path.join(folder,'manifest.json'),descriptor);fs.writeFileSync(path.join(folder,'0.bin'),bytes);
 return {id,manifestSha256,manifestBytes:descriptor.length,packSha256,packBytes:bytes.length,...details};
}
const a=terrain(0,'a'),b=terrain(2,'b'),g=grid();
const meta=(v:typeof a)=>({kind:'rhe2',sourceSha256:v.meta.sourceSha256,productId:v.meta.productId,surfaceKind:v.meta.surfaceKind,verticalDatum:v.meta.verticalDatum});
const entries=[publish('west',a.bytes,meta(a)),publish('east',b.bytes,meta(b)),publish('geoid',g,{kind:'geoid',review:{verticalDatum:'EPSG:3855',horizontalCrs:'EPSG:4326',unit:'m',direction:'ellipsoid-minus-geoid',gridSha256:sha(g),sourceSha256:'c'.repeat(64),sourceUri:'fixture:grid',attribution:'fixture'}})];
const document={version:1,admission:'research-only',entries},raw=encode(document),expected=sha(raw),file=path.join(temp,'reviewed.json');fs.writeFileSync(file,raw);
const trusted=await verifyTerrainAssetCatalogue(ab(raw),expected);let negative=0,requests=0,rangeHeaders=0,compressedDescriptors=0,mode='valid';
const rejected=async(p:Promise<unknown>,pattern?:RegExp)=>{await assert.rejects(p,pattern);negative++;};
const validate=(d:unknown)=>{const bytes=encode(d);return verifyTerrainAssetCatalogue(ab(bytes),sha(bytes));};
const stagedRoot=path.join(world,'terrain-packs');
const server=createServer((req,res)=>{
 requests++;if(req.headers.range)rangeHeaders++;
 if(req.url==='/narco-world/terrain-packs/catalogue.json'){const coded=gzipSync(fs.readFileSync(path.join(stagedRoot,'catalogue.json')));res.writeHead(200,{'Content-Encoding':'gzip','Content-Length':coded.length});res.end(coded);return;}
 const m=/^\/narco-world\/terrain-packs\/([a-f0-9]{64})\/(manifest\.json|0\.bin)$/.exec(req.url??'');
 if(!m){res.writeHead(404).end();return;}
 let bytes=fs.readFileSync(path.join(stagedRoot,m[1],m[2]));
 if(mode==='corrupt-descriptor'&&m[2]==='manifest.json')bytes[0]^=1;
 if(mode==='corrupt-grid'&&m[1]===entries[2].manifestSha256&&m[2]==='0.bin')bytes[0]^=1;
 if(mode==='stall')return;
 if(mode==='compressed-extra'&&m[2]==='manifest.json')bytes=Buffer.concat([bytes,Buffer.of(0)]);
 if(mode==='compressed-short'&&m[2]==='manifest.json')bytes=bytes.subarray(0,bytes.length-1);
 if(mode==='binary-coded'&&m[2]==='0.bin'){const coded=gzipSync(bytes);res.writeHead(200,{'Content-Encoding':'gzip','Content-Length':coded.length});res.end(coded);return;}
 // Static hosts may content-code complete JSON manifests. Fetch must authenticate
 // the decoded bytes, not compare the compressed wire length to the native extent.
 if(m[2]==='manifest.json'){const coded=gzipSync(bytes);compressedDescriptors++;res.writeHead(200,{'Content-Encoding':'gzip','Content-Length':coded.length});res.end(coded);return;}
 res.writeHead(200,{'Content-Length':bytes.length});res.end(bytes);
});
try{
 assert.equal(await verifyStagedTerrainAssets(world,undefined),null);
 await rejected(verifyStagedTerrainAssets(world,expected),/missing/);
 await rejected(verifyTerrainAssetCatalogue(ab(raw),'0'.repeat(64)),/checksum/);
 for(const d of [{...document,version:2},{...document,admission:'production'},{...document,entries:[]},{...document,entries:[entries[0],entries[0]]},{...document,entries:[{...entries[0],id:'../bad'}]},{...document,entries:[{...entries[0],id:'west\n'}]},{...document,entries:[{...entries[0],manifestSha256:entries[0].manifestSha256+'\n'}]},{...document,entries:[{...entries[0],manifestBytes:0}]},{...document,entries:[{...entries[0],url:'https://external.invalid/'}]},{...document,entries:[{...entries[0],surfaceKind:'bathymetry'}]}])await rejected(validate(d));
 const changed=await validate({...document,entries:[{...entries[0],sourceSha256:'d'.repeat(64)},...entries.slice(1)]});
 await rejected(verifyTerrainObjectSet(objects,changed),/header differs/);
 const staged=await stageTerrainCatalogue(file,expected,objects,world);assert.equal(staged.objects,3);assert.equal(staged.bytes,a.bytes.length+b.bytes.length+g.length);
 assert.deepEqual(await verifyStagedTerrainAssets(world,expected),staged);
 // The public object-set verifier must bind the on-disk catalogue too, not just its filenames.
 const diskCatalogue=path.join(stagedRoot,'catalogue.json');fs.writeFileSync(diskCatalogue,Buffer.from('{}'));
 await rejected(verifyTerrainObjectSet(stagedRoot,trusted,{cataloguePresent:true}),/catalogue checksum/);
 fs.writeFileSync(diskCatalogue,raw);
 await rejected(stageTerrainCatalogue(file,expected,objects,world),/EEXIST/);
 await rejected(verifyStagedTerrainAssets(world,undefined),/SHA256 required/);
 // Tamper, omit, add and link a staged file; none can be accepted by the release gate.
 const block=path.join(stagedRoot,entries[0].manifestSha256,'0.bin'),original=fs.readFileSync(block);
 const altered=Buffer.from(original);altered[altered.length-1]^=1;fs.writeFileSync(block,altered);await rejected(verifyStagedTerrainAssets(world,expected),/checksum/);fs.writeFileSync(block,original);
 fs.unlinkSync(block);await rejected(verifyStagedTerrainAssets(world,expected),/entries/);fs.symlinkSync(path.join(objects,entries[0].manifestSha256,'0.bin'),block);await rejected(verifyStagedTerrainAssets(world,expected),/invalid file/);fs.unlinkSync(block);fs.writeFileSync(block,original);
 fs.writeFileSync(path.join(stagedRoot,'unlisted.bin'),'x');await rejected(verifyStagedTerrainAssets(world,expected),/unexpected entries/);fs.unlinkSync(path.join(stagedRoot,'unlisted.bin'));
 server.listen(0,'127.0.0.1');await once(server,'listening');const address=server.address();assert.ok(address&&typeof address!=='string');const origin=`http://127.0.0.1:${address.port}`;
 const sessionBudget=budget(),opts={budget:sessionBudget,origin,maxCachedChunks:1,maxPendingChunks:1};
 const open=(catalogue=trusted,ids=['west','east'],geoid:string|null='geoid',signal?:AbortSignal)=>openTerrainCatalogueSession(catalogue,ids,geoid,{...opts,signal});
 // Catalogue and selection failures precede network access.
 const before=requests;await rejected(open({...trusted},['west']),/invalid catalogue/);await rejected(open(trusted,['west','west']),/duplicate/);await rejected(open(trusted,['west'],null),/incompatible/);await rejected(open(trusted,['absent']),/unknown/);await rejected(open(trusted,new Array(1)),/invalid terrain selection/);
 await rejected(fetchTerrainManifestBytes(`${origin}/narco-world/terrain-packs/${entries[0].manifestSha256}/0.bin`,1,100,new AbortController().signal),/invalid HTTP request contract/);assert.equal(requests,before);
 const session=await open();assert.equal(session.meta.verticalDatum,'EPSG:4979');assert.equal(session.meta.admission,'research-only');assert.equal(session.meta.sourceVerticalDatum,'EPSG:3855');
 assert.deepEqual(await session.sampleBatch([[1,0],[.5,1.5],[0,3],[2,0]]),[115,111.5,null,null]);
 assert.equal(await session.sample(.5,1.5),111.5);session.close();assert.deepEqual(sessionBudget.stats(),empty);await rejected(session.sample(1,0));
 // Roll back even a partially admitted multi-pack session after integrity or metadata failure.
 mode='corrupt-descriptor';await rejected(open(),/checksum/);assert.deepEqual(sessionBudget.stats(),empty);
 mode='corrupt-grid';await rejected(open(),/checksum/);assert.deepEqual(sessionBudget.stats(),empty);
 for(const [m,pattern] of [['compressed-extra',/oversized/],['compressed-short',/truncated/],['binary-coded',/transformed/]] as const){mode=m;await rejected(open(),pattern);assert.deepEqual(sessionBudget.stats(),empty);}
 mode='valid';await rejected(open(changed),/header differs/);assert.deepEqual(sessionBudget.stats(),empty);
 mode='stall';const abort=new AbortController(),pending=open(trusted,['west'],'geoid',abort.signal);setTimeout(()=>abort.abort(),20);await rejected(pending);assert.deepEqual(sessionBudget.stats(),empty);
 mode='valid';const cancel=new AbortController(),owned=await open(trusted,['west'],'geoid',cancel.signal);cancel.abort();await rejected(owned.sample(1,0));assert.deepEqual(sessionBudget.stats(),empty);
 // Review bootstrap requires an independently supplied parsed config, exact catalogue extent and hash.
 const {parseTerrainReviewConfig,openReviewedTerrainSession,verifyTerrainReviewSelection}=await import('../src/world/terrainReviewSession.ts');
 const config=parseTerrainReviewConfig(JSON.stringify({sha256:expected,bytes:raw.length,terrainIds:['west','east'],geoidId:'geoid'}))!;
 const {verifyTerrainReviewRelease}=await import('../scripts/verifyTerrainReviewRelease.mjs');
 const configText=JSON.stringify(config);
 assert.equal(trusted.byteLength,raw.length);
 assert.throws(()=>verifyTerrainReviewSelection(parseTerrainReviewConfig(JSON.stringify({...config,bytes:raw.length+1}))!,trusted),/trust anchor mismatch/);negative++;
 assert.equal(await verifyTerrainReviewRelease(world,staged,undefined),null);
 assert.equal((await verifyTerrainReviewRelease(world,staged,configText)).authority,'research-only');
 await rejected(verifyTerrainReviewRelease(world,null,configText),/matching verified stage/);
 await rejected(verifyTerrainReviewRelease(world,staged,JSON.stringify({...config,bytes:raw.length+1})),/extent/);
 await rejected(verifyTerrainReviewRelease(world,staged,JSON.stringify({...config,geoidId:null})),/matching terrain and geoid/);
 const review=await openReviewedTerrainSession(config,origin,new AbortController().signal);
 assert.deepEqual(await review.sampleBatch([[.5,1.5],[0,3]]),[111.5,null]);
 assert.deepEqual(await review.sampleReferenceBatch([[.5,1.5],[0,3]]),[{sourceDatum:'EPSG:3855',sourceHeightM:106.5,undulationM:5,ellipsoidHeightM:111.5},null]);
 assert.deepEqual(await review.sampleReference(.5,1.5),{sourceDatum:'EPSG:3855',sourceHeightM:106.5,undulationM:5,ellipsoidHeightM:111.5});
 review.close();await rejected(review.sampleReferenceBatch([[.5,1.5]]));
 const wrong=parseTerrainReviewConfig(JSON.stringify({...config,sha256:'0'.repeat(64)}))!;
 await rejected(openReviewedTerrainSession(wrong,origin,new AbortController().signal),/checksum/);
 await rejected(openReviewedTerrainSession({...config},origin,new AbortController().signal),/Parsed/);
 const dsmRaw=encode({...document,entries:[{...entries[0],surfaceKind:'DSM'},...entries.slice(1)]});
 const dsmConfig=parseTerrainReviewConfig(JSON.stringify({sha256:sha(dsmRaw),bytes:dsmRaw.length,terrainIds:['west'],geoidId:'geoid'}))!;
 const priorRequests=requests;fs.writeFileSync(diskCatalogue,dsmRaw);
 await rejected(openReviewedTerrainSession(dsmConfig,origin,new AbortController().signal),/requires reviewed DTM/);
 assert.equal(requests,priorRequests+1);fs.writeFileSync(diskCatalogue,raw);

 // R73: explicit reviewed research-session selection reaches authenticated
 // mixed-resolution readers and still normalizes via the existing geoid.
 const fineMeta={...a.meta,sourceSha256:'e'.repeat(64),width:3,height:3};
 const fineHeader=encode(fineMeta),fineBytes=Buffer.alloc(8+fineHeader.length+36);
 fineBytes.write('RHE2');fineBytes.writeUInt32LE(fineHeader.length,4);fineHeader.copy(fineBytes,8);
 for(let r=0;r<3;r++)for(let c=0;c<3;c++)fineBytes.writeFloatLE(100+10*(1-r/2)+c/2+(r===1&&c===1?4:0),8+fineHeader.length+4*(r*3+c));
 const fineEntry=publish('fine',fineBytes,{...meta(a),sourceSha256:fineMeta.sourceSha256});
 fs.cpSync(path.join(objects,fineEntry.manifestSha256),path.join(stagedRoot,fineEntry.manifestSha256),{recursive:true});
 const mixedRaw=encode({...document,entries:[...entries,fineEntry]}),mixedTrusted=await verifyTerrainAssetCatalogue(ab(mixedRaw),sha(mixedRaw));
 const mixedPolicy=[[fineMeta.sourceSha256],[a.meta.sourceSha256]];
 const beforeTier=requests;
 await rejected(openTerrainCatalogueSession(mixedTrusted,['west','fine'],'geoid',{...opts,resolutionTiers:[[fineMeta.sourceSha256],[b.meta.sourceSha256]]}),/differs from catalogue/);
 assert.equal(requests,beforeTier);assert.deepEqual(sessionBudget.stats(),empty);
 const mixed=await openTerrainCatalogueSession(mixedTrusted,['west','fine'],'geoid',{...opts,resolutionTiers:mixedPolicy});
 assert.deepEqual(mixed.meta.resolutionTiers,mixedPolicy);assert.deepEqual(mixed.meta.sourceSha256,[a.meta.sourceSha256,fineMeta.sourceSha256].sort());
 assert.deepEqual(await mixed.sampleBatch([[.5,.5],[1,0],[2,0]]),[114.5,115,null]);
 assert.deepEqual(await mixed.sampleReference(.5,.5),{sourceDatum:'EPSG:3855',sourceHeightM:109.5,undulationM:5,ellipsoidHeightM:114.5});
 mixed.close();assert.deepEqual(sessionBudget.stats(),empty);
 assert.equal(rangeHeaders,0);console.log('TERRAIN_ASSET_CATALOGUE_PASS',JSON.stringify({packs:4,objects:4,negative,requests,rangeHeaders,compressedDescriptors,normalizedSeam:111.5,mixedResolutionSession:true,resourceDrain:true}));
}finally{server.closeAllConnections();if(server.listening)await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));fs.rmSync(temp,{recursive:true,force:true});}

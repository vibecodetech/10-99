/**
 * File: tests/civil-reviewed-ground.ts — construction-to-persisted-pack integration fixture.
 * Depends on native source capture, review compiler, admission and exact transformed
 * validateWorldArtifacts.mjs. R147 copies real catalogue option/manifest/byte/JSON
 * and archive-path modules into the disposable builder fixture. R149 adds the
 * extracted sourceArchivePath.mjs to preserve the actual transitive closure.
 * Node assert/fs/crypto/child_process. Consumer geometry
 * runner and local checkpoint. Synthetic WGS84 divided road and island; no Belize
 * survey, full repository build, GPU or owner acceptance. Temporary files only.
 * Positive compile/attach/validate; stale source, rehashed altered bytes, missing
 * review, invalid scope and atomic admission negative controls. Staged.
 */
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync,copyFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {captureCivilWay} from '../scripts/narco/civilSourceEvidence.mjs';
import {createGroundReviewEntry,attachReviewedGround,groundSha,validateGroundChunk} from '../scripts/narco/reviewedGroundAdmission.mjs';
import {compileReviewedCivilGround,type CivilReviewControls} from '../src/planet/civilGroundReviewCompiler.ts';
import {decodeCivilGroundMesh,groundGeo} from '../src/planet/civilGroundAssemblyCodec.ts';
import {civilArea} from '../src/planet/civilFootprintGeometry.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
const chart={lat:17.5,lon:-88.2,my:100000,mx:100000,radiusM:6371008.8};
const bounds={minLat:17.49,maxLat:17.51,minLon:-88.21,maxLon:-88.19};
const coord=(x:number,z:number)=>[chart.lat-z/chart.my,chart.lon+x/chart.mx] as const;
const coords=new Map<number,readonly[number,number]>();let node=0;
function source(id:number,x:number,X:number,kind:string){
 const pts=[[x,0],[x,10],[X,10],[X,0]],refs=pts.map(([a,b])=>{coords.set(++node,coord(a,b));return node;});
 refs.push(refs[0]);return captureCivilWay(id,refs,coords,{'area:highway':kind,surface:kind==='traffic_island'?'grass':'asphalt'});
}
const chunk={id:'bz_r0_c0',bounds,row:0,col:0,roads:[{id:'w_900',bridge:false}],waterways:[],buildings:[],naturalAreas:[],pois:[],civilFeatures:[source(101,0,4,'primary'),source(102,8,12,'primary'),source(103,4,8,'traffic_island')],siteFeatures:[]};
const plane=(originY:number)=>({originY,slopeX:0,slopeZ:0});
const controls:CivilReviewControls={schema:1,chart,bounds,evidenceIds:['w_101','w_102','w_103'],areas:[101,102,103].map(id=>({id:'w_'+id,basis:'estimated',reference:'synthetic fixture grade',material:id===103?'turf':'asphalt',wallMaterial:'curb',plane:plane(id===103?1.16:1),exterior:plane(1)})),refuges:[],meta:{chunkId:chunk.id,reviewReference:'synthetic review only',markingReviewReference:'synthetic complete paint inventory',roadIds:['w_900'],junctionKeys:[],roundaboutIds:[],removals:[],markings:[{sourceId:'w_101',color:'white',triangle:[groundGeo({x:1,z:1,y:1.002},chart),groundGeo({x:1,z:2,y:1.002},chart),groundGeo({x:2,z:2,y:1.002},chart)]}]}};
const original=JSON.stringify(chunk),asset=compileReviewedCivilGround(chunk.civilFeatures,controls);
assert.equal(JSON.stringify(chunk),original);
const mesh=decodeCivilGroundMesh(asset,chart);assert.ok(Math.abs(mesh.tops.reduce((s,t)=>s-civilArea(t.triangle),0)-120)<1e-5);assert.equal(asset.gradeEvidence?.length,3);assert.ok(asset.walls.length>0);
for(const [x,z,y] of [[2,5,1],[6,5,1.16],[10,5,1]]){const p=coord(x,z);const actual=deckTriangleElevation(asset.tops.map(t=>t.triangle),...p);const expected=groundGeo({x,z,y},chart)[2];assert.ok(actual!==null&&Math.abs(actual-expected)<1e-5);}
assert.equal(deckTriangleElevation(asset.tops.map(t=>t.triangle),...coord(14,5)),null);
assert.throws(()=>compileReviewedCivilGround(chunk.civilFeatures,{...controls,areas:controls.areas.slice(1)}),/Incomplete physical/);
assert.throws(()=>compileReviewedCivilGround(chunk.civilFeatures,{...controls,evidenceIds:[...controls.evidenceIds,'w_999']}),/Missing selected source/);
assert.throws(()=>compileReviewedCivilGround(chunk.civilFeatures,{...controls,areas:[...controls.areas,{...controls.areas[0],id:'w_999'}]}),/Unused grade/);
const osm='a'.repeat(64),dem='b'.repeat(64),entry=createGroundReviewEntry(chunk,asset,osm,dem),bundle={schema:1,entries:[entry]};
const target=new Map([[chunk.id,structuredClone(chunk)]]);
assert.throws(()=>attachReviewedGround(target,bundle,osm,'c'.repeat(64)),/Stale reviewed ground source archive/);
assert.equal(JSON.stringify(target.get(chunk.id)),original);
assert.throws(()=>attachReviewedGround(target,{schema:1,entries:[entry,entry]},osm,dem),/duplicate/);
assert.equal(JSON.stringify(target.get(chunk.id)),original);
assert.equal(attachReviewedGround(target,bundle,osm,dem),1);
const payload=target.get(chunk.id)!;
const directory={row:0,col:0,pack:'pack_r0_c0',sha256:groundSha(payload),roads:1,buildings:0,waterways:0,pois:0,civilFeatures:3,siteFeatures:0,nativeGroundSha256:groundSha(asset)};
const region={datasetId:'synthetic',sourceChecksumSha256:osm,demSourceChecksumSha256:dem,artifacts:{basePath:'/narco-world/regions/belize/'},counts:{civilSourceRecords:3,civilIncompleteRecords:0,civilUnlocatedRecords:0,roadPartialWays:0,siteSourceRecords:0,siteIncompleteRecords:0,siteUnlocatedRecords:0,buildingIncompleteOutlines:0},chunks:{[chunk.id]:directory}};
validateGroundChunk(payload,directory,region);
// Exercise the actual transformed packed-world validator, including SHA and
// manifest/source count verification, against files in a disposable root.
const root=mkdtempSync(join(tmpdir(),'1099-ground-review-'));
try{
 const packDir=join(root,'regions/belize/chunk_packs');mkdirSync(packDir,{recursive:true});
 const manifest=join(root,'manifest.json'),pack=join(packDir,'pack_r0_c0.json');
 const write=(p:typeof payload)=>{directory.sha256=groundSha(p);writeFileSync(manifest,JSON.stringify({regions:[region]}));writeFileSync(pack,JSON.stringify({[chunk.id]:p}));};
 const verify=(success:boolean,pattern:RegExp)=>{const r=spawnSync(process.execPath,[resolve('scripts/validateWorldArtifacts.mjs'),'--world-root='+root],{encoding:'utf8'});assert.equal(r.status,success?0:1,r.stdout+r.stderr);assert.match(r.stdout+r.stderr,pattern);};
 write(payload);verify(true,/failures=0/);
 const tampered=structuredClone(payload);tampered.roads[0].id='w_901';write(tampered);verify(false,/Stale or altered reviewed ground asset/);
 write(payload);region.demSourceChecksumSha256='c'.repeat(64);writeFileSync(manifest,JSON.stringify({regions:[region]}));verify(false,/Stale reviewed ground source archive/);region.demSourceChecksumSha256=dem;
 // Run the offline CLI against the same exact evidence/controls, with an
 // exclusive output filename. It cannot overwrite a reviewed candidate.
 const sourceFile=join(root,'source.json'),reviewFile=join(root,'review.json'),output=join(root,'reviewed.json');
 writeFileSync(sourceFile,original);writeFileSync(reviewFile,JSON.stringify(controls));
 const args=['--experimental-transform-types','--disable-warning=ExperimentalWarning',resolve('scripts/narco/compileReviewedCivilGround.ts'),sourceFile,reviewFile,osm,dem,output];
 const cli=spawnSync(process.execPath,args,{encoding:'utf8'});assert.equal(cli.status,0,cli.stdout+cli.stderr);assert.deepEqual(JSON.parse(readFileSync(output,'utf8')),bundle);
 const duplicate=spawnSync(process.execPath,args,{encoding:'utf8'});assert.notEqual(duplicate.status,0);assert.match(duplicate.stderr,/EEXIST/);
 // Run the exact staged world builder with controlled source/decode/bake
 // fixture adapters. These adapters exist only in this temporary directory;
 // this is a genuine builder/manifest/pack integration, not a real PBF import.
 const builderDir=join(root,'fixture-builder');mkdirSync(builderDir);
 // Preserve the real catalogue option and manifest admission dependency closure.
 // Only geographical acquisition/extraction and baking are fixture adapters.
 for(const name of ['belizeWorldBuilder.mjs','reviewedGroundAdmission.mjs','catalogueConstructionOptions.mjs','catalogueManifest.mjs','catalogueArtifactBytes.mjs','catalogueJson.mjs','sourceArchiveSnapshot.mjs','sourceArchivePath.mjs'])copyFileSync(resolve('scripts/narco',name),join(builderDir,name));
 writeFileSync(join(builderDir,'sourceArchive.mjs'),`import {createHash} from 'node:crypto';import {readFileSync} from 'node:fs';
 export const BELIZE_BOUNDS=${JSON.stringify(bounds)};
 export const sha256Buffer=bytes=>createHash('sha256').update(bytes).digest('hex');
 export const sha256File=file=>sha256Buffer(readFileSync(file));
 export async function acquireBelizeSources(){return {osm:{reused:true,byteSize:123,sha256:'${osm}',acquiredAt:'2026-01-01T00:00:00Z',filePath:${JSON.stringify(sourceFile)}},dem:{reusedCount:1,downloadedCount:0,failedCount:0,totalCount:1,tiles:[{}],combinedSha256:'${dem}'}};}`);
 writeFileSync(join(builderDir,'belizeOsmExtractor.mjs'),`import {readFileSync} from 'node:fs';export const CHUNK_DEG=.02;
 export function extractBelizeOsm(file){const chunk=JSON.parse(readFileSync(file,'utf8'));return {chunkMap:new Map([[chunk.id,chunk]]),overview:{settlements:[]},searchEntries:[],stats:{places:0,roads:1,bridges:0,buildings:0,waterways:0,coastlines:0,naturalAreas:0,peaks:0,civilSourceRecords:3,civilIncompleteRecords:0,civilUnlocatedRecords:0,roadPartialWays:0,siteSourceRecords:0,siteIncompleteRecords:0,siteUnlocatedRecords:0,buildingIncompleteOutlines:0}};}`);
 writeFileSync(join(builderDir,'elevationBaker.mjs'),`import {mkdirSync,writeFileSync} from 'node:fs';import {join} from 'node:path';import {sha256Buffer,BELIZE_BOUNDS} from './sourceArchive.mjs';
 export function bakeBelizeElevationAndRasters(tiles,settlements,dir){mkdirSync(dir,{recursive:true});const artifact=file=>{const bytes=Buffer.from('synthetic '+file);writeFileSync(join(dir,file),bytes);return {file,sha256:sha256Buffer(bytes),byteSize:bytes.length,bounds:BELIZE_BOUNDS};};return {nationalGrid:artifact('national.bin'),cityInsetGrid:artifact('city.bin'),bakedRasters:{albedo:artifact('albedo.bin'),relief:artifact('relief.bin')}};}`);
 const builder=join(builderDir,'belizeWorldBuilder.mjs'),staged=join(root,'.10-99-staging/candidate');
 const build=(candidate:string,review:string)=>spawnSync(process.execPath,[builder,'--staging-dir=.10-99-staging/'+candidate,'--native-ground-review='+review],{cwd:root,encoding:'utf8'});
 const built=build('candidate',output);assert.equal(built.status,0,built.stdout+built.stderr);assert.match(built.stdout,/native ground reviews attached: 1/);
 const builtManifest=join(staged,'manifest.json'),manifestBytes=readFileSync(builtManifest,'utf8'),m=JSON.parse(manifestBytes);
 assert.equal(m.regions[0].demSourceChecksumSha256,dem);assert.equal(m.regions[0].chunks[chunk.id].nativeGroundSha256,groundSha(asset));
 const builtVerify=spawnSync(process.execPath,[resolve('scripts/validateWorldArtifacts.mjs'),'--world-root='+staged],{encoding:'utf8'});assert.equal(builtVerify.status,0,builtVerify.stdout+builtVerify.stderr);assert.match(builtVerify.stdout,/6 artifact files, 1 chunk records; failures=0/);
 const rebuilt=build('candidate',output);assert.equal(rebuilt.status,0,rebuilt.stdout+rebuilt.stderr);assert.match(rebuilt.stdout,/Chunks written: 0, skipped \(idempotent\): 1/);assert.equal(readFileSync(builtManifest,'utf8'),manifestBytes);
 const stale=join(root,'stale-review.json'),badBundle=structuredClone(bundle);badBundle.entries[0].binding.demSha256='c'.repeat(64);writeFileSync(stale,JSON.stringify(badBundle));
 const failed=build('stale',stale);assert.notEqual(failed.status,0);assert.match(failed.stderr,/Stale reviewed ground source archive/);assert.equal(existsSync(join(root,'.10-99-staging/stale')),false);
 const omission=spawnSync(process.execPath,[builder,'--staging-dir=.10-99-staging/candidate'],{cwd:root,encoding:'utf8'});assert.notEqual(omission.status,0);assert.match(omission.stderr,/Existing reviewed staging inventory would change/);assert.equal(readFileSync(builtManifest,'utf8'),manifestBytes);
 assert.equal(existsSync(join(root,'public/narco-world')),false);
}finally{rmSync(root,{recursive:true,force:true});}
console.log('Reviewed ground integration PASS: source-to-mesh 120m2, 3 support and 1 absence probes, explicit grades, CLI, atomic attachment, actual patched builder/validator, deterministic rebuild; stale archive and rehashed source rejected');

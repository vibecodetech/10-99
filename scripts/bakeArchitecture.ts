/**
 * File: scripts/bakeArchitecture.ts — offline project architecture publisher.
 * Invoked via node --import tsx scripts/bakeArchitecture.ts LAT LON [--ensure|--verify].
 * R214 verifies exact current context keys and disk packets; --verify is read-only.
 * Consumer scripts/prepareArchitectureArchives.mjs; disk admission architectureArchiveDisk.mjs.
 * Reads verified project chunks, grids and overview. Owns only generated
 * public/architecture files and src/planet/architectureCatalog.ts.
 * Depends on node fs, zlib, crypto, src/planet/{architectureBake,
 * architectureArchive,architectureDemand}.ts and src/world/{narcoHydrology,
 * narcoElevationGrid,worldRegistryTypes}.ts. Consumer architecture.worker.ts.
 * WGS84 degrees, local metres. No spawn or gameplay selection. One context/run.
 * Missing coverage or integrity mismatch throws. Existing disk assets retained.
 * Implemented R211; R214 candidate. tests/architecture-stream.ts,
 * tests/architecture-archive-disk.mjs, r214-release-audit.md, CHANGELOG.md.
 */
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {bakeArchitecture,architectureContextKey,architecturePacketKey} from '../src/planet/architectureBake.ts';
import {readArchitectureCatalogue,readArchitectureBytes,writeImmutablePart} from './architectureArchiveDisk.mjs';
import {encodeArchive,decodeArchive} from '../src/planet/architectureArchive.ts';
import {demandCell,detailMask} from '../src/planet/architectureDemand.ts';
import {parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {NarcoHydrologyIndex} from '../src/world/narcoHydrology.ts';
import type {NarcoWorldManifest,NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

const [rawLat,rawLon,mode,...extra]=process.argv.slice(2);
if(!rawLat?.trim()||!rawLon?.trim()||extra.length||(mode!==undefined&&mode!=='--ensure'&&mode!=='--verify'))
 throw Error('Usage: bakeArchitecture LAT LON [--ensure|--verify]');
const lat=Number(rawLat),lon=Number(rawLon);
const cell=demandCell(lat,lon);
const manifest=JSON.parse(fs.readFileSync('public/narco-world/manifest.json','utf8')) as NarcoWorldManifest;
const region=manifest.regions.find(r=>{
 const b=r.geographicalCoverage.bounds;
 return lat>=b.minLat&&lat<=b.maxLat&&lon>=b.minLon&&lon<=b.maxLon;
});
if(!region)throw Error('No archived region for requested coordinates');
const root='public'+region.artifacts.basePath;
const {bounds,chunkSizeDeg}=region.geographicalCoverage;
const row=Math.floor((lat-bounds.minLat)/chunkSizeDeg),col=Math.floor((lon-bounds.minLon)/chunkSizeDeg);
const chunks:NarcoChunkData[]=[];
const hash=(bytes:string|Uint8Array)=>createHash('sha256').update(bytes).digest('hex');

// Use the same ready-neighborhood order and exact original chunk records.
for(const [id,meta] of Object.entries(region.chunks).sort((a,b)=>a[1].row-b[1].row||a[1].col-b[1].col)){
 if(Math.abs(meta.row-row)>1||Math.abs(meta.col-col)>1)continue;
 const chunk=meta.pack?JSON.parse(fs.readFileSync(root+'chunk_packs/'+meta.pack+'.json','utf8'))[id]:
  JSON.parse(fs.readFileSync(root+'chunks/'+id+'.json','utf8'));
 if(chunk.id!==id||hash(JSON.stringify(chunk))!==meta.sha256)throw Error('Invalid source '+id);
 chunks.push(chunk);
}
if(!chunks.length)throw Error('No active chunks');
function verified(entry:{file:string;sha256:string}){
 const bytes=fs.readFileSync(root+entry.file);
 if(hash(bytes)!==entry.sha256)throw Error('Invalid '+entry.file);
 return bytes;
}
function grid(id:string,entry:{file:string;sha256:string}){
 const data=parseNarcoElevationBinary(id,Uint8Array.from(verified(entry)).buffer);
 if(!data)throw Error('Invalid elevation grid');
 return data;
}
const a=region.artifacts;
const grids={national:grid('belize_national',a.nationalElevation),city:grid('belize_city',a.cityInsetElevation)};
const water=new NarcoHydrologyIndex();
water.ingestOverview(JSON.parse(verified(a.overviewVectors).toString('utf8')));
for(const chunk of chunks)water.ingestChunk(chunk);
const file='src/planet/architectureCatalog.ts';
const {prefix,catalogue:catalog}=readArchitectureCatalogue(file);
const archiveRoot='public/architecture';
// Verification mode has no side effects. Generation creates the immutable directory.
if(mode!=='--verify')fs.mkdirSync(archiveRoot,{recursive:true});

// Content-address each compressed part. Verify a full round trip before
// admitting a packet to the catalog. A failed run leaves the prior index live.
const masks=new Map(chunks.map(c=>[c.id,detailMask(c,cell)]));
const job={chunks,grids,water:water.constructionInputs(),masks};
const sourceKey=await architectureContextKey(job);
const expected=new Set<string>();
for(const chunk of chunks)if(chunk.buildings.length)expected.add(await architecturePacketKey(sourceKey,chunk.id,masks.get(chunk.id)!));
if(!expected.size)throw Error('No building owners in required architecture context');

// Verification derives current keys from actual source bytes, not from a
// previous catalog count. A stale but internally valid catalog is a miss.
let complete=true;
if(mode){
 for(const key of expected){
  const slot=catalog[key];
  if(!slot){complete=false;continue;}
  await decodeArchive(key,slot.checksum,readArchitectureBytes(archiveRoot,key,slot));
 }
}
if(mode&&complete){
 console.log('ARCHITECTURE_CONTEXT_VERIFIED',lat,lon,expected.size);
}else{
 if(mode==='--verify')throw Error('Required architecture context is not baked: '+lat+','+lon);
 // Fresh worker singleton and an explicit immutable writer. Failure leaves
 // the previous catalogue intact; orphaned content-addressed parts are safe.
 const result=await bakeArchitecture(job,async()=>({
  read:async()=>undefined,close:()=>{},
  write:async entry=>{
   if(!expected.has(entry.key))throw Error('Unexpected architecture packet identity');
   const bytes=encodeArchive(entry);
   await decodeArchive(entry.key,entry.checksum,bytes);
   const compressed=gzipSync(bytes,{level:6}),files:string[]=[];
   for(let start=0;start<compressed.length;start+=1200000)
    files.push(writeImmutablePart(archiveRoot,compressed.subarray(start,start+1200000)));
   const slot={files,checksum:entry.checksum,bytes:bytes.length};
   await decodeArchive(entry.key,slot.checksum,readArchitectureBytes(archiveRoot,entry.key,slot));
   catalog[entry.key]=slot;
   console.log(entry.key,bytes.length,compressed.length);
  }
 }));
 if(result.writes!==expected.size||result.packets.size!==expected.size||[...expected].some(key=>!catalog[key]))
  throw Error('Incomplete architecture archive');
 fs.writeFileSync(file+'.tmp',prefix+JSON.stringify(catalog,null,2)+';\n');
 fs.renameSync(file+'.tmp',file);
 console.log('ARCHITECTURE_CONTEXT_BAKED',lat,lon,expected.size);
}

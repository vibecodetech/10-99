/**
 * File: scripts/bakeArchitecture.ts — offline project architecture publisher.
 * Invoked via node --import tsx scripts/bakeArchitecture.ts LAT LON.
 * Reads verified project chunks, grids and overview. Owns only generated
 * public/architecture files and src/planet/architectureCatalog.ts.
 * Depends on node fs, zlib, crypto, src/planet/{architectureBake,
 * architectureArchive,architectureDemand}.ts and src/world/{narcoHydrology,
 * narcoElevationGrid,worldRegistryTypes}.ts. Consumer architecture.worker.ts.
 * WGS84 degrees, local metres. No spawn or gameplay selection. One context/run.
 * Missing coverage or integrity mismatch throws. Existing disk assets retained.
 * Implemented R211. tests/architecture-stream.ts, r211-release-audit.md, CHANGELOG.md.
 */
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {bakeArchitecture} from '../src/planet/architectureBake.ts';
import {encodeArchive,decodeArchive} from '../src/planet/architectureArchive.ts';
import {demandCell,detailMask} from '../src/planet/architectureDemand.ts';
import {parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {NarcoHydrologyIndex} from '../src/world/narcoHydrology.ts';
import type {NarcoWorldManifest,NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

const [lat,lon]=process.argv.slice(2).map(Number);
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
const previous=fs.readFileSync(file,'utf8');
const prefix=previous.slice(0,previous.indexOf('{'));
const catalog=JSON.parse(previous.slice(prefix.length).trim().replace(/;$/,''));
fs.mkdirSync('public/architecture',{recursive:true});

// Content-address each compressed part. Verify a full round trip before
// admitting a packet to the catalog. A failed run leaves the prior index live.
const masks=new Map(chunks.map(c=>[c.id,detailMask(c,cell)]));
const result=await bakeArchitecture({chunks,grids,water:water.constructionInputs(),masks},async()=>({
 read:async()=>undefined,close:()=>{},
 write:async entry=>{
  const bytes=encodeArchive(entry);
  await decodeArchive(entry.key,entry.checksum,bytes);
  const compressed=gzipSync(bytes,{level:6}),files:string[]=[];
  for(let start=0;start<compressed.length;start+=1200000){
   const part=compressed.subarray(start,start+1200000);
   const name=hash(part)+'.bin';
   fs.writeFileSync('public/architecture/'+name,part);
   files.push(name);
  }
  catalog[entry.key]={files,checksum:entry.checksum,bytes:bytes.length};
  console.log(entry.key,bytes.length,compressed.length);
 }
}));
if(!result.writes||result.writes!==result.packets.size)throw Error('Incomplete architecture archive');
fs.writeFileSync(file+'.tmp',prefix+JSON.stringify(catalog,null,2)+';\n');
fs.renameSync(file+'.tmp',file);

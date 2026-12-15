/**
 * File: src/planet/architectureArchive.ts — project-owned construction archive.
 * Binary frame with length-prefixed UTF-8 metadata and ordered Float32 channels.
 * Depends on architectureStore.ts, architectureAsset.ts, architectureCatalog.ts, ../world/narcoIndexedDb.ts.
 * Consumers scripts/bakeArchitecture.ts and architecture.worker.ts. No scene state.
 * Public encodeArchive, decodeArchive and readArchive. Local metres and ASL.
 * Immutable key lookup, independent catalog checksum. Missing key is a normal
 * cache miss. Malformed packets throw before publication. Little-endian hosts.
 * Implemented R211, tests/architecture-stream.ts, r211-release-audit.md, CHANGELOG.md.
 */
import {checkedPacket,type StoredPacket} from './architectureStore.ts';
import type {ArchitecturePacket} from './architectureAsset.ts';
import {sha256HexBrowser} from '../world/narcoIndexedDb.ts';
import catalog from './architectureCatalog.ts';

type Slot={files:string[];checksum:string;bytes:number};
type Layout=Array<[string,Array<[string,number]>|null]>;

// Keep floating point geometry byte-exact. Attribute lengths are bytes.
export function encodeArchive(entry:StoredPacket):Uint8Array{
 const buffers:Uint8Array[]=[];
 const layout:Layout=[];
 for(const [name,mesh] of Object.entries(entry.packet.meshes)){
  if(!mesh){layout.push([name,null]);continue;}
  const attrs:Array<[string,number]>=[];
  for(const [key,array] of Object.entries(mesh)){
   attrs.push([key,array.byteLength]);
   buffers.push(new Uint8Array(array.buffer,array.byteOffset,array.byteLength));
  }
  layout.push([name,attrs]);
 }
 const header=new TextEncoder().encode(JSON.stringify({key:entry.key,layout,records:entry.packet.records}));
 const bytes=new Uint8Array(4+header.length+buffers.reduce((sum,b)=>sum+b.length,0));
 new DataView(bytes.buffer).setUint32(0,header.length,true);
 bytes.set(header,4);
 let offset=4+header.length;
 for(const b of buffers){bytes.set(b,offset);offset+=b.length;}
 return bytes;
}

// The catalog is bundled with the engine. Never trust a checksum supplied
// inside the downloaded packet. Reject missing or extra channel bytes.
export async function decodeArchive(key:string,checksum:string,bytes:Uint8Array):Promise<StoredPacket>{
 const len=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(0,true);
 let offset=4+len;
 if(offset>bytes.length)throw Error('Truncated architecture header');
 const header=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(4,offset))) as
  {key:string;layout:Layout;records:ArchitecturePacket['records']};
 if(header.key!==key)throw Error('Architecture key mismatch');
 const meshes=Object.create(null);
 for(const [name,attrs] of header.layout){
  const mesh=attrs?Object.create(null):null;
  for(const [attr,size] of attrs??[]){
   if(!Number.isSafeInteger(size)||size<=0||size%4||offset+size>bytes.length)
    throw Error('Invalid architecture frame');
   mesh[attr]=new Float32Array(bytes.slice(offset,offset+size).buffer);
   offset+=size;
  }
  meshes[name]=mesh;
 }
 if(offset!==bytes.length)throw Error('Trailing architecture bytes');
 const entry={key,checksum,packet:{meshes,records:header.records}};
 await checkedPacket(key,entry);
 return entry;
}

// Only use catalogued first-party static files. A slow or unavailable origin
// cannot permanently block local construction. No external geographic lookup.
export async function readArchive(key:string):Promise<StoredPacket|undefined>{
 const slot=(catalog as Record<string,Slot>)[key];
 if(!slot)return undefined;
 const signal=AbortSignal.timeout(4500);
 const parts=await Promise.all(slot.files.map(async name=>{
  const response=await fetch('/architecture/'+name,{signal});
  if(!response.ok)throw Error('Architecture HTTP '+response.status);
  // Verify each part against the trusted catalog before decompressing.
  const bytes=await response.arrayBuffer();
  if((await sha256HexBrowser(bytes))+'.bin'!==name)throw Error('Architecture part mismatch');
  return bytes;
 }));
 const stream=new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'));
 const bytes=await new Response(stream).arrayBuffer();
 if(bytes.byteLength!==slot.bytes)throw Error('Architecture size mismatch');
 return decodeArchive(key,slot.checksum,new Uint8Array(bytes));
}

/**
 * File: src/planet/architectureStore.ts — persistent local construction store.
 * Owns one IndexedDB connection per worker job, no GPU or RAM eviction.
 * Depends on architectureAsset.ts, ../world/narcoIndexedDb.ts and Web Crypto.
 * Consumer architectureBake.ts. Public digest, checkedPacket and openArchitectureStore.
 * Binary32 mesh bytes, unprojected local metres and unchanged collision metadata.
 * Content-addressed inputs; checksum detects corruption, not malicious authors.
 * Atomic packet writes. Browser quota, clearing or eviction can remove local
 * copies. Persistence errors propagate to the bake's explicit rebuild path.
 * Implemented R210. tests/architecture-stream.ts, r211-release-audit.md, CHANGELOG.md.
 */
import {sha256HexBrowser} from '../world/narcoIndexedDb.ts';
import {packetBuffers,type ArchitecturePacket} from './architectureAsset.ts';

// The input pipeline accepts finite canonical world JSON. Hash byte arrays
// separately so the vertex arrays never become multi-megabyte JSON strings.
export async function digest(value:unknown):Promise<string>{
 const result=await sha256HexBrowser(new TextEncoder().encode(JSON.stringify(value)).buffer);
 if(!result)throw Error('Architecture integrity requires Web Crypto');
 return result;
}

export type StoredPacket={key:string;checksum:string;packet:ArchitecturePacket};

// Include channel membership in addition to byte hashes. Missing and swapped
// channels must never redirect intact geometry into a different material.
export async function packetChecksum(key:string,packet:ArchitecturePacket){
 const bytes=await Promise.all(packetBuffers(packet).map(sha256HexBrowser));
 if(bytes.some(hash=>!hash))throw Error('Missing architecture digest');
 const layout=Object.entries(packet.meshes).map(([name,m])=>[name,m?Object.keys(m):null]);
 return digest([key,layout,packet.records,bytes]);
}

export async function checkedPacket(key:string,stored:StoredPacket):Promise<ArchitecturePacket>{
 if(stored.key!==key||await packetChecksum(key,stored.packet)!==stored.checksum)
  throw Error('Rejected corrupt architecture packet');
 return stored.packet;
}

export interface ArchitectureStore{
 read:(key:string)=>Promise<StoredPacket|undefined>;
 write:(entry:StoredPacket)=>Promise<void>;
 close:()=>void;
}

// A dedicated database prevents application cache resets from dropping the
// persisted construction layer. Wait for transaction completion, not put success.
export async function openArchitectureStore():Promise<ArchitectureStore>{
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open('10-99-constructed-architecture',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('packets');
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(Error('Architecture storage blocked'));
 });
 db.onversionchange=()=>db.close();
 function transact(key:string,entry?:StoredPacket):Promise<StoredPacket|undefined>{
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('packets',entry?'readwrite':'readonly');
   const store=tx.objectStore('packets');
   const request=entry?store.put(entry,key):store.get(key);
   tx.oncomplete=()=>resolve(entry?undefined:request.result as StoredPacket|undefined);
   tx.onabort=()=>reject(tx.error??Error('Architecture transaction aborted'));
  });
 }
 return {read:key=>transact(key),write:async entry=>{await transact(entry.key,entry);},close:()=>db.close()};
}

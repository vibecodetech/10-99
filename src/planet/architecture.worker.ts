/**
 * File: src/planet/architecture.worker.ts — single-use L3 worker entry.
 * Receives ArchitectureJob and transfers ArchitectureResult to architectureStream.ts.
 * Depends on architectureBake.ts, architectureArchive.ts and architectureAsset.ts. No DOM or game state.
 * Worker-local metre buffers are detached only after storage completes. Errors
 * return a diagnostic to the caller for synchronous recovery. No exports.
 * Implemented R210. tests/architecture-stream.ts, r211-release-audit.md, CHANGELOG.md.
 */
import {readArchive} from './architectureArchive.ts';
import {bakeArchitecture,type ArchitectureJob} from './architectureBake.ts';
import {packetBuffers} from './architectureAsset.ts';

// The host TypeScript project uses the DOM lib. Use just the worker contract
// instead of introducing conflicting Window and WorkerGlobalScope declarations.
const port=self as unknown as {onmessage:(event:MessageEvent<ArchitectureJob>)=>void;
 postMessage:(value:unknown,transfer:ArrayBuffer[])=>void};
port.onmessage=async event=>{
 try{
  const result=await bakeArchitecture(event.data,undefined,readArchive);
  const transfer=[...result.packets.values()].flatMap(packetBuffers);
  port.postMessage({result},transfer);
 }catch(error){port.postMessage({error:String(error)},[]);}
};

/**
 * File: src/world/streaming/ownedBufferLedger.ts — L3 allocation identity accounting.
 * Purpose: measure unique retained CPU backing stores by logical lifecycle owner.
 * Responsibilities: replace owner snapshots, transition phases, release ownership,
 * deduplicate backing stores across owners, retain lifetime observed peak.
 * Non-responsibilities: allocate buffers, schedule jobs, enforce budgets, measure
 * GPU uploads, heap overhead, allocator/GC or persistent assets.
 * Dependencies: ECMAScript ArrayBufferLike, Map, Set. Consumer:
 * ../../planet/narcoChunk3dManager.ts via chunkBufferAccounting.ts (collection).
 * Exports: BufferPhase, OwnedBufferStats, OwnedBufferLedger. Units: bytes.
 * Contract: owner identity is a resource bundle, not a geographical ID; snapshots
 * describe returned fixed-size allocations. Shared stores count once per phase and
 * once globally. Phase subtotals may overlap. Missing owners fail on transition.
 * Synchronous deterministic logical ownership; no IO, callback or source mutation.
 * Failure: invalid/missing ownership raises; does not prove physical reclamation.
 * Tests: tests/owned-buffer-ledger.ts, tests/chunk-replacement-transaction.ts.
 * Knowledge: hierarchical-world-streaming.md, validation.md, CHANGELOG R108 recovery.
 * Status: implemented locally; live hardware verification outstanding.
 */
export type BufferPhase='staged'|'resident'|'retired';
export interface OwnedBufferStats {
 readonly stagedBytes:number;
 readonly residentBytes:number;
 readonly retiredBytes:number;
 readonly uniqueBytes:number;
 readonly peakBytes:number;
 readonly owners:number;
}
interface OwnerRecord {phase:BufferPhase;buffers:Set<ArrayBufferLike>}
export class OwnedBufferLedger<T extends object> {
 private readonly records=new Map<T,OwnerRecord>();
 private current:OwnedBufferStats=Object.freeze({stagedBytes:0,residentBytes:0,retiredBytes:0,uniqueBytes:0,peakBytes:0,owners:0});
 /** Snapshot is replaced atomically; aliases within one owner are deduplicated. */
 set(owner:T,phase:BufferPhase,buffers:Iterable<ArrayBufferLike>):void {
  this.records.set(owner,{phase,buffers:new Set(buffers)});
  this.recount();
 }
 /** Refresh returned allocations without changing the owning lifecycle phase. */
 refresh(owner:T,buffers:Iterable<ArrayBufferLike>):void {
  const record=this.records.get(owner);
  if(!record)throw Error('Missing buffer ledger owner');
  this.set(owner,record.phase,buffers);
 }
 /** Publication changes classification, not backing-store identity. */
 transition(owner:T,phase:BufferPhase):void {
  const record=this.records.get(owner);
  if(!record)throw Error('Missing buffer ledger owner');
  record.phase=phase;this.recount();
 }
 /** Idempotent removal permits failure cleanup before initial registration. */
 release(owner:T):void {if(this.records.delete(owner))this.recount();}
 /** Constant-time immutable developer snapshot; not an every-frame traversal. */
 stats():OwnedBufferStats{return this.current;}
 private recount():void {
  // Multiple views, geometries and lifecycle owners can share one allocation.
  const phases:Record<BufferPhase,Set<ArrayBufferLike>>={staged:new Set(),resident:new Set(),retired:new Set()};
  const all=new Set<ArrayBufferLike>();
  for(const {phase,buffers} of this.records.values())for(const buffer of buffers){phases[phase].add(buffer);all.add(buffer);}
  const bytes=(set:Set<ArrayBufferLike>)=>{let n=0;for(const b of set)n+=b.byteLength;return n;};
  const uniqueBytes=bytes(all);
  this.current=Object.freeze({stagedBytes:bytes(phases.staged),residentBytes:bytes(phases.resident),retiredBytes:bytes(phases.retired),uniqueBytes,peakBytes:Math.max(this.current.peakBytes,uniqueBytes),owners:this.records.size});
 }
}

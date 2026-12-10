/**
 * File: src/world/belcanCarriagewayEvidence.ts — archived approach identity.
 * L2 immutable evidence; depends on worldRegistryTypes.ts; consumers
 * roadMarkingPolicy.ts and chunkRoadBuilder.ts. Tests civil-corridor-integration.ts.
 * WGS84 degrees; deterministic, no IO or source mutation. Source: bz_r90_c57
 * pack_r9_c5.json at cff4e04. Opposite mapped ways support divided inference,
 * not lane count, paint, surveyed width or traffic regulation. Explicit
 * two-way or changed full archived/native geometry invalidate inference. Public archivedBelcanCarriageway.
 * v0.1.103 exact opposing approach pairs consumed by dividerEdgeCells.ts;
 * independent archive coverage gate divider-road-edge-reconstruction.ts.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.103 candidate.
 */
import type {NarcoRoad} from './worldRegistryTypes.ts';
import {matchesReconciledCivilWay} from './reconciledCivilWayEvidence.ts';
const entries=new Set(['w_1157114445','w_1157114446','w_25976988','w_375964432','w_25976981']);
/** Both complete archived and source-verified native geometry are admitted.
 * Explicit contrary traffic evidence wins; no new traffic tags are inferred. */
export function archivedBelcanCarriageway(r:NarcoRoad):boolean{
 if(!entries.has(r.id)||!matchesReconciledCivilWay(r))return false;
 if(r.oneway!==undefined&&!['yes','true','1','-1'].includes(r.oneway.toLowerCase()))return false;
 return r.junction===undefined;
}

/** Opposite archived carriageways at the same Belcan approach. A shared
 * roundabout and actual pavement-edge overlap remain required by the caller. */
export function archivedBelcanOpposingPair(a:NarcoRoad,b:NarcoRoad):boolean{
 if(!archivedBelcanCarriageway(a)||!archivedBelcanCarriageway(b))return false;
 const pair=[a.id,b.id].sort().join(':');
 return pair==='w_1157114445:w_1157114446'||pair==='w_25976981:w_375964432'||pair==='w_25976988:w_375964432';
}

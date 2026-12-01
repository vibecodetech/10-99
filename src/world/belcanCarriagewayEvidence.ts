/**
 * File: src/world/belcanCarriagewayEvidence.ts — archived approach identity.
 * L2 immutable evidence; depends on worldRegistryTypes.ts; consumers
 * roadMarkingPolicy.ts and chunkRoadBuilder.ts. Tests civil-corridor-integration.ts.
 * WGS84 degrees; deterministic, no IO or source mutation. Source: bz_r90_c57
 * pack_r9_c5.json at cff4e04. Opposite mapped ways support divided inference,
 * not lane count, paint, surveyed width or traffic regulation. Explicit
 * two-way or changed endpoints invalidate inference. Public archivedBelcanCarriageway.
 * v0.1.103 exact opposing approach pairs consumed by dividerEdgeCells.ts;
 * independent archive coverage gate divider-road-edge-reconstruction.ts.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.103 candidate.
 */
import type {NarcoRoad} from './worldRegistryTypes.ts';
type Entry=readonly [string,string,string,number,number,number,number,number];
const entries:Readonly<Record<string,Entry>>={
 w_1157114445:['Philip Goldson Highway','primary','concrete',9,17.504405,-88.196605,17.504246,-88.197975],
 w_1157114446:['Philip Goldson Highway','primary','concrete',8,17.504156,-88.197792,17.504128,-88.196581],
 w_25976988:['Freetown Road','secondary','concrete',7,17.504187,-88.196024,17.504287,-88.195103],
 w_375964432:['Freetown Road','secondary','concrete',10,17.504402,-88.195121,17.504419,-88.196121],
 w_25976981:['Freetown Street','secondary','concrete',3,17.504113,-88.19615,17.504187,-88.196024],
};
/** Guard exact archive identities; do not add directional tags. */
export function archivedBelcanCarriageway(r:NarcoRoad):boolean{
 const v=entries[r.id],a=r.coords[0],b=r.coords.at(-1);
 if(!v||r.bridge||r.name!==v[0]||r.highway!==v[1]||r.surface!==v[2]||r.coords.length!==v[3])return false;
 if(r.oneway!==undefined&&!['yes','true','1','-1'].includes(r.oneway.toLowerCase()))return false;
 return a?.[0]===v[4]&&a[1]===v[5]&&b?.[0]===v[6]&&b[1]===v[7];
}

/** Opposite archived carriageways at the same Belcan approach. A shared
 * roundabout and actual pavement-edge overlap remain required by the caller. */
export function archivedBelcanOpposingPair(a:NarcoRoad,b:NarcoRoad):boolean{
 if(!archivedBelcanCarriageway(a)||!archivedBelcanCarriageway(b))return false;
 const pair=[a.id,b.id].sort().join(':');
 return pair==='w_1157114445:w_1157114446'||pair==='w_25976981:w_375964432'||pair==='w_25976988:w_375964432';
}

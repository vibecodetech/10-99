/**
 * File: src/world/albertStreetEvidence.ts
 * Purpose: retain the identified downtown sidewalk and unresolved source conflict identities.
 * Responsibilities: exact-ID evidence lookup for facade clearance and inspector provenance.
 * Non-responsibilities: surveyed geometry, source mutation, wall relocation, collision generation.
 * Layer: L2 evidence overlay; immutable source-specific historical findings, no IO.
 * Depends on: src/world/worldRegistryTypes.ts.
 * Consumers: src/planet/buildingRoadClearance.ts, src/planet/chunkBuildingBuilder.ts,
 * src/planet/chunkRoadBuilder.ts,
 * tests/albert-street-evidence.ts. Public: ALBERT_SIDEWALK_IDS,
 * isAlbertMappedSidewalk, isAlbertContinuousApron, albertSourceConflictNote. Units: source feature IDs.
 * Deterministic; no generalization to other streets. Conflict notes reflect the
 * current legacy pack audit, not a fresh survey or future dataset verification.
 * Failure/limits: unresolved source walls remain; do not hide or clip buildings.
 * Knowledge: .aistudio/knowledge/belize_city_reference_reconstruction/artifacts/research.md;
 * CHANGELOG.md (0.1.9-alpha). Status: evidence-backed diagnostics and provisional protection.
 */
import type {NarcoRoad} from './worldRegistryTypes.ts';

export const ALBERT_SIDEWALK_IDS=['w_1249358023','w_1249370876'] as const;
// Centreline conflicts from the full Albert Street legacy source audit.
const roadConflicts=new Set([
 'b_375420728','b_375420730','b_375420732','b_375420734',
 'b_375421381','b_375422002','b_375422007','b_375422008'
]);
// West mapped sidewalk centreline conflicts within the recorded latitude window.
const walkConflicts=new Set([
 'b_375420728','b_375420730','b_375420731','b_375420732','b_375420734',
 'b_375421379','b_375421380','b_375421381','b_525445213','b_295592937','b_375422001'
]);

/** Protect the exact mapped concrete pedestrian paths, not all generic paths. */
export function isAlbertMappedSidewalk(road:NarcoRoad):boolean{
 return !road.bridge&&road.highway==='footway'&&ALBERT_SIDEWALK_IDS.some(id=>id===road.id);
}

/** Warn without changing raw footprints or asserting that they are ground walls. */
export function albertSourceConflictNote(buildingId:string):string{
 const road=roadConflicts.has(buildingId),walk=walkConflicts.has(buildingId);
 if(!road&&!walk)return '';
 return ' · OPEN legacy Albert '+(road&&walk?'road and sidewalk':road?'road':'sidewalk')+' footprint conflict; not surveyed';
}

/** The identified Albert commercial way has paved pedestrian frontage on both
 * sides. Use continuous lowered crossing aprons, not isolated curb slabs.
 * Only the exact legacy way is eligible; existing bridge/other road rules stay. */
export function isAlbertContinuousApron(road:NarcoRoad):boolean{
 const a=road.coords[0],b=road.coords.at(-1);
 return road.id==='w_30669714'&&road.name==='Albert Street'&&!road.bridge&&road.highway==='secondary'&&
  a?.[0]===17.495117&&a[1]===-88.18724&&b?.[0]===17.490172&&b[1]===-88.18803;
}

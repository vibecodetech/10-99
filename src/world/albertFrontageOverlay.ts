/**
 * File: src/world/albertFrontageOverlay.ts
 * Purpose: apply a reversible, source-guarded provisional Albert frontage envelope.
 * Responsibilities: exact source validation, derived polygon and centroid, provenance.
 * Non-responsibilities: survey accuracy, data acquisition, mesh or collision generation.
 * Layer: L2 reconstruction overlay; immutable input and records, transient resolved copy.
 * Depends on: src/world/albertFrontageOverlayData.ts, src/world/worldRegistryTypes.ts.
 * Consumers: src/planet/chunkBuildingBuilder.ts, src/planet/dividerPhysicalExclusions.ts, tests/albert-frontage-repair.ts,
 * tests/albert-street-evidence.ts. Public: resolveAlbertFrontage.
 * Units: WGS84 degrees, area fractions. Deterministic, no IO.
 * Invariants: no source mutation or translation; newer source geometry is not overwritten.
 * Limits: provisional clipped ground envelope; large area losses need independent measurement.
 * Failure: changed source is returned intact with explicit stale-evidence status.
 * Knowledge: Belize City research.md; CHANGELOG.md (0.1.10-alpha).
 * Status: implemented, owner acceptance pending.
 */
import {ALBERT_FRONTAGE_RECORDS} from './albertFrontageOverlayData.ts';
import type {NarcoBuilding} from './worldRegistryTypes.ts';

const byId=new Map(ALBERT_FRONTAGE_RECORDS.map(r=>[r.id,r]));
type Resolution={building:NarcoBuilding;status:'unchanged'|'corrected'|'stale';note:string};

/** Match every raw vertex in order, so a source update requires re-audit. */
export function resolveAlbertFrontage(source:NarcoBuilding):Resolution{
 const record=byId.get(source.id);
 if(!record)return {building:source,status:'unchanged',note:''};
 if(JSON.stringify(source.footprint)!==JSON.stringify(record.source))
   return {building:source,status:'stale',note:' · Albert provisional overlay NOT applied: source ring changed'};
 // Copy coordinates to prevent consumers from modifying the immutable overlay.
 const footprint=record.corrected.map(([lat,lon]):[number,number]=>[lat,lon]);
 const open=footprint.slice(0,-1);
 const center:[number,number]=[open.reduce((n,p)=>n+p[0],0)/open.length,open.reduce((n,p)=>n+p[1],0)/open.length];
 return {building:{...source,footprint,center},status:'corrected',
   note:' · provisional Albert ground envelope; '+(record.retained*100).toFixed(1)+'% source area retained; wall survey OPEN'};
}

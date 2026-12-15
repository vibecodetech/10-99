/**
 * File: src/dev/terrainDefectReport.ts — immutable developer evidence records.
 * L3 diagnostics; owns a detached snapshot and report schema only. No terrain
 * edits, actor movement, authorization, upload, database or renderer state.
 * Depends on ../types.ts (type-only), ../releaseVersion.ts. Consumed by
 * src/ui/terrainDefectReportPanel.ts; tests/terrain-defect-report.ts.
 * Public captureTerrainEvidence, createTerrainDefectReport, TerrainEvidence,
 * TerrainDefectCategory. WGS84 degrees and legacy-game ASL metres (not survey).
 * Deterministic with explicit timestamps; reject malformed or stale evidence
 * and incomplete proposals. A proposal is never a construction command.
 * R213 candidate. KB terrain-admin-workflow.md; CHANGELOG.md next release.
 */
import type {GeodeticCoord,SurfaceCollisionSample} from '../types.ts';
import {GAME_VERSION} from '../releaseVersion.ts';

export const TERRAIN_DEFECT_CATEGORIES=['elevation','false-water','collision','road-grade','building-ground','other'] as const;
export type TerrainDefectCategory=typeof TERRAIN_DEFECT_CATEGORIES[number];
type EvidenceInput={
 coord:GeodeticCoord;terrainElevationM:number;provenance:string;
 surface?:SurfaceCollisionSample|null;buildingId?:string|null;sampledAtMs:number;
};

// All recorded heights are in the existing game datum. Missing independent
// render/collider probes remain null rather than being manufactured from support.
function finite(value:number,label:string):number{
 if(!Number.isFinite(value))throw RangeError('Invalid '+label);
 return value;
}
function nullable(value:number|null|undefined,label:string):number|null{
 return value==null?null:finite(value,label);
}
function time(value:number):string{
 finite(value,'timestamp');return new Date(value).toISOString();
}
function bounded(value:string,max:number,label:string):string{
 if(typeof value!=='string'||value.length>max)throw RangeError('Invalid '+label);
 return value;
}

export function captureTerrainEvidence(input:EvidenceInput){
 const {coord,surface}=input;
 const lat=finite(coord.latDeg,'latitude'),lon=finite(coord.lonDeg,'longitude');
 if(Math.abs(lat)>90||Math.abs(lon)>180)throw RangeError('Invalid geographic focus');
 return Object.freeze({
  sampledAt:time(input.sampledAtMs),sampledAtMs:input.sampledAtMs,
  focus:Object.freeze({kind:'inspection-focus' as const,latDeg:lat,lonDeg:lon,altMeters:finite(coord.altMeters,'focus altitude')}),
  datum:'legacy-game-asl' as const,
  terrainElevationM:finite(input.terrainElevationM,'terrain elevation'),
  provenance:bounded(input.provenance,512,'provenance'),
  buildingId:input.buildingId==null?null:bounded(input.buildingId,512,'building ID'),
  surface:surface?Object.freeze({
   kind:surface.surfaceKind,roadName:surface.roadName===null?null:bounded(surface.roadName,512,'road name'),
   supportElevationM:finite(surface.elevM,'support elevation'),
   visibleElevationM:nullable(surface.visibleElevM,'visible elevation'),
   colliderElevationM:nullable(surface.colliderElevM,'collider elevation'),
   deltaM:nullable(surface.deltaM,'surface difference'),
   waterSurfaceElevationM:nullable(surface.waterSurfaceElevM,'water stage'),
   widthM:nullable(surface.roadWidthM,'surface width'),hasCollider:surface.hasCollider
  }):null
 });
}
export type TerrainEvidence=ReturnType<typeof captureTerrainEvidence>;
export type TerrainDefectInput={category:TerrainDefectCategory;note:string;proposal?:{deltaM:number;radiusM:number}};

// The report is a user-reviewed observation, not verified survey evidence.
// The bounded local proposal merely describes what the owner wishes to inspect.
export function createTerrainDefectReport(evidence:TerrainEvidence,input:TerrainDefectInput,createdAtMs:number){
 if(!TERRAIN_DEFECT_CATEGORIES.includes(input.category))throw RangeError('Unknown terrain defect category');
 if(createdAtMs<evidence.sampledAtMs)throw RangeError('Report predates capture');
 const note=bounded(input.note,2000,'report note').trim();
 if(!note)throw RangeError('Describe the observed defect');
 let proposal:null|Readonly<{deltaM:number;radiusM:number}>=null;
 if(input.proposal){
  const deltaM=finite(input.proposal.deltaM,'proposed elevation change');
  const radiusM=finite(input.proposal.radiusM,'proposed radius');
  if(deltaM===0||Math.abs(deltaM)>1000||radiusM<=0||radiusM>5000)
   throw RangeError('Proposal must have a nonzero change up to 1000 m and radius 0–5000 m');
  proposal=Object.freeze({deltaM,radiusM});
 }
 return Object.freeze({schema:'10-99-terrain-defect-v1',gameVersion:GAME_VERSION,
  createdAt:time(createdAtMs),status:'owner-observation',category:input.category,note,
  evidence,proposal,authorizesTerrainMutation:false});
}

/**
 * File: src/world/legacyTerrainSupport.ts — shared provisional bed/stage contract.
 * L2/L3 pure surface classification, no source ownership, geometry, collision
 * arbitration, IO or datum conversion. Depends on channelTerrainProfile.ts,
 * narcoHydrology.ts (WaterwayQuery type), types.ts (SurfaceKind/support type).
 * Consumers: geospatial/terrainSampleCore.ts, planet/worldCollisionSystem.ts,
 * vehicle/dumpTruckWorld.ts, character/characterSpawnLocation.ts,
 * character/characterController.ts, planet/terrainTile.ts, planet/microTerrainGeometry.ts,
 * planet/biomeFoliageLayer.ts (R91 habitat depth), world/cameraTerrainMetrics.ts (R93),
 * planet/settlementBuilder.ts (R94 aerial beacon surface anchors),
 * tests/terrain-water-support.ts and tests/terrain-stage-eligibility.ts.
 * Public: classifyLegacyTerrainSupport, isSubmergedSupport, terrainWaterStage, LegacyTerrainSupport.
 * All positive-up SI metres share the existing approximate game ASL datum,
 * NOT EPSG:4979 or a reviewed orthometric datum. No research height admission.
 * Explicit mapped channel stage outranks zero; only the existing unmapped
 * negative-height fallback uses zero. Buried channels cannot own surface water.
 * Deterministic, finite samples only; malformed mapped stage/bed metadata throws.
 * R90 validates sampled stage for all terrain and player presentation;
 * missing stage on positive wet terrain fails explicitly.
 * No hydraulic, tidal, survey or physical mesh acceptance claim. R88/R90 register,
 * geodesy-physics.md, unified-construction.md, CHANGELOG.md. Candidate.
 */
import {channelContainsTerrain,channelWaterAsl,usesRetainedChannelBanks} from './channelTerrainProfile.ts';
import type {WaterwayQuery} from './narcoHydrology.ts';
import type {SurfaceCollisionSample,TerrainSample} from '../types.ts';
export type LegacyTerrainSupport=Readonly<{
 reference:'legacy-game-asl';elevM:number;kind:'terrain'|'river_bed'|'canal_bed'|'water_bed';
 waterSurfaceElevM:number|null;
}>;

/** Classify the final already-carved bed, using the same envelope as carving. */
export function classifyLegacyTerrainSupport(elevM:number,channel:WaterwayQuery|null,urban:boolean):LegacyTerrainSupport{
 if(!Number.isFinite(elevM))throw new RangeError('Nonfinite legacy terrain support');
 const reference='legacy-game-asl' as const;
 if(channel&&!channel.subsurface){
  // A valid mapped stage belongs to this channel, not the global sea plane.
  const {distM,halfWidthM,bedElevM,kind}=channel;
  if(!Number.isFinite(distM)||distM<0||!Number.isFinite(halfWidthM)||halfWidthM<=0||!Number.isFinite(bedElevM)||
     (kind!=='river'&&kind!=='canal'&&kind!=='drain'))throw new RangeError('Invalid legacy channel support');
  const stage=channel.waterSurfaceElevM??channelWaterAsl(kind);
  if(!Number.isFinite(stage)||stage<=bedElevM)throw new RangeError('Invalid legacy channel stage');
  if(channelContainsTerrain(distM,halfWidthM,elevM,usesRetainedChannelBanks(kind,urban))){
   // A mapped bank at or above its stage is not a submerged bed, even below sea level.
   if(elevM>=stage)return {reference,elevM,kind:'terrain',waterSurfaceElevM:null};
   return {reference,elevM,kind:kind==='river'?'river_bed':'canal_bed',waterSurfaceElevM:stage};
  }
 }
 // Retain the existing provisional ocean/unknown-water classification only
 // where the mapped channel has no surface ownership.
 return elevM<0?{reference,elevM,kind:'water_bed',waterSurfaceElevM:0}:
  {reference,elevM,kind:'terrain',waterSurfaceElevM:null};
}

/** A registered deck can still be below local water; its collider kind alone is insufficient. */
export function isSubmergedSupport(sample:Pick<SurfaceCollisionSample,'elevM'|'surfaceKind'|'waterSurfaceElevM'>):boolean{
 if(!Number.isFinite(sample.elevM)||(sample.waterSurfaceElevM!==undefined&&!Number.isFinite(sample.waterSurfaceElevM)))
  throw new RangeError('Invalid physical support elevation or stage');
 return sample.surfaceKind==='river_bed'||sample.surfaceKind==='canal_bed'||sample.surfaceKind==='water_bed'||
  (sample.waterSurfaceElevM!==undefined&&sample.elevM<sample.waterSurfaceElevM);
}

/** Resolve the reviewed legacy presentation stage; dry classification owns no water.
 * Untagged negative wet samples retain the old zero-plane compatibility path.
 * Positive wet samples without a local stage have no defensible fallback.
 */
export function terrainWaterStage(sample:Pick<TerrainSample,'elevationMeters'|'isLand'|'waterSurfaceElevM'>):number|null{
 const {elevationMeters:bed,isLand,waterSurfaceElevM:stage}=sample;
 if(!Number.isFinite(bed)||typeof isLand!=='boolean')throw new RangeError('Invalid terrain bed/classification');
 if(isLand){
  if(stage!==undefined)throw new RangeError('Dry terrain has a water stage');
  return null;
 }
 // Only legacy negative wet samples lacking explicit stage may use sea level.
 const resolved=stage===undefined?(bed<0?0:NaN):stage;
 if(!Number.isFinite(resolved)||resolved<=bed)throw new RangeError('Inconsistent terrain bed/water stage');
 return resolved;
}

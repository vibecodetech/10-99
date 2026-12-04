/**
 * File: src/character/characterSpawnLocation.ts — local spawn search policy.
 * Purpose: find sampled dry or open support at physically bounded distances.
 * Responsibilities: initial support, deterministic finite ring searches,
 * collider preference at the first eligible building-escape ring.
 * Non-responsibilities: streaming readiness, teleport authorization, player
 * mutation, camera, continuous movement or global terrain acquisition.
 * Layer/state: gameplay query; immutable request, result owned by caller.
 * Depends on: src/geodesy/localEnuOffset.ts, src/types.ts,
 * src/geospatial/geospatialPipeline.ts and src/planet/worldCollisionSystem.ts
 * narrow read-only method contracts; world/legacyTerrainSupport.ts.
 * Consumers: src/character/characterController.ts; tests/local-physical-offsets.ts.
 * Public: resolveCharacterSpawnLocation, CharacterSpawnLocation.
 * Units: WGS84 degrees, local ENU metres, existing terrain elevation datum.
 * Invariants: each ring is centered on a fixed starting point; no cumulative
 * drift between samples; explicit-altitude spawn bypasses relocation.
 * Determinism: fixed radius/bearing order, synchronous queries, no state writes.
 * Failure/limits: no valid sampled candidate preserves initial position as
 * existing policy; does not prove all terrain or building exits are safe.
 * R90: validated water stage owns clearance; classified dry support has no
 * absolute altitude minimum. Finite explicit spawn altitude is required.
 * Dry search <=48 m and subsequent building escape <=36 m from their
 * respective centers; these are separate searches, not a global 48 m cap.
 * Tests: tests/local-physical-offsets.ts, tests/terrain-stage-eligibility.ts,
 * existing spawn and browser suites.
 * Knowledge: geodesy-physics.md; CHANGELOG.md v0.1.35-alpha. CI pending.
 */
import {terrainWaterStage} from '../world/legacyTerrainSupport.ts';
import {offsetLocalEnu} from '../geodesy/localEnuOffset.ts';
import type {TerrainSample,GeodeticCoord} from '../types.ts';
import type {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import type {WorldCollisionSystem} from '../planet/worldCollisionSystem.ts';

type TerrainQuery=Pick<GeospatialPipeline,'sampleTerrain'>;
type CollisionQuery=Pick<WorldCollisionSystem,'querySpawnSurface'|'isPointInsideBuilding'>;
export interface CharacterSpawnLocation {
  latDeg:number;
  lonDeg:number;
  sample:TerrainSample;
  surfaceElev:number;
}
interface SpawnCandidate extends CharacterSpawnLocation{hasCollider:boolean;waterStage:number|null}

/** Resolve actual terrain and registered support at a candidate coordinate. */
function sampleCandidate(p:Pick<GeodeticCoord,'latDeg'|'lonDeg'>,pipeline:TerrainQuery,
  collision?:CollisionQuery):SpawnCandidate{
  const sample=pipeline.sampleTerrain(p.latDeg,p.lonDeg,true);
  const waterStage=terrainWaterStage(sample);
  const hit=collision?.querySpawnSurface(p.latDeg,p.lonDeg,sample.elevationMeters);
  const surfaceElev=hit?.elevM??sample.elevationMeters;
  if(!Number.isFinite(surfaceElev))throw new RangeError('Nonfinite spawn support');
  return {latDeg:p.latDeg,lonDeg:p.lonDeg,sample,surfaceElev,waterStage,hasCollider:hit?.hasCollider??false};
}

/** Evaluate all candidates from the original ring center, not the last hit. */
function searchRings(center:CharacterSpawnLocation,radii:readonly number[],bearings:number,
  pipeline:TerrainQuery,collision:CollisionQuery|undefined,
  eligible:(c:SpawnCandidate)=>boolean,preferCollider:boolean):SpawnCandidate|null{
  // Use reference ellipsoid height for short horizontal search radii. Terrain
  // support supplies the actual elevation separately (datum migration open).
  const origin={latDeg:center.latDeg,lonDeg:center.lonDeg,altMeters:0};
  for(const radius of radii){
    let first:SpawnCandidate|null=null;
    for(let k=0;k<bearings;k++){
      const angle=k/bearings*2*Math.PI;
      const point=offsetLocalEnu(origin,Math.cos(angle)*radius,Math.sin(angle)*radius);
      const candidate=sampleCandidate(point,pipeline,collision);
      if(!eligible(candidate))continue;
      if(!preferCollider||candidate.hasCollider)return candidate;
      // Preserve the first usable terrain candidate while looking for
      // registered support on this same ring, without changing the center.
      first??=candidate;
    }
    if(first)return first;
  }
  return null;
}

export function resolveCharacterSpawnLocation(latDeg:number,lonDeg:number,
  pipeline:TerrainQuery,collision?:CollisionQuery,explicitAltMeters?:number):CharacterSpawnLocation{
  // Explicit altitude bypasses the surface search, exactly as the controller's
  // prior spawn contract did; only terrain provenance is sampled.
  if(explicitAltMeters!==undefined){
    if(!Number.isFinite(explicitAltMeters))throw new RangeError('Nonfinite explicit spawn altitude');
    return {latDeg,lonDeg,sample:pipeline.sampleTerrain(latDeg,lonDeg,true),surfaceElev:explicitAltMeters};
  }
  let target=sampleCandidate({latDeg,lonDeg},pipeline,collision);
  // Retain water clearances and ring order, but never invent a sea plane
  // for explicitly dry ground. Registered decks may clear a wet bed.
  const clearsWater=(candidate:SpawnCandidate,margin:number)=>candidate.waterStage===null||candidate.surfaceElev>=candidate.waterStage+margin;
  if(!clearsWater(target,.15)){
    target=searchRings(target,[6,12,20,32,48],12,pipeline,collision,
      candidate=>clearsWater(candidate,.25),false)??target;
  }
  if(collision?.isPointInsideBuilding(target.latDeg,target.lonDeg,target.surfaceElev,.55)){
    target=searchRings(target,[4,8,12,18,26,36],16,pipeline,collision,
      candidate=>clearsWater(candidate,.25)&&
        !collision.isPointInsideBuilding(candidate.latDeg,candidate.lonDeg,candidate.surfaceElev,.55),
      true)??target;
  }
  return target;
}

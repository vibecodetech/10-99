/**
 * File: src/planet/chunkRoadOwnership.ts — deterministic whole-way emission ownership.
 * Purpose: select the resident chunk with the strongest exact endpoint bridge context.
 * Responsibilities: one owner per source way, stable ordering, no source mutations.
 * Non-responsibilities: GPU allocation, elevation sampling or source coordinate changes.
 * Layer: L3 residency planning; no persistent state.
 * Depends on: ../world/worldRegistryTypes.ts (type). Consumer: narcoChunk3dManager.ts.
 * Public surface: assignRoadOwners. Units: WGS84 source degrees, exact six-decimal keys.
 * Contract: prefer co-resident connected bridges over an arbitrary lexical chunk;
 * preserve lexical tie-break and handoff if no matching context is resident.
 * Limits: does not reconcile all cross-chunk intersections or survey grades.
 * Tests: tests/road-ownership.ts, tests/road-geometry-ownership.ts,
 * tests/north-front-real-crossing.ts. Knowledge: recording-audit-register.md.
 * Status: implemented; full traversal and deployment validation pending.
 */
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
import {quantizeCoordKey} from './chunkCorridorTypes.ts';
import {isIntegratedSwingWalkway} from './swingBridgeAssembly.ts';

export function assignRoadOwners(chunks: readonly NarcoChunkData[]): Map<string,string>{
  const owners=new Map<string,string>(),scores=new Map<string,number>();
  for(const chunk of [...chunks].sort((a,b)=>a.id.localeCompare(b.id))){
    // A connected bridge and its approach should use one local reconstruction context.
    const bridgeEnds=new Map<string,Set<string>>();
    for(const road of chunk.roads){
      if(!road.bridge||road.coords.length<2||isIntegratedSwingWalkway(road))continue;
      for(const point of [road.coords[0],road.coords[road.coords.length-1]]){
        const key=quantizeCoordKey(...point);
        const ids=bridgeEnds.get(key)??new Set<string>();ids.add(road.id);bridgeEnds.set(key,ids);
      }
    }
    for(const road of chunk.roads){
      let score=0;
      // Only actual endpoint matches contribute; nearby parallel roads are not joins.
      if(!road.bridge&&road.coords.length>=2){
        const connected=new Set<string>();
        for(const point of [road.coords[0],road.coords[road.coords.length-1]]){
          for(const id of bridgeEnds.get(quantizeCoordKey(...point))??[])connected.add(id);
        }
        score=connected.size;
      }
      if(score>(scores.get(road.id)??-Infinity)){scores.set(road.id,score);owners.set(road.id,chunk.id);}
    }
  }
  return owners;
}

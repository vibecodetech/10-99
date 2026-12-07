/**
 * File: src/planet/microTerrainGeometry.ts — local terrain mesh writer.
 * Purpose: rebuild sampled WGS84 terrain vertices on a stable physical grid.
 * Responsibilities: sample each immutable grid position, seat terrain beneath
 * registered infrastructure, emit positions/colors/normals/bounds.
 * Non-responsibilities: chart selection, shader masks, terrain persistence,
 * terrain datum conversion, collision construction or scheduling.
 * Layer/state: L3; mutates caller-owned BufferGeometry only.
 * Depends on: localTerrainFrame.ts, microTerrainMeshTransaction.ts, three BufferGeometry, src/types.ts, world/legacyTerrainSupport.ts.
 * Consumers: localEnvironment.ts; tests/local-terrain-scale.ts, tests/micro-terrain-transaction.ts.
 * R96: return the completed per-vertex dry classification for resident physical
 * triangle admission; no partial classification escapes a failed mesh transaction.
 * Public: rebuildMicroTerrainGeometry. Units: metres, degrees, RGB.
 * Contract: aMicroXZ remains immutable; no cumulative projection; raw
 * wet beds retained regardless of height sign; dry terrain can be seated below
 * zero. Explicit stage must agree with bed and land classification. Untagged
 * negative wet samples retain the legacy zero-stage compatibility path;
 * positive wet samples without stage reject; no datum promotion.
 * Determinism: fixed grid and callbacks yield same positions/colors.
 * R86: stage every sampled position/color, normal and bound before publication.
 * Failure: malformed grid, callback failure or nonfinite vertex leaves resident mesh unchanged.
 * Tests: tests/local-terrain-scale.ts; knowledge planetary-continuity.md,
 * geodesy-physics.md; CHANGELOG.md; R86/R89 registers; tests/micro-terrain-seating.ts. Candidate.
 */
import type {BufferGeometry} from 'three';
import type {TerrainSample} from '../types.ts';
import {terrainWaterStage} from '../world/legacyTerrainSupport.ts';
import {LocalTerrainFrame} from './localTerrainFrame.ts';
import {writeMicroTerrainTransaction} from './microTerrainMeshTransaction.ts';

export function rebuildMicroTerrainGeometry(geometry:BufferGeometry,frame:LocalTerrainFrame,
 sampleTerrain:(lat:number,lon:number)=>TerrainSample,
 supportElevation?:(lat:number,lon:number)=>number|null):Uint8Array{
 // This detached classification is returned only after mesh publication succeeds.
 let dry=new Uint8Array(0);
 writeMicroTerrainTransaction(geometry,(grid,pos,col)=>{
  // The transaction has already enforced the immutable grid's vertex budget.
  dry=new Uint8Array(grid.length/2);
  const projected={x:0,y:0,z:0};
  for(let i=0;i<grid.length/2;i++){
   // Both terrain sampling and visible output use the same physical chart.
   const coord=frame.coordinate(grid[i*2],grid[i*2+1]);
   const sample=sampleTerrain(coord.latDeg,coord.lonDeg);
   let elev=sample.elevationMeters;
   // Validate the same bed/stage contract used by coarse terrain and players.
   const stage=terrainWaterStage(sample);
   dry[i]=stage===null?1:0;
   if(supportElevation&&stage===null){
    const support=supportElevation(coord.latDeg,coord.lonDeg);
    if(support!==null){
     if(!Number.isFinite(support))throw new Error('Nonfinite infrastructure support');
     // Preserve the existing 8 cm visual seating policy, not a terrain datum change.
     elev=Math.min(elev,support-.08);
    }
   }
   frame.point(coord.latDeg,coord.lonDeg,elev,projected);
   pos[i*3]=projected.x;pos[i*3+1]=projected.y;pos[i*3+2]=projected.z;
   col[i*3]=sample.colorR;col[i*3+1]=sample.colorG;col[i*3+2]=sample.colorB;
  }
 });
 return dry;
}

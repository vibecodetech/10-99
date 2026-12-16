/**
 * R246 label 3 marks dry retained contact for terrainBoundaryMesh.ts refinement; still dry in the physical byte classification. Roads retain seating precedence.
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
 * R222 exports terrainVertex and TerrainVertex to localEnvironment.ts and
 * terrainBoundaryMesh.ts. Optional labels are private staging scratch only.
 * See tests/local-terrain-surface.ts, artifacts/r222-terrain-audit.md.
 * Public: rebuildMicroTerrainGeometry. Units: metres, degrees, RGB.
 * Contract: aMicroXZ remains immutable; no cumulative projection; raw
 * wet beds retained regardless of height sign; dry terrain can be seated below
 * zero. Explicit stage must agree with bed and land classification. Untagged
 * negative wet samples retain the legacy zero-stage compatibility path;
 * positive wet samples without stage reject; no datum promotion.
 * R234: forward immutable chart coordinates to both base and refinement probes
 * for exact local canal mask admission; ordinary two-argument samplers remain valid.
 * Tests micro-terrain-seating.ts; r234-audit.md, CHANGELOG.md.
 * R235 PatchSample marker preserves masked constructed grade during seating;
 * consumer localEnvironment.ts. tests/micro-terrain-seating.ts, r235-audit.md.
 * Determinism: fixed grid and callbacks yield same positions/colors.
 * R86: stage every sampled position/color, normal and bound before publication.
 * Failure: malformed grid, callback failure or nonfinite vertex leaves resident mesh unchanged.
 * Tests: tests/local-terrain-scale.ts; knowledge planetary-continuity.md,
 * geodesy-physics.md; CHANGELOG.md; R86/R89 registers; tests/micro-terrain-seating.ts. Candidate.
 * R237 integration and dependencies in artifacts/r237-audit.md and CHANGELOG.md.
 */
import type {BufferGeometry} from 'three';
import type {TerrainSample} from '../types.ts';
import {terrainWaterStage} from '../world/legacyTerrainSupport.ts';
import {LocalTerrainFrame} from './localTerrainFrame.ts';
import {writeMicroTerrainTransaction} from './microTerrainMeshTransaction.ts';

type PatchSample=TerrainSample & {terrainCutout?:true;retainedBank?:true};
export type TerrainVertex={lat:number;lon:number;elev:number;r:number;g:number;b:number;label:0|1|2|3};
/** Shared source and seating policy for original and boundary probes. The
 * label distinguishes wet beds, natural land and lowered infrastructure. */
export function terrainVertex(frame:LocalTerrainFrame,x:number,z:number,
 sampleTerrain:(lat:number,lon:number,x:number,z:number)=>PatchSample,
 supportElevation?: (lat:number,lon:number)=>number|null):TerrainVertex{
 const {latDeg:lat,lonDeg:lon}=frame.coordinate(x,z);
 // Use the same immutable chart as the fragment mask, not a second projection.
 const sample=sampleTerrain(lat,lon,x,z);
 const wet=terrainWaterStage(sample)!==null;
 let elev=sample.elevationMeters;
 // Wet beds remain unmodified. Apply the established 8 cm seating offset
 // only when an actual support surface would otherwise intersect dry ground.
 // A hidden grade-controlled vertex is not a road seating target. Its
 // independent fragment mask still governs rendered and physical admission.
 if(!wet&&!sample.terrainCutout&&supportElevation){
  const support=supportElevation(lat,lon);
  if(support!==null){
   if(!Number.isFinite(support))throw Error('Nonfinite infrastructure support');
   elev=Math.min(elev,support-.08);
  }
 }
 return {lat,lon,elev,r:sample.colorR,g:sample.colorG,b:sample.colorB,
  label:wet?0:elev<sample.elevationMeters?2:sample.retainedBank?3:1};
}

export function rebuildMicroTerrainGeometry(geometry:BufferGeometry,frame:LocalTerrainFrame,
 sampleTerrain:(lat:number,lon:number,x:number,z:number)=>PatchSample,
 supportElevation?:(lat:number,lon:number)=>number|null,labels?:Uint8Array):Uint8Array{
 // This detached classification is returned only after mesh publication succeeds.
 let dry=new Uint8Array(0);
 writeMicroTerrainTransaction(geometry,(grid,pos,col)=>{
  // The transaction has already enforced the immutable grid's vertex budget.
  dry=new Uint8Array(grid.length/2);
  if(labels&&labels.length!==dry.length)throw Error('Terrain label size mismatch');
  const projected={x:0,y:0,z:0};
  for(let i=0;i<grid.length/2;i++){
   // Both terrain sampling and visible output use the same physical chart.
   const v=terrainVertex(frame,grid[i*2],grid[i*2+1],sampleTerrain,supportElevation);
   dry[i]=v.label===0?0:1;
   if(labels)labels[i]=v.label;
   frame.point(v.lat,v.lon,v.elev,projected);
   pos[i*3]=projected.x;pos[i*3+1]=projected.y;pos[i*3+2]=projected.z;
   col[i*3]=v.r;col[i*3+1]=v.g;col[i*3+2]=v.b;
  }
 });
 return dry;
}

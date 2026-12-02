/**
 * File: src/planet/dividerAreaMesh.ts — production divider area orchestration.
 * L3 construction coordinator; caller owns material buffers/support arrays.
 * Depends on dividerAreaPlan.ts, dividerAreaLayerMesh.ts and type contracts
 * chunkCorridorTypes.ts, medianRoadFootprint.ts, meshQuadBuffer.ts,
 * roadSurfaceTriangles.ts, worldCollisionSystem.ts, medianPolygonBudget.ts.
 * Consumer chunkRoadBuilder.ts. Public emitDividerAreas.
 * Local east/up/south metres, WGS84/ASL support. Deterministic append only.
 * Plan the full union before resident filtering; delegate both layer emissions.
 * Float32 top/support parity and oriented 3D perimeter ownership are delegated.
 * No per-strip cap, beam, terrain mutation, legacy fallback or GPU allocation.
 * Plan errors propagate before mutation; rollback every buffer and support
 * record if either layer emission fails. No surveyed/cross-chunk certification.
 * Tests divider-area-reconstruction.ts, divider-grade-perimeter.ts (layer);
 * knowledge core-dependencies.md, recording-audit-register.md; candidate.
 */
import {planDividerAreas} from './dividerAreaPlan.ts';
import {emitDividerAreaLayer} from './dividerAreaLayerMesh.ts';
import type {MedianStripSpec,ResolvedRoadCorridor,RoundaboutEnvelope} from './chunkCorridorTypes.ts';
import type {FootprintContext} from './medianRoadFootprint.ts';
import type {PosNormUvBuf} from './meshQuadBuffer.ts';
import type {createRoadSurfaceProjector} from './roadSurfaceTriangles.ts';
import type {SurfaceStripCollider} from './worldCollisionSystem.ts';
import type {BoundedPolygon} from './medianPolygonBudget.ts';
type Project=ReturnType<typeof createRoadSurfaceProjector>;
export function emitDividerAreas(candidates:readonly MedianStripSpec[],roads:readonly ResolvedRoadCorridor[],context:FootprintContext,roundabouts:readonly RoundaboutEnvelope[],curb:(m:MedianStripSpec)=>PosNormUvBuf,turf:PosNormUvBuf,strips:SurfaceStripCollider[],project:Project,exclusions:readonly BoundedPolygon[]=[],owns:(m:MedianStripSpec)=>boolean=()=>true):void{
 if(!candidates.length)return;
 const plan=planDividerAreas(candidates,roads,context,roundabouts,exclusions);
 // Both layers append atomically even if an exterior edge fails ownership.
 const buffers=[...new Set([...candidates.map(curb),turf])],snapshot=[...buffers.flatMap(b=>[b.pos,b.norm,b.uv]),strips].map(a=>({a,length:a.length}));
 try{
  emitDividerAreaLayer(plan.concrete,plan.concreteEdges,curb,strips,project,.24,.10,owns);
  emitDividerAreaLayer(plan.turf,plan.turfEdges,()=>turf,strips,project,.08,.15,owns);
 }catch(error){for(const {a,length} of snapshot)a.length=length;throw error;}
}

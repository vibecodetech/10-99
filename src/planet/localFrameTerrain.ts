/**
 * File: src/planet/localFrameTerrain.ts — bounded L3 frame terrain snapshot.
 * Purpose: reconcile one focus neighborhood against one stable physical revision.
 * Responsibilities: classify camera, request persistent terrain and reconcile
 * resident infrastructure; retry only when synchronous hydration changes revision.
 * Non-responsibilities: source authority, collision construction, GPU publication,
 * player simulation or asynchronous fetch completion. No permanent data writes.
 * Depends on ../world/cameraTerrainMetrics.ts, ../geospatial/geospatialPipeline.ts,
 * ../types.ts, ../geodesy/floatingOrigin.ts, ./narcoChunk3dManager.ts (types).
 * Consumer: ./localEnvironment.ts. Exports LocalFrameDemand and resolveLocalFrameTerrain.
 * WGS84 degrees, positive-up legacy metres, integer elevation revision. Stable
 * sample returned once to all presentation consumers; three attempts maximum.
 * Errors propagate; caller withdraws its local cutout on failed construction.
 * Tests: tests/local-frame-terrain.ts, ground-relative-detail.ts, scene-world-presentation.ts.
 * Knowledge: unified-construction.md, planetary-continuity.md, persistence.md; CHANGELOG R95.
 * Status: uncommitted candidate; CPU evidence only, not full-frame rollback.
 */
import {cameraTerrainMetrics,type CameraTerrainMetrics} from '../world/cameraTerrainMetrics.ts';
import type {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import type {GeodeticCoord} from '../types.ts';
import type {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import type {NarcoChunk3dManager} from './narcoChunk3dManager.ts';

/** Distinguish an actual simulation owner from camera-only inspection. */
export interface LocalFrameDemand {
  readonly reviewPatch:boolean;
  readonly requirePhysicalSupport:boolean;
}
interface FrameTerrainSnapshot {
  readonly metrics:CameraTerrainMetrics;
  readonly revision:number;
}

/** Reconcile an exact terrain revision; a camera sample must not describe an
 * older bed than the local detail admitted by this synchronous update. */
export function resolveLocalFrameTerrain(
  pipeline:Pick<GeospatialPipeline,'getElevationRevision'|'samplePhysicalTerrain'|'prefetchElevation'>,
  chunks:Pick<NarcoChunk3dManager,'syncAround'>,
  focus:GeodeticCoord,origin:FloatingOrigin,camera:GeodeticCoord,demand:LocalFrameDemand,
):FrameTerrainSnapshot {
  // A bounded retry avoids an infinite render-loop stall if a synchronous
  // hydration callback repeatedly invalidates the terrain reference.
  for(let attempt=0;attempt<3;attempt++){
    const revision=pipeline.getElevationRevision();
    const metrics=cameraTerrainMetrics(camera.altMeters,pipeline.samplePhysicalTerrain(camera.latDeg,camera.lonDeg));
    if(pipeline.getElevationRevision()!==revision)continue;
    // Actor-owned detail must not be deprioritized by a remote or high camera.
    pipeline.prefetchElevation(focus.latDeg,focus.lonDeg,demand.requirePhysicalSupport||metrics.altitudeAglM<18_000);
    if(pipeline.getElevationRevision()!==revision)continue;
    chunks.syncAround(focus.latDeg,focus.lonDeg,origin,metrics.altitudeAglM,demand.requirePhysicalSupport);
    if(pipeline.getElevationRevision()===revision)return {metrics,revision};
  }
  throw Error('Terrain revision did not stabilize during local frame reconciliation');
}

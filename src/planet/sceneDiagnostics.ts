/**
 * File: src/planet/sceneDiagnostics.ts — render-frame measurements and diagnostic snapshot.
 * L3 developer telemetry; owns observed last/max frame time and smoothed FPS only.
 * Depends on three, ./terrainQuadtree.ts, ./localEnvironment.ts, ../types.ts,
 * ../character/fixedStepClock.ts, ../dev/freeFlightController.ts,
 * ../geodesy/floatingOrigin.ts, ../geospatial/americasAtlas.ts, ../world/runtimeNetworkGuard.ts.
 * Consumer: earthSceneScript.ts. Exports SceneDiagnostics. Seconds, milliseconds,
 * metres, MiB (browser API optional), counts. No renderer, physics or cache mutation.
 * Nonfinite/negative dt is ignored; measured raw time separate from capped integration.
 * Queries live subsystem counters, no fabricated memory or runtime data.
 * R97 exposes terrain cache count capacity and per-frame admission denials.
 * R98 forwards logical owned terrain-buffer bytes, capacity and lifetime peak; not process/GPU memory.
 * Tests: tests/scene-simulation-routing.ts. Knowledge quality-register.md, CHANGELOG R94.
 * R108 recovery forwards physical chunk buffer lifecycle stats from localEnvironment.
 * Status: candidate; hardware performance remains unverified.
 */
import {MathUtils} from 'three';
import type {TerrainQuadtree} from './terrainQuadtree.ts';
import type {LocalEnvironment} from './localEnvironment.ts';
import type {FreeFlightController} from '../dev/freeFlightController.ts';
import type {FixedStepClock} from '../character/fixedStepClock.ts';
import type {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import type {LocationContext,StreamingDiagnostics} from '../types.ts';
import {runtimeNetworkGuard} from '../world/runtimeNetworkGuard.ts';
import {AMERICAS_ATLAS} from '../geospatial/americasAtlas.ts';
interface DiagnosticSystems {
 terrain:Pick<TerrainQuadtree,'getStats'>;localEnv:Pick<LocalEnvironment,'getNativeTerrainReviewStatus'|'getChunkBufferStats'>;
 freeFlight:Pick<FreeFlightController,'isActive'|'getTravelledMeters'>;clock:FixedStepClock;
 origin:FloatingOrigin;location:LocationContext|null;
}
export class SceneDiagnostics {
 private lastFrameMs=0;
 private maxFrameMs=0;
 private smoothedFps=60;
 /** Observe uncapped wall time before the separate bounded simulation step. */
 observe(rawDt:number):void {
  if(!Number.isFinite(rawDt)||rawDt<=0)return;
  this.lastFrameMs=rawDt*1000;this.maxFrameMs=Math.max(this.maxFrameMs,this.lastFrameMs);
  this.smoothedFps=MathUtils.lerp(this.smoothedFps,Math.min(120,1/rawDt),.08);
 }
 /** Snapshot real counters and optional browser memory without modifying owners. */
 snapshot(systems:DiagnosticSystems):StreamingDiagnostics {
    const stats = systems.terrain.getStats();
    const chunk=systems.localEnv.getChunkBufferStats();
    const perf = performance as Performance & {memory?: {usedJSHeapSize: number}};
    return {
      activeTiles: stats.activeTiles,
      cachedTiles: stats.cachedTiles,
      queuedBuilds: stats.queuedBuilds,
      maxLodLevel: stats.maxLodLevel,
      visibleTriangles: stats.visibleTriangles,
      terrainBuildMs:stats.terrainBuildMs,
      terrainBuildCount:stats.terrainBuildCount,
      terrainCoverageFailures:stats.terrainCoverageFailures,
      terrainCacheCapacity:stats.terrainCacheCapacity,
      terrainAdmissionDenials:stats.terrainAdmissionDenials,
      terrainBufferBytes:stats.terrainBufferBytes,
      terrainBufferCapacityBytes:stats.terrainBufferCapacityBytes,
      terrainPeakBufferBytes:stats.terrainPeakBufferBytes,
      chunkBufferStats:chunk,
      nativeTerrainReview:systems.localEnv.getNativeTerrainReviewStatus(),
      frameMs:this.lastFrameMs,
      maxFrameMs:this.maxFrameMs,
      flightDistanceM:systems.freeFlight.isActive()?systems.freeFlight.getTravelledMeters():undefined,
      fps: this.smoothedFps,
      simulationSeconds: systems.clock.simulatedSeconds,
      droppedSimulationSeconds: systems.clock.droppedSeconds,
      memoryMb: perf.memory ? perf.memory.usedJSHeapSize / (1024 * 1024) : null,
      originShifts: systems.origin.getShiftCount(),
      offlineModeOnly: runtimeNetworkGuard.getStats().blockExternalGeoHosts && runtimeNetworkGuard.getStats().installed,
      activeSettlementName: systems.location?.settlement?.name ?? null,
      americasAtlasCount: AMERICAS_ATLAS.length,
    };
  }
}

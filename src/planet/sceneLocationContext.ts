/**
 * File: src/planet/sceneLocationContext.ts — HUD geography/provenance adapter.
 * L3 read-only location presentation, no geometry, physics, acquisition or state.
 * Depends on ../geospatial/americasAtlas.ts, ../geospatial/geospatialPipeline.ts,
 * ./localEnvironment.ts and ../types.ts. Consumer: sceneHudPresentation.ts.
 * Exports buildSceneLocationContext. Coordinates WGS84 degrees, AGL metres.
 * Persistent named street wins over fallback atlas label; no source confidence upgrade.
 * Deterministic for fixed resident inputs; query errors propagate.
 * Tests: tests/scene-hud-presentation.ts; knowledge gameplay.md, CHANGELOG R94.
 * Status: extracted candidate, existing provenance label retained.
 */
import {resolveLocationContext} from '../geospatial/americasAtlas.ts';
import type {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import type {LocalEnvironment} from './localEnvironment.ts';
import type {LocationContext} from '../types.ts';
/** Combine atlas location and resident named street without owning either source. */
export function buildSceneLocationContext(localEnv:Pick<LocalEnvironment,'getActiveSettlement'|'getActiveStreets'|'getActiveLandmarks'|'queryPersistentStreet'>,
 pipeline:Pick<GeospatialPipeline,'getPersistentDemGridCount'>,latDeg:number,lonDeg:number,aglMeters:number):LocationContext {
    const base = resolveLocationContext(
      latDeg,
      lonDeg,
      localEnv.getActiveSettlement(),
      localEnv.getActiveStreets(),
      localEnv.getActiveLandmarks(),
      aglMeters,
    );
    const persistentMatch = localEnv.queryPersistentStreet(latDeg, lonDeg);
    if (!persistentMatch) {
      const hasDem = pipeline.getPersistentDemGridCount() > 0;
      if (!hasDem) return base;
      return {
        ...base,
        provenanceLabel: '10-99 Layer 2 Binary DEM + WGS84 Gazetteer',
      };
    }

    const isHighwayClass =
      persistentMatch.highway === 'motorway' ||
      persistentMatch.highway === 'trunk' ||
      persistentMatch.highway === 'primary';
    return {
      ...base,
      activeStreet: persistentMatch.bridge
        ? `${persistentMatch.name} (Bridge)`
        : persistentMatch.name,
      activeHighway: isHighwayClass ? persistentMatch.name : base.activeHighway,
      provenanceLabel: '10-99 Layer 2 Persistent World (1:1 WGS84 · 0 Ext Calls)',
    };
}

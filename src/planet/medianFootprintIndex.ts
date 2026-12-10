/**
 * File: src/planet/medianFootprintIndex.ts — typed median obstacle broad phase.
 * L3 transient local-metre AABB index. Depends on finiteBoundsIndex.ts and
 * medianRoadFootprint.ts (type); consumer medianVehicleOpenings.ts.
 * Public MedianFootprintIndex, FootprintBounds. Same exact inclusive,
 * deterministic 256-cell bounded policy, now shared with civil queries.
 * No geometry, grade decisions, IO or source mutation. Invalid bounds throw;
 * oversized entries use exact fallback. Tests median-footprint-index.ts and
 * civil-bounded-index.ts; knowledge core-dependencies.md; v0.1.100 candidate.
 */
import {FiniteBoundsIndex,type FiniteBounds} from './finiteBoundsIndex.ts';
import type {RoadTopFootprint} from './medianRoadFootprint.ts';
export type FootprintBounds=FiniteBounds;
export class MedianFootprintIndex extends FiniteBoundsIndex<RoadTopFootprint>{}

/**
 * File: tests/legacy/legacyCorridorTopology.ts — historical diagnostic adapter.
 * Test-only, no production import. Depends on current resolved road topology
 * plus legacyMedianPairing.ts, old clipping, channel and cap helpers.
 * Consumer historical median regression tests that inspect .medians.
 * Local metre/ASL, WGS84; copies edge arrays before old diagnostic mutations.
 * No old geometry enters the production dividerCandidates field or renderer.
 * CHANGELOG v0.1.102; recording-audit-register.md. Deterministic, no IO.
 */
import {resolveChunkCorridorTopology as resolve} from '../../src/planet/chunkCorridorTopology.ts';
import {resolveDualCarriagewayMedians} from './legacyMedianPairing.ts';
import {resolveChannelConflicts} from '../../src/planet/channelCorridorConflicts.ts';
import {suppressMeasuredMedians} from '../../src/planet/measuredCorridorPavements.ts';
import {northFrontLandingSections} from '../../src/planet/northFrontLanding.ts';
import {markExposedMedianEnds} from '../../src/planet/medianEndCaps.ts';
import {cutMedianVehicleOpenings} from '../../src/planet/medianVehicleOpenings.ts';
/** Retain the original diagnostic assertions without running old construction
 * in live streaming. The actual production candidates are left unchanged. */
export function resolveChunkCorridorTopology(...args:Parameters<typeof resolve>):ReturnType<typeof resolve>{
 const top=resolve(...args),[chunk,,,my,mx]=args;
 const legacy=top.roads.map(r=>({...r,leftEdgeMode:[...r.leftEdgeMode],rightEdgeMode:[...r.rightEdgeMode],
  leftSidewalkBreaks:r.leftSidewalkBreaks.map(v=>[...v]),rightSidewalkBreaks:r.rightSidewalkBreaks.map(v=>[...v])}));
 const old=resolveChannelConflicts(resolveDualCarriagewayMedians(legacy,my,mx,top.roundabouts),top.waterwaySegments);
 const dry=top.measuredPavements?.length?suppressMeasuredMedians(old):old;
 const context={junctions:top.junctions,landings:northFrontLandingSections(chunk.roads,my,mx),roundabouts:top.roundabouts,metric:{metersPerLat:my,metersPerLon:mx}};
 return {...top,medians:markExposedMedianEnds(cutMedianVehicleOpenings(dry,legacy,context,top.roundabouts),top.junctions)};
}

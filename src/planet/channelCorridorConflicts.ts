/**
 * File: src/planet/channelCorridorConflicts.ts — median versus channel conflicts.
 * L3 resolved topology; owns returned median subset, delegates drainCover
 * mutation to drainCoverPlan.ts. Depends on chunkCorridorTypes.ts and
 * drainCoverPlan.ts; consumer chunkCorridorTopology.ts. Public resolveChannelConflicts.
 * Local east/south metres, WGS84/ASL metadata preserved. Deterministic, no IO.
 * Contract: canal/river and explicitly open drains reject overlapping inferred
 * median strips including provisional 0.5m bank reserve. Covered or unknown
 * drains retain historical treatment pending enclosure/footprint audit.
 * No new cover inference, mesh, terrain modification, survey or partial
 * median clipping. Existing whole-strip rejection can leave dry tails.
 * Tests tests/drain-cover-continuity.ts; knowledge world-reconstruction.md,
 * core-dependencies.md, recording-audit-register.md; CHANGELOG v0.1.76.
 * Status candidate; exact Cloudflare and owner acceptance pending.
 */
import {resolveDrainCovers} from './drainCoverPlan.ts';
import {pointToSegmentDist2D,segmentIntersect2D,type MedianStripSpec,type ResolvedRoadCorridor,type ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';

export function resolveChannelConflicts(medians: MedianStripSpec[], roads: ResolvedRoadCorridor[], water: ResolvedWaterwaySegment[]): MedianStripSpec[] {
  // Determine whether a median strip overlaps open water, including its concrete banks.
  // Test both segment endpoints as well as the exact crossing; long parallels are not missed.
  const dry = medians.filter(m=>!water.some(w=>{
    // Explicit open evidence must outrank inferred solid median ownership.
    // Preserve legacy unknown/covered handling until enclosure is validated.
    if(w.kind==='drain'&&w.drainEnclosure!=='open') return false;
    const radius=m.widthM/2+w.halfW+0.5;
    if(Math.max(m.ax,m.bx)+radius<Math.min(w.a.e,w.b.e)||Math.min(m.ax,m.bx)-radius>Math.max(w.a.e,w.b.e)||
       Math.max(m.az,m.bz)+radius<Math.min(w.a.s,w.b.s)||Math.min(m.az,m.bz)-radius>Math.max(w.a.s,w.b.s)) return false;
    return Boolean(segmentIntersect2D(m.ax,m.az,m.bx,m.bz,w.a.e,w.a.s,w.b.e,w.b.s)) ||
      Math.min(pointToSegmentDist2D(m.ax,m.az,w.a.e,w.a.s,w.b.e,w.b.s).dist,
        pointToSegmentDist2D(m.bx,m.bz,w.a.e,w.a.s,w.b.e,w.b.s).dist,
        pointToSegmentDist2D(w.a.e,w.a.s,m.ax,m.az,m.bx,m.bz).dist,
        pointToSegmentDist2D(w.b.e,w.b.s,m.ax,m.az,m.bx,m.bz).dist)<radius;
  }));
  // Full-span drainage cover classification is independent of median conflicts.
  resolveDrainCovers(water,roads);
  return dry;
}

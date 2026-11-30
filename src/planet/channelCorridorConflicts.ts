/**
 * Purpose: resolve open-channel versus solid median conflicts and covered drains.
 * Responsibility: pure geometric classification; no mesh allocation or network access.
 * Dependencies: resolved corridor types. Called once after divided-road pairing.
 * Invariants: canal/river water is never replaced by a solid overlapping median;
 * drain covers are generated only alongside an overlapping walkable road corridor.
 * v0.1.64 drainCoverPlan.ts owns finite cover classification; no midpoint-only cover.
 * Limitations: local chunk geometry; cover grades and unmeasured channel widths are estimates.
 */
import {resolveDrainCovers} from './drainCoverPlan.ts';
import {pointToSegmentDist2D,segmentIntersect2D,type MedianStripSpec,type ResolvedRoadCorridor,type ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';

export function resolveChannelConflicts(medians: MedianStripSpec[], roads: ResolvedRoadCorridor[], water: ResolvedWaterwaySegment[]): MedianStripSpec[] {
  // Determine whether a median strip overlaps open water, including its concrete banks.
  // Test both segment endpoints as well as the exact crossing; long parallels are not missed.
  const dry = medians.filter(m=>!water.some(w=>{
    if(w.kind==='drain') return false;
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

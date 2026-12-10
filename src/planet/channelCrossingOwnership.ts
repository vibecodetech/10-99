/**
 * File: src/planet/channelCrossingOwnership.ts — finite bank clearance ownership.
 * L3 resolved topology; mutates only supplied segment bankBreaks. Does not
 * emit walls, alter road width, sample terrain, or invent grade separation.
 * Depends on channelRoadClearance.ts, channelCrossingSpan.ts,
 * chunkCorridorTypes.ts. Consumer chunkCorridorTopology.ts.
 * Public markWaterwayCrossings; local east/south metres and normalized t.
 * Deterministic for fixed candidates; no IO. Candidate grid must cover the
 * resolved road footprint. Real centerline crossing required for culvert.
 * Per-bank finite cuts apply independently even for oblique approaches.
 * Tests tests/finite-channel-ownership.ts, tests/channel-road-continuity.ts.
 * Limits: road clearance rectangles approximate physical pavement; bridge
 * height, curved joint and cross-chunk closure remain unverified.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.113; candidate.
 */
import {corridorBankRoadBreaks} from './channelRoadClearance.ts';
import {clipRoadToChannel} from './channelCrossingSpan.ts';
import {segmentIntersect2D,type ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';

export function markWaterwayCrossings(
  grid:Map<string,ResolvedWaterwaySegment[]>,cellSize:number,
  ax:number,az:number,bx:number,bz:number,roadHalfClearanceM:number,pavementHalfWidthM:number
):ResolvedWaterwaySegment|null{
  if(!grid.size||Math.hypot(bx-ax,bz-az)<.2)return null;
  // Visit only finite road-envelope buckets; one source segment may occupy many.
  const pad=roadHalfClearanceM+2,seen=new Set<ResolvedWaterwaySegment>();
  const gx0=Math.floor((Math.min(ax,bx)-pad)/cellSize),gx1=Math.floor((Math.max(ax,bx)+pad)/cellSize);
  const gz0=Math.floor((Math.min(az,bz)-pad)/cellSize),gz1=Math.floor((Math.max(az,bz)+pad)/cellSize);
  let matched:ResolvedWaterwaySegment|null=null;
  let best=Infinity;
  for(let gx=gx0;gx<=gx1;gx++)for(let gz=gz0;gz<=gz1;gz++){
    for(const w of grid.get(`${gx}_${gz}`)??[]){
      if(seen.has(w))continue;
      seen.add(w);
      const banks=w.bankBreaks??(w.bankBreaks={left:[],right:[]});
      // A touch at one wall cannot erase the other wall. Do not synthesize
      // additional longitudinal cuts around midpoint or centerline hits.
      for(const side of ['left','right'] as const){
        banks[side].push(...corridorBankRoadBreaks(ax,az,bx,bz,roadHalfClearanceM,pavementHalfWidthM,w,side));
      }
      // Only a finite transverse centerline hit can own a culvert. A road
      // ending near the bank is not a channel crossing.
      if(!clipRoadToChannel(ax,az,bx,bz,w))continue;
      const hit=segmentIntersect2D(ax,az,bx,bz,w.a.e,w.a.s,w.b.e,w.b.s);
      if(!hit)continue;
      const score=Math.abs(hit.u-.5);
      if(score<best){best=score;matched=w;}
    }
  }
  return matched;
}

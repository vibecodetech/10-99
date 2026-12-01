/**
 * File: src/planet/sidewalkCrossingTopology.ts — finite vehicle/pedestrian cuts.
 * L3 topology; caller owns resolved roads/junctions. Mutates only finite
 * sidewalk/path breaks and qualifying T-junction nodes. Depends on
 * chunkCorridorTypes.ts, corridorGradeOverlap.ts, roadCrossingIntervals.ts,
 * finiteBoundsIndex.ts. Consumer chunkCorridorTopology.ts.
 * Public resolveSidewalkCrossingBreaks; local metres and normalized stations,
 * WGS84 degrees at junctions. Deterministic, no IO/source mutation.
 * Same grade, continuation and finite cut predicates; bounded exact broad
 * phase with no loss of oversized vehicle obstacles. No surveyed crossings.
 * v0.1.107 recognizes verified throughSection at multi-leg junctions; only
 * the participating pair is exempt from artificial seam rectangle cuts.
 * Tests reality-first.ts, civil-bounded-index.ts, sidewalk-continuation.ts, junction-gap-surfaces.ts;
 * knowledge core-dependencies.md; CHANGELOG v0.1.100-alpha candidate.
 */
import {pointToSegmentDist2D,quantizeCoordKey,segmentIntersect2D,type ResolvedRoadCorridor,type JunctionNodeInfo} from './chunkCorridorTypes.ts';
import {surfaceGradesMayMeet} from './corridorGradeOverlap.ts';
import {footwayVehicleCut,sidewalkVehicleCut} from './roadCrossingIntervals.ts';
import {FiniteBoundsIndex} from './finiteBoundsIndex.ts';

/** Resolve all same-grade finite pedestrian/vehicle overlaps. */
export function resolveSidewalkCrossingBreaks(
  roads: ResolvedRoadCorridor[],
  junctions: Map<string, JunctionNodeInfo>
): void {
  interface SegEntry {
    rIdx: number;
    sIdx: number;
    ax: number;
    az: number;
    bx: number;
    bz: number;
    len: number;
    halfW: number;
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  }

  const allSegs: SegEntry[] = [],vehicles:SegEntry[]=[];

  for (let rIdx = 0; rIdx < roads.length; rIdx++) {
    const rc = roads[rIdx];
    // Query standalone pedestrian ribbons against the vehicle-only grid.
    if (rc.isFootway && !rc.footwayVehicleCuts) continue;
    for (let sIdx = 0; sIdx < rc.pts.length - 1; sIdx++) {
      const a = rc.pts[sIdx];
      const b = rc.pts[sIdx + 1];
      const len = Math.hypot(b.e - a.e, b.s - a.s);
      if (len < 0.05) continue;
      const pad = rc.halfW + 2.4;
      const entry: SegEntry = {
        rIdx,
        sIdx,
        ax: a.e,
        az: a.s,
        bx: b.e,
        bz: b.s,
        len,
        halfW: rc.halfW,
        minX: Math.min(a.e, b.e) - pad,
        maxX: Math.max(a.e, b.e) + pad,
        minZ: Math.min(a.s, b.s) - pad,
        maxZ: Math.max(a.s, b.s) + pad,
      };
      allSegs.push(entry);
      if(rc.isFootway)continue;
      vehicles.push(entry);
    }
  }

  const index=new FiniteBoundsIndex(vehicles);
  for (const sA of allSegs) {
    const rA = roads[sA.rIdx];
    const hasLeft = rA.leftEdgeMode[sA.sIdx] === 'sidewalk';
    const hasRight = rA.rightEdgeMode[sA.sIdx] === 'sidewalk';
    if (!hasLeft && !hasRight && !rA.footwayVehicleCuts) continue;

    const ux = (sA.bx - sA.ax) / sA.len;
    const uz = (sA.bz - sA.az) / sA.len;
    const nx = -uz;
    const nz = ux;
    // Query exact inclusive AABBs; the index deduplicates candidates.
    for(const sB of index.query(sA)){
      if(sB.rIdx===sA.rIdx)continue;

          // Adjacent sections of the same verified continuation already share
          // their mitered cross-section. Independent rectangle clipping would
          // cut a false sidewalk gap at that exact seam. Other pairs still clip.
          const rB=roads[sB.rIdx];
          // A separated elevation band cannot own a ground pedestrian cut.
          if(!surfaceGradesMayMeet(rA.pts[sA.sIdx].y+rA.layerY,rA.pts[sA.sIdx+1].y+rA.layerY,
            rB.pts[sB.sIdx].y+rB.layerY,rB.pts[sB.sIdx+1].y+rB.layerY))continue;
          const shared=[rA.pts[sA.sIdx],rA.pts[sA.sIdx+1]].some(p=>{
            const node=junctions.get(p.key),c=node?.continuation??node?.throughSection;
            if(!c||!((c.aId===rA.road.id&&c.bId===rB.road.id)||(c.bId===rA.road.id&&c.aId===rB.road.id)))return false;
            return rB.pts[sB.sIdx].key===p.key||rB.pts[sB.sIdx+1].key===p.key;
          });
          if(shared)continue;
          // Skip nearly parallel non-crossing roads (dual carriageways handled separately)
          const bux = (sB.bx - sB.ax) / sB.len;
          const buz = (sB.bz - sB.az) / sB.len;
          const dot = Math.abs(ux * bux + uz * buz);

          // A sidewalk can intersect an incoming road even when the current
          // densified centreline segment does not. Check finite vehicle rectangles.
          // Parallel paths can lie inside vehicle pavement too. Their finite
          // overlap must be cut, even when no transverse crossing exists.
          if(rA.footwayVehicleCuts){
            const cut=footwayVehicleCut(sA,sB);
            if(cut)rA.footwayVehicleCuts[sA.sIdx].push(cut);
            continue;
          }
          // Parallel vehicle ribbons also own any actual overlapping raised
          // sidewalk. Use a slight inset so mere edge contact is not a cut.
          const swWidth=rA.isMajor?1.55:1.15;
          if(dot>=.92){
            const left=hasLeft?sidewalkVehicleCut(sA,sB,-1,swWidth,-.025):null;
            const right=hasRight?sidewalkVehicleCut(sA,sB,1,swWidth,-.025):null;
            if(left)rA.leftSidewalkBreaks[sA.sIdx].push(left);
            if(right)rA.rightSidewalkBreaks[sA.sIdx].push(right);
            continue;
          }
          const left=hasLeft?sidewalkVehicleCut(sA,sB,-1,swWidth):null;
          const right=hasRight?sidewalkVehicleCut(sA,sB,1,swWidth):null;
          if(left)rA.leftSidewalkBreaks[sA.sIdx].push(left);
          if(right)rA.rightSidewalkBreaks[sA.sIdx].push(right);
          const hit=segmentIntersect2D(sA.ax,sA.az,sA.bx,sA.bz,sB.ax,sB.az,sB.bx,sB.bz);
          if(hit)continue;

          // 2. T-junction / driveway endpoint of sB landing near sA's curb edge
          const checkEndpoint = (px: number, pz: number, ox: number, oz: number) => {
            const {dist, t} = pointToSegmentDist2D(px, pz, sA.ax, sA.az, sA.bx, sA.bz);
            if (dist > sA.halfW + sB.halfW + 2.1) return;
            const projX = sA.ax + (sA.bx - sA.ax) * t;
            const projZ = sA.az + (sA.bz - sA.az) * t;
            // Side toward the incoming road's other endpoint
            const sideVal = (ox - projX) * nx + (oz - projZ) * nz;
            // A nearby endpoint does not establish a physical intersection.
            // The exact finite rectangle cuts above already own the opening.
            if (!(sideVal<=0.4&&left)&&!(sideVal>=-0.4&&right))return;
            if (dist < sA.halfW * 0.65) {
              // Ensure an asphalt junction pad exists at mid-segment T-intersections
              if (t > 0.08 && t < 0.92) {
                const aPt = rA.pts[sA.sIdx];
                const bPt = rA.pts[sA.sIdx + 1];
                const tLat = aPt.lat + (bPt.lat - aPt.lat) * t;
                const tLon = aPt.lon + (bPt.lon - aPt.lon) * t;
                const jKey = quantizeCoordKey(tLat, tLon);
                if (!junctions.has(jKey)) {
                  junctions.set(jKey, {
                    key: jKey,
                    count: 2,
                    maxHalfW: Math.max(sA.halfW, sB.halfW),
                    y: aPt.y + (bPt.y - aPt.y) * t,
                    rawElev: aPt.rawElev + (bPt.rawElev - aPt.rawElev) * t,
                    lat: tLat,
                    lon: tLon,
                    e: projX,
                    s: projZ,
                    maxLayer: Math.max(rA.layerY, roads[sB.rIdx].layerY),
                    insideRoundabout: false,
                  });
                }
              }
            }
          };

          // Only true mapped way ends can create a T-junction. Interior subdivision
          // endpoints are numerical samples, not additional incoming streets.
          const incoming=roads[sB.rIdx];
          if(sB.sIdx===0)checkEndpoint(sB.ax,sB.az,sB.bx,sB.bz);
          if(sB.sIdx===incoming.pts.length-2)checkEndpoint(sB.bx,sB.bz,sB.ax,sB.az);
    }
  }
}


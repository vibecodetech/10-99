/**
 * 10-99 System B — Unified Infrastructure Corridor & Hydrology Topology Resolver
 *
 * Dependencies added: roadCrossingIntervals.ts; global finite vehicle/pedestrian cuts.
 * Tests: tests/reality-first.ts; CHANGELOG.md (0.1.14-alpha). Planar overlap; tunnel/grade metadata incomplete.
 * Tests: tests/hotel-crossings.ts; CHANGELOG.md (0.1.13-alpha).
 * Purpose:
 *   Resolves roads, shared intersections, circular roundabouts, divided
 *   dual-carriageway central medians, canal/drain channels, and road-over-canal
 *   culvert crossings into ONE authoritative topological description BEFORE
 *   visual meshes or physical colliders are built.
 * Responsibilities:
 *   - Detect roundabouts first and establish clean outer exclusion envelopes
 *     so approach sidewalks and lane markings never protrude into roundabouts.
 *   - Detect divided dual carriageways (e.g., Freetown Rd, Central American
 *     Blvd) so opposing inner lanes share a clean curbed central median instead
 *     of colliding fragmented inner sidewalk slabs.
 *   - Detect every non-bridge road crossing a mapped canal/drain, smoothly grade
 *     the culvert crossing elevation, and record exact crossing break intervals
 *     on the waterway so canal railings and wall caps break cleanly at roads.
 *   - Select nearest qualifying waterway; integrate known Swing Bridge footways via swingBridgeAssembly.ts.
 *   - Short North Front bridge-only abutments do not manufacture road junctions.
 *   - channelRoadClearance.ts clips actual wall footprints at finite road/bridge approaches.
 *   - T-junction breaks use real mapped way ends, not parallel or densified segments.
 * Dependencies:
 *   - `../constants.ts`, `../geospatial/geospatialPipeline.ts`,
 *     `../world/worldRegistryTypes.ts`, `./chunkRoundaboutBuilder.ts`.
 * Invariants:
 *   - Pure deterministic computation from Layer 2 chunk data + elevation grid.
 *   - Both `chunkRoadBuilder` and `chunkUrbanPropsBuilder` consume this output.
 * v0.1.56 roadCurveFillets.ts / roadPathOwnership.ts: bounded dry tangent arcs,
 * mapped path precedence and non-vehicle cycling semantics; tests/path-curve-continuity.ts.
 * v0.1.55 roundaboutCurvePlan.ts shares core radii with road/island emitters.
 * v0.1.97 roundaboutSourceAssembly.ts assembles exact closed multi-way rings
 * before classification; all source IDs retain one shared envelope.
 * v0.1.43 roadSidewalkPolicy.ts controls sidewalk sides and explicit unpaved defaults.
 * v0.1.47 medianVehicleOpenings.ts clips solid medians at mapped transverse road crossings;
 * tests/street-frontage-median.ts. No invented junction source coordinates.
 * v0.1.45 roadGradeSubdivision.ts bounds long-span grade spacing and reports budget limits;
 * tests/road-grade-continuity.ts. Original junction keys remain unchanged.
 * Limitations:
 *   - Parallel dual-carriageway pairing operates within the current chunk bounds.
  * v0.1.32: parallel road conflicts preserve per-bank intervals; width re-export
 * resolves via roadDimensionPolicy.ts. Tests road-dimension-policy.ts.
  * v0.1.33: structural ElevationSampler supports exact revision memo and dependency tracing;
 * tests/construction-elevation-dependencies.ts. No change to terrain coordinates or units.
 * v0.1.39: inlandRiverDatum.ts shares river stage with terrain; test inland-terrain-continuity.ts.
 * v0.1.62 roadContinuationNodes.ts excludes pedestrian-only junctions and exact
 * straight same-street splits from vehicle trims; tests/sidewalk-continuation.ts.
 * v0.1.65 bounded cross-way seam from roadContinuationSection.ts; skip only
 * matching adjacent continuation rectangles in sidewalk cut pass.
 * v0.1.71 roundaboutApproachSidewalks.ts restores finite measured-ring sides
 * before crossing cuts; preserves median classification. Tests roundabout-approach-sidewalks.ts.
 * v0.1.79 drainCoverPlan.ts runs after final pedestrian cuts with shared
 * road sections; channelCorridorConflicts.ts is pure median filtering.
 * v0.1.83 reject disjoint surface grades and proximity-only endpoint cuts;
 * measured core approach top ownership shared with road footprint index.
 * v0.1.82 measured circular approach candidates clip the entire core via
 * medianVehicleOpenings.ts before shared joins. v0.1.80 medianRoadFootprint.ts uses actual road cross-sections and grades
 * before final caps/joins; tests median-road-footprints.ts.
 * v0.1.88 supplies the actual anchor metric for bounded paired edge fitting;
 * tests paired-median-edge-fit.ts. v0.1.89 final median joins receive verified
 * junction continuations; tests median-way-continuation.ts. Broader polygon union remains open.
 * v0.1.85 inferredSidewalkFragments.ts runs after ownership cuts and before
 * drain covers; suppress only short internally disconnected inferred components.
 * Tests inferred-sidewalk-fragments.ts. Oversized existing topology remains refactor debt.
 * v0.1.96 compact mapped loops retain paved identity; exact segment distance
 * detects core intersections; no radial endpoint relocation for compact loops.
 * Tests compact-roundabout-ownership.ts; visual acceptance pending.
 */

import {pruneIsolatedInferredSidewalks} from './inferredSidewalkFragments.ts';
import {normalizeVehicleJunctions} from './roadContinuationNodes.ts';
import {markExposedMedianEnds} from './medianEndCaps.ts';
import {cutMedianVehicleOpenings} from './medianVehicleOpenings.ts';
import {roadGradeSubdivisionCount} from './roadGradeSubdivision.ts';
import {tangentFillet} from './roadCurveFillets.ts';
import {isNonVehiclePath,cutInferredSidewalkOverlaps} from './roadPathOwnership.ts';
import {roadSidewalkSides} from './roadSidewalkPolicy.ts';
import {restoreRoundaboutApproachSidewalks} from './roundaboutApproachSidewalks.ts';
import {surfaceGradesMayMeet} from './corridorGradeOverlap.ts';
import {footwayVehicleCut,sidewalkVehicleCut} from './roadCrossingIntervals.ts';
import {isIntegratedSwingWalkway} from './swingBridgeAssembly.ts';
import {corridorBankRoadBreaks} from './channelRoadClearance.ts';
import {clipRoadToChannel} from './channelCrossingSpan.ts';
import {resolveWaterwayRail} from '../world/waterwayRailPolicy.ts';
import {inlandRiverOffset} from '../world/inlandRiverDatum.ts';
import {resolveMeasuredPavements,suppressMeasuredMedians,cutMeasuredPedestrianSpans} from './measuredCorridorPavements.ts';
import {hasObservedYellowCanalRail,reconstructWaterway} from '../world/reconstructionCorrections.ts';
import {resolveChannelConflicts} from './channelCorridorConflicts.ts';
import {resolveDrainCovers} from './drainCoverPlan.ts';
import {northFrontLandingSections} from './northFrontLanding.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import type {ElevationSampler} from './constructionElevationMemo.ts';
import type {NarcoChunkData, NarcoRoad} from '../world/worldRegistryTypes.ts';
import {hasRoundaboutIdentity,planRoundaboutCurve} from './roundaboutCurvePlan.ts';
import {assembleRoundaboutSources} from './roundaboutSourceAssembly.ts';
import {detectRoundabout} from './chunkRoundaboutBuilder.ts';
import {
  classifyWaterway,
  getEffectiveRoadWidth,
  getRoadElevationLayerOffset,
  pointToSegmentDist2D,
  quantizeCoordKey,
  resolveDualCarriagewayMedians,
  segmentIntersect2D,
  type CorridorVertex,
  type CulvertCrossingSpec,
  type JunctionNodeInfo,
  type LateralEdgeMode,
  type MedianStripSpec,
  type ResolvedChunkCorridor,
  type ResolvedRoadCorridor,
  type ResolvedWaterwaySegment,
  type RoundaboutEnvelope,
} from './chunkCorridorTypes.ts';

export {
  getEffectiveRoadWidth,
  getRoadElevationLayerOffset,
  quantizeCoordKey,
  type CorridorVertex,
  type CulvertCrossingSpec,
  type JunctionNodeInfo,
  type LateralEdgeMode,
  type MedianStripSpec,
  type ResolvedChunkCorridor,
  type ResolvedRoadCorridor,
  type ResolvedWaterwaySegment,
  type RoundaboutEnvelope,
};

export function resolveChunkCorridorTopology(
  chunk: NarcoChunkData,
  anchorLat: number,
  anchorLon: number,
  metersPerLat: number,
  metersPerLon: number,
  pipeline: ElevationSampler
): ResolvedChunkCorridor {
  const toLocalRaw = (lat: number, lon: number) => {
    const east = (lon - anchorLon) * metersPerLon;
    const south = -(lat - anchorLat) * metersPerLat;
    const curveDrop = (east * east + south * south) / (2.0 * WGS84_MEAN_RADIUS);
    const rawElev = pipeline.sampleElevation(lat, lon);
    return {east, south, elev: rawElev - curveDrop, rawElev, curveDrop};
  };

  // 1. Resolve all non-coastline waterway segments first with smoothed continuous bank elevations
  const waterwaySegments: ResolvedWaterwaySegment[] = [];
  for (const source of chunk.waterways) {
    const ww = reconstructWaterway(source);
    const rail=resolveWaterwayRail(ww);
    if (ww.kind === 'coastline' || ww.coords.length < 2) continue;
    const {kind, halfW} = classifyWaterway(ww);
    const waterAsl = kind === 'drain' ? -0.18 : 0.04;

    // Sample local coordinates & raw bank elevations per vertex, then smooth along polyline
    // so adjacent canal wall segments never stair-step vertically.
    // Short drain spans allow targeted covers where a walkable corridor overlaps.
    const coords: [number,number][] = [ww.coords[0]];
    for (let i=1;i<ww.coords.length;i++) {
      const [la,lo]=ww.coords[i-1], [lb,lob]=ww.coords[i];
      const n=kind==='drain' ? Math.max(1,Math.ceil(Math.hypot((lb-la)*metersPerLat,(lob-lo)*metersPerLon)/6)) : 1;
      for(let j=1;j<=n;j++) coords.push([la+(lb-la)*j/n,lo+(lob-lo)*j/n]);
    }
    const wwVerts = coords.map(([lat, lon]) => ({
      lat,
      lon,
      loc: toLocalRaw(lat, lon),
    }));
    // Use uncarved raw DEM stages at the original river source vertices.
    const riverOffsets=wwVerts.map(v=>kind==='river'?inlandRiverOffset(v.lat,v.lon):0);
    const rawBankAsl: number[] = new Array(wwVerts.length).fill(1.40);
    for (let i = 0; i < wwVerts.length; i++) {
      if (kind === 'river') {
        rawBankAsl[i] = 1.40+riverOffsets[i];
        continue;
      }
      const prev = wwVerts[Math.max(0, i - 1)];
      const next = wwVerts[Math.min(wwVerts.length - 1, i + 1)];
      const dx = next.loc.east - prev.loc.east;
      const dz = next.loc.south - prev.loc.south;
      const l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l;
      const nz = dx / l;
      const v = wwVerts[i];
      const probe = Math.max(
        pipeline.sampleElevation(
          v.lat - (nz * (halfW + 3.5)) / metersPerLat,
          v.lon + (nx * (halfW + 3.5)) / metersPerLon
        ),
        pipeline.sampleElevation(
          v.lat + (nz * (halfW + 3.5)) / metersPerLat,
          v.lon - (nx * (halfW + 3.5)) / metersPerLon
        )
      );
      rawBankAsl[i] = kind === 'drain' ? Math.max(0.32, Math.min(2.22, probe)) : Math.max(1.36, Math.min(2.22, probe > 0.8 ? probe + 0.12 : 1.44));
    }

    // Two-pass 1D smoothing along the waterway polyline for continuous coping caps
    let smoothedBank = rawBankAsl;
    for (let pass = 0; pass < 2; pass++) {
      const nextArr = [...smoothedBank];
      for (let i = 1; i < smoothedBank.length - 1; i++) {
        nextArr[i] = smoothedBank[i - 1] * 0.25 + smoothedBank[i] * 0.5 + smoothedBank[i + 1] * 0.25;
      }
      smoothedBank = nextArr;
    }

    for (let i = 0; i < wwVerts.length - 1; i++) {
      const va = wwVerts[i];
      const vb = wwVerts[i + 1];
      const dx = vb.loc.east - va.loc.east;
      const dz = vb.loc.south - va.loc.south;
      const len = Math.hypot(dx, dz);
      if (len < 0.7) continue;
      const ux = dx / len;
      const uz = dz / len;
      const nx = -uz;
      const nz = ux;
      const mx = (va.loc.east + vb.loc.east) * 0.5;
      const mz = (va.loc.south + vb.loc.south) * 0.5;
      const curveDrop = (mx * mx + mz * mz) / (2.0 * WGS84_MEAN_RADIUS);
      const bankTopAsl = (smoothedBank[i] + smoothedBank[i + 1]) * 0.5;

      const elevated=riverOffsets[i]>0||riverOffsets[i+1]>0;
      const startAsl=waterAsl+riverOffsets[i],endAsl=waterAsl+riverOffsets[i+1];
      waterwaySegments.push({
        waterwayId: ww.id,
        kind,
        drainEnclosure:kind==='drain'?ww.enclosure?.kind:undefined,
        a: {e: va.loc.east, s: va.loc.south, lat: va.lat, lon: va.lon, elev: va.loc.elev},
        b: {e: vb.loc.east, s: vb.loc.south, lat: vb.lat, lon: vb.lon, elev: vb.loc.elev},
        len,
        ux,
        uz,
        nx,
        nz,
        halfW,
        waterY: (startAsl+endAsl)*.5 - curveDrop,
        ...(elevated?{inlandRiver:{startAsl,endAsl,startWaterY:startAsl-va.loc.curveDrop,endWaterY:endAsl-vb.loc.curveDrop}}:{}),
        bankTopY: bankTopAsl - curveDrop,
        bankTopAsl,
        curveDrop,
        crossingBreaks: [],bankBreaks:{left:[],right:[]},rail,
      });
    }
  }

  // Spatial hash over waterwaySegments for O(1) crossing & proximity queries
  const WATER_CELL = 32.0;
  const waterwayGrid = new Map<string, ResolvedWaterwaySegment[]>();
  for (let i = 0; i < waterwaySegments.length; i++) {
    const w = waterwaySegments[i];
    const pad = w.halfW + 8.0;
    const gx0 = Math.floor((Math.min(w.a.e, w.b.e) - pad) / WATER_CELL);
    const gx1 = Math.floor((Math.max(w.a.e, w.b.e) + pad) / WATER_CELL);
    const gz0 = Math.floor((Math.min(w.a.s, w.b.s) - pad) / WATER_CELL);
    const gz1 = Math.floor((Math.max(w.a.s, w.b.s) + pad) / WATER_CELL);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const k = `${gx}_${gz}`;
        let arr = waterwayGrid.get(k);
        if (!arr) {
          arr = [];
          waterwayGrid.set(k, arr);
        }
        arr.push(w);
      }
    }
  }

  const findNearestWaterway = (e: number, s: number): ResolvedWaterwaySegment | null => {
    const bucket = waterwayGrid.get(`${Math.floor(e / WATER_CELL)}_${Math.floor(s / WATER_CELL)}`);
    if (!bucket) return null;
    // Select the nearest qualifying centreline, not insertion-order first match.
    let nearest:ResolvedWaterwaySegment|null=null;
    let nearestDist=Infinity;
    for (let i = 0; i < bucket.length; i++) {
      const w = bucket[i];
      const {dist} = pointToSegmentDist2D(e, s, w.a.e, w.a.s, w.b.e, w.b.s);
      if (dist <= w.halfW + 2.4 && (dist<nearestDist || (dist===nearestDist && nearest!==null && w.waterwayId<nearest.waterwayId))) {nearest=w;nearestDist=dist;}
    }
    return nearest;
  };

  // 2. Build subdivided road polylines, grade culvert crossings, and register crossing breaks
  const junctions = new Map<string, JunctionNodeInfo>();
  // All source way intersections and shared endpoints remain fixed during fitting.
  const sourceUses=new Map<string,number>();
  for(const r of chunk.roads)for(const k of new Set(r.coords.map(([lat,lon])=>quantizeCoordKey(lat,lon))))sourceUses.set(k,(sourceUses.get(k)??0)+1);
  const bridgeEndSpecs: Array<{
    bridgeId: string;
    key: string;
    lat: number;
    lon: number;
    e: number;
    s: number;
    rawElev: number;
    y: number;
    halfW: number;
    layerY: number;
  }> = [];
  const rawRoads: Array<{
    road: NarcoRoad;
    pts: CorridorVertex[];
    width: number;
    halfW: number;
    layerY: number;
  }> = [];

  for (const road of chunk.roads) {
    // Integral Swing Bridge footways must not generate independent abutments or water breaks.
    if (road.coords.length < 2 || isIntegratedSwingWalkway(road)) continue;
    const width = getEffectiveRoadWidth(road);
    const halfW = width * 0.5;
    const layerY = getRoadElevationLayerOffset(road.highway);

    // Record bridge crossing breaks along waterways AND register abutment endpoints
    if (road.bridge) {
      for (let i = 0; i < road.coords.length - 1; i++) {
        const a = toLocalRaw(road.coords[i][0], road.coords[i][1]);
        const b = toLocalRaw(road.coords[i + 1][0], road.coords[i + 1][1]);
        markWaterwayCrossings(waterwayGrid, WATER_CELL, a.east, a.south, b.east, b.south, halfW + 2.2, halfW);
      }
      for (const endIdx of [0, road.coords.length - 1]) {
        const [lat, lon] = road.coords[endIdx];
        const loc = toLocalRaw(lat, lon);
        const key = quantizeCoordKey(lat, lon);
        bridgeEndSpecs.push({
          bridgeId:road.id,
          key,
          lat,
          lon,
          e: loc.east,
          s: loc.south,
          rawElev: Math.max(1.36, loc.rawElev),
          y: Math.max(1.36, loc.rawElev) - loc.curveDrop,
          halfW,
          layerY,
        });
      }
      continue;
    }

    const basePts: CorridorVertex[] = [];
    for (let i = 0; i < road.coords.length; i++) {
      const [lat, lon] = road.coords[i];
      const loc = toLocalRaw(lat, lon);
      if (basePts.length > 0 && i < road.coords.length - 1) {
        const prev = basePts[basePts.length - 1];
        if (Math.hypot(loc.east - prev.e, loc.south - prev.s) < 0.45) continue;
      }
      const ww = findNearestWaterway(loc.east, loc.south);
      const overCanal = Boolean(ww && loc.rawElev < (ww.inlandRiver ? ww.waterY+ww.curveDrop+1.11 : 1.15));
      const baseAsl = overCanal
        ? Math.max(1.42, (ww?.bankTopAsl ?? 1.44) + 0.04)
        : Math.max(0.32, loc.rawElev);
      const key = quantizeCoordKey(lat, lon);
      basePts.push({
        e: loc.east,
        s: loc.south,
        y: baseAsl - loc.curveDrop,
        rawElev: baseAsl,
        curveDrop: loc.curveDrop,
        lat,
        lon,
        key,
        overCanal,
      });
    }
    if (basePts.length < 2) continue;

    // Fit bounded tangent arcs before shared topology and mesh construction.
    // Keep actual junctions, source endpoints, closed loops and water crossings fixed.
    // Named ring arcs must retain their archived samples until the complete
    // source cycle is assembled; independent fillets bias its fitted circle.
    if(basePts[0].key!==basePts.at(-1)!.key&&!isNonVehiclePath(road)&&!hasRoundaboutIdentity(road)){
      const fitted:CorridorVertex[]=[basePts[0]];
      for(let i=1;i<basePts.length-1;i++){
        const a=basePts[i-1],b=basePts[i],c=basePts[i+1];
        const arc=(sourceUses.get(b.key)??0)>1||[a,b,c].some(p=>p.overCanal||findNearestWaterway(p.e,p.s))?null:tangentFillet(a,b,c,halfW+2.1);
        if(!arc||arc.some(p=>findNearestWaterway(p.e,p.s))){fitted.push(b);continue;}
        for(const [j,p] of arc.entries()){
          const lat=anchorLat-p.s/metersPerLat,lon=anchorLon+p.e/metersPerLon,loc=toLocalRaw(lat,lon),rawElev=Math.max(.32,loc.rawElev);
          fitted.push({e:p.e,s:p.s,lat,lon,rawElev,y:rawElev-loc.curveDrop,curveDrop:loc.curveDrop,key:`__sub_curve_${road.id}_${i}_${j}`,overCanal:false});
        }
      }
      fitted.push(basePts.at(-1)!);basePts.splice(0,basePts.length,...fitted);
    }

    // Subdivide long source segments at physical spacing; synthetic grade
    // samples never become junctions or replace original way endpoints.
    const pts: CorridorVertex[] = [basePts[0]];
    for (let i = 0; i < basePts.length - 1; i++) {
      const a = basePts[i];
      const b = basePts[i + 1];
      const segLen = Math.hypot(b.e - a.e, b.s - a.s);
      const grade=roadGradeSubdivisionCount(segLen);
      const subSteps=grade.count;
      // Do not claim fine conformance on a pathological span exceeding budget.
      if(grade.budgetLimited)console.warn('Road grade sampling budget limited',road.id,i,segLen,subSteps);
      for (let s = 1; s < subSteps; s++) {
        const t = s / subSteps;
        const lat = a.lat + (b.lat - a.lat) * t;
        const lon = a.lon + (b.lon - a.lon) * t;
        const loc = toLocalRaw(lat, lon);
        const ww = findNearestWaterway(loc.east, loc.south);
        const overCanal = Boolean(ww && loc.rawElev < (ww.inlandRiver ? ww.waterY+ww.curveDrop+1.11 : 1.15));
        const baseAsl = overCanal
          ? Math.max(1.42, (ww?.bankTopAsl ?? 1.44) + 0.04)
          : Math.max(0.32, loc.rawElev);
        pts.push({
          e: loc.east,
          s: loc.south,
          y: baseAsl - loc.curveDrop,
          rawElev: baseAsl,
          curveDrop: loc.curveDrop,
          lat,
          lon,
          key: `__sub_${road.id}_${i}_${s}`,
          overCanal,
        });
      }
      pts.push(b);
    }

    for (const p of pts) {
      if (p.key.startsWith('__sub_')) continue;
      const rec = junctions.get(p.key);
      if (rec) {
        rec.count++;
        if (halfW > rec.maxHalfW) rec.maxHalfW = halfW;
        if (layerY > rec.maxLayer) rec.maxLayer = layerY;
        if (p.y > rec.y) {
          rec.y = p.y;
          rec.rawElev = p.rawElev;
        }
      } else {
        junctions.set(p.key, {
          key: p.key,
          count: 1,
          maxHalfW: halfW,
          y: p.y,
          rawElev: p.rawElev,
          lat: p.lat,
          lon: p.lon,
          e: p.e,
          s: p.s,
          maxLayer: layerY,
          insideRoundabout: false,
        });
      }
    }

    rawRoads.push({road, pts, width, halfW, layerY});
  }

  // Bind bridge abutments to their exact connecting road elevation & mark junction trims
  const bridgeAbutments = new Map<string, number>();
  for (const ab of bridgeEndSpecs) {
    const exact = junctions.get(ab.key);
    if (exact) {
      // The short North Front span is a continuation of one road, not an intersecting street.
      // Do not trim its adjoining sidewalk merely because a bridge shares the endpoint.
      if(ab.bridgeId!=='w_1092725323')exact.count = Math.max(exact.count + 1, 2);
      if (ab.halfW > exact.maxHalfW) exact.maxHalfW = ab.halfW;
      bridgeAbutments.set(ab.key, exact.rawElev + exact.maxLayer);
      continue;
    }
    // Search nearest road node within 8 m to inherit its exact surface ASL
    let bestDist = 8.0;
    let bestAsl = ab.rawElev + ab.layerY;
    for (const node of junctions.values()) {
      const d = Math.hypot(node.e - ab.e, node.s - ab.s);
      if (d < bestDist) {
        bestDist = d;
        bestAsl = node.rawElev + node.maxLayer;
      }
    }
    bridgeAbutments.set(ab.key, bestAsl);
  }

  // Pedestrian attachments and exact same-road straight splits are not vehicle
  // intersections. Preserve all mapped bridge abutment behavior and node keys.
  normalizeVehicleJunctions(junctions,rawRoads,new Set(bridgeEndSpecs.map(ab=>ab.key)));

  // 3. Detect roundabouts FIRST and unify their ring elevation & exclusion zones
  const roundabouts: RoundaboutEnvelope[] = [];
  const roundaboutByRoad = new Map<string, RoundaboutEnvelope>();

  // Assemble exact closed multi-way cycles first. Each source retains its
  // ID and junctions, but all members reference one authoritative envelope.
  const assembled=assembleRoundaboutSources(rawRoads,anchorLat,anchorLon,metersPerLat,metersPerLon);
  const byMember=new Map(assembled.flatMap(a=>a.members.map(m=>[m.road.id,a] as const)));
  for (const r of rawRoads) {
    const group=byMember.get(r.road.id);
    if(group&&group.leader.road.id!==r.road.id)continue;
    const ringPts=group?.pts??r.pts;
    const detected=group?.info??detectRoundabout(r.road,r.pts,r.halfW);
    if(!detected)continue;
    let sumAsl = 0;
    for (const p of ringPts) sumAsl += p.rawElev;
    const avgAsl = Math.max(1.38, sumAsl / ringPts.length);
    const curveDrop = (detected.cx * detected.cx + detected.cz * detected.cz) / (2.0 * WGS84_MEAN_RADIUS);
    const curve=group?.curve??planRoundaboutCurve(r.road,r.pts,detected,r.halfW);
    const {innerRadiusM,outerRadiusM}=curve;
    const exclusionRadiusM = outerRadiusM + 1.5;

    // Flatten roundabout ring vertices to one unified smooth ring plane (zero ripples or cracks)
    // Include both original vertices at each shared member endpoint.
    for(const member of group?.members??[r])for(const p of member.pts){
      p.rawElev=avgAsl;p.y=avgAsl-p.curveDrop;
    }

    const env: RoundaboutEnvelope = {
      roadId: r.road.id,
      ...(group?{sourceRoadIds:group.members.map(m=>m.road.id)}:{}),
      info: {...detected, elev: avgAsl - curveDrop},
      curve,
      halfW: r.halfW,
      layerY: r.layerY,
      innerRadiusM,
      outerRadiusM,
      exclusionRadiusM,
      ringAslM: avgAsl + r.layerY,
      ringLocalY: avgAsl - curveDrop + r.layerY,
    };
    roundabouts.push(env);
    for(const member of group?.members??[r])roundaboutByRoad.set(member.road.id,env);
  }

  // Mark junctions falling inside roundabout footprints and snap approach endpoints to ring height
  for (const node of junctions.values()) {
    for (const rb of roundabouts) {
      const d = Math.hypot(node.e - rb.info.cx, node.s - rb.info.cz);
      if (d < rb.exclusionRadiusM) {
        node.insideRoundabout = d < rb.innerRadiusM + 0.5;
        node.y = rb.ringLocalY - node.maxLayer;
        node.rawElev = rb.ringAslM - node.maxLayer;
      }
    }
  }

  // 4. Resolve per-segment culvert crossings, roundabout exclusion zones, and dual-carriageway medians
  const culverts: CulvertCrossingSpec[] = [];
  const resolvedRoads: ResolvedRoadCorridor[] = [];

  for (const r of rawRoads) {
    const rbSelf = roundaboutByRoad.get(r.road.id) ?? null;
    const isFootway=isNonVehiclePath(r.road);
    const isMajor =
      r.road.highway === 'motorway' ||
      r.road.highway === 'trunk' ||
      r.road.highway === 'primary' ||
      r.road.highway === 'secondary';
    const isResidential =
      r.road.highway === 'tertiary' ||
      r.road.highway === 'residential' ||
      r.road.highway === 'unclassified';

    const nSegs = r.pts.length - 1;
    const sides=roadSidewalkSides(r.road,isMajor||isResidential);
    const leftEdgeMode: LateralEdgeMode[] = new Array(nSegs).fill(!isFootway&&!rbSelf&&sides.left?'sidewalk':'none');
    const rightEdgeMode: LateralEdgeMode[] = new Array(nSegs).fill(!isFootway&&!rbSelf&&sides.right?'sidewalk':'none');
    const leftSidewalkBreaks: Array<Array<[number, number]>> = Array.from({length: nSegs}, () => []);
    const rightSidewalkBreaks: Array<Array<[number, number]>> = Array.from({length: nSegs}, () => []);
    const segIsCulvert: boolean[] = new Array(nSegs).fill(false);
    const segInRoundaboutZone: boolean[] = new Array(nSegs).fill(false);

    for (let i = 0; i < nSegs; i++) {
      const a = r.pts[i];
      const b = r.pts[i + 1];
      const mx = (a.e + b.e) * 0.5;
      const mz = (a.s + b.s) * 0.5;

      // Check roundabout approach exclusion & prevent approach road vertices cutting inside central island
      if (!rbSelf) {
        for (const rb of roundabouts) {
          const da = Math.hypot(a.e - rb.info.cx, a.s - rb.info.cz);
          const db = Math.hypot(b.e - rb.info.cx, b.s - rb.info.cz);
          const dm = Math.hypot(mx - rb.info.cx, mz - rb.info.cz);
          // Finite segment distance catches crossings between endpoint and
          // midpoint samples; compact loops need no invented central island.
          if (da < rb.exclusionRadiusM || db < rb.exclusionRadiusM || dm < rb.exclusionRadiusM || pointToSegmentDist2D(rb.info.cx,rb.info.cz,a.e,a.s,b.e,b.s).dist<rb.exclusionRadiusM) {
            segInRoundaboutZone[i] = true;
            leftEdgeMode[i] = 'none';
            rightEdgeMode[i] = 'none';
            // Clamp any vertex penetrating inside central island back out onto the carriageway ring
            const minApproachR = rb.curve?.compactPaved?0:rb.innerRadiusM + 0.65;
            if (da < minApproachR && da > 0.05) {
              const s = minApproachR / da;
              a.e = rb.info.cx + (a.e - rb.info.cx) * s;
              a.s = rb.info.cz + (a.s - rb.info.cz) * s;
              a.lat = anchorLat - a.s / metersPerLat;
              a.lon = anchorLon + a.e / metersPerLon;
            }
            if (db < minApproachR && db > 0.05) {
              const s = minApproachR / db;
              b.e = rb.info.cx + (b.e - rb.info.cx) * s;
              b.s = rb.info.cz + (b.s - rb.info.cz) * s;
              b.lat = anchorLat - b.s / metersPerLat;
              b.lon = anchorLon + b.e / metersPerLon;
            }
            // Smoothly grade approach vertex into roundabout ring elevation
            if (da < rb.outerRadiusM + 1.4) {
              a.rawElev = rb.ringAslM - r.layerY;
              a.y = a.rawElev - a.curveDrop;
            }
            if (db < rb.outerRadiusM + 1.4) {
              b.rawElev = rb.ringAslM - r.layerY;
              b.y = b.rawElev - b.curveDrop;
            }
          }
        }
      }

      // Check genuine transverse road-over-canal culvert crossing & register railing breaks on waterway
      const crossed = markWaterwayCrossings(waterwayGrid, WATER_CELL, a.e, a.s, b.e, b.s, r.halfW + (isFootway?0.15:1.85), r.halfW);
      if (crossed) {
        segIsCulvert[i] = true;
        // A small roadside drain crossing is covered by the road and sidewalk; do not install parapets or cut the walkway.
        if (crossed.kind === 'drain') continue;
        // Bound support to the wet footprint, not an entire approach segment.
        const span=clipRoadToChannel(a.e,a.s,b.e,b.s,crossed);
        if(!span)continue;
        const [t0,t1]=span;
        const lerp=(x:number,y:number,t:number)=>x+(y-x)*t;
        const deckStartAsl=lerp(a.rawElev,b.rawElev,t0)+r.layerY;
        const deckEndAsl=lerp(a.rawElev,b.rawElev,t1)+r.layerY;
        culverts.push({
          roadId: r.road.id,
          ax:lerp(a.e,b.e,t0),az:lerp(a.s,b.s,t0),bx:lerp(a.e,b.e,t1),bz:lerp(a.s,b.s,t1),
          lat1:lerp(a.lat,b.lat,t0),lon1:lerp(a.lon,b.lon,t0),lat2:lerp(a.lat,b.lat,t1),lon2:lerp(a.lon,b.lon,t1),
          halfW:r.halfW,deckStartY:lerp(a.y,b.y,t0)+r.layerY,deckEndY:lerp(a.y,b.y,t1)+r.layerY,
          deckStartAsl,deckEndAsl,pedestrian:isFootway,yellowRail:isFootway&&hasObservedYellowCanalRail(crossed.waterwayId),
          waterY: crossed.waterY,
          roadName: r.road.name || 'Urban Road Culvert',
        });
      }
    }

    resolvedRoads.push({
      road: r.road,
      pts: r.pts,
      width: r.width,
      halfW: r.halfW,
      layerY: r.layerY,
      isFootway,
      isMajor,
      isResidential,
      roundabout: rbSelf,
      leftEdgeMode,
      rightEdgeMode,
      footwayVehicleCuts: isFootway && r.road.highway!=='steps' ? Array.from({length:nSegs},()=>[]) : undefined,
      leftSidewalkBreaks,
      rightSidewalkBreaks,
      segIsCulvert,
      segInRoundaboutZone,
    });
  }

  // 5. Dual-carriageway central median detection (Freetown Rd / Central American Blvd)
  const candidateMedians = resolveDualCarriagewayMedians(resolvedRoads, metersPerLat, metersPerLon, roundabouts);
  const dryMedians=resolveChannelConflicts(candidateMedians, waterwaySegments);
  // Cut actual vehicle connections through inferred islands before emission.
  const measuredPavements=resolveMeasuredPavements(chunk,resolvedRoads,toLocalRaw,metersPerLat,metersPerLon);
  // Share the exact ordinary road section context across both finite conflict
  // passes. No median is exempt solely due to way identity or direction.
  const landings=northFrontLandingSections(chunk.roads,metersPerLat,metersPerLon);
  const medians=markExposedMedianEnds(cutMedianVehicleOpenings(measuredPavements.length?suppressMeasuredMedians(dryMedians):dryMedians,resolvedRoads,{junctions,landings,roundabouts,metric:{metersPerLat,metersPerLon}},roundabouts),junctions);

  // 6. Mid-segment road crossing & T-junction sidewalk break resolution
  //    Ensures sidewalks and curbs NEVER obstruct intersecting streets!
  // Recover only measured-ring approach sidewalk intervals outside the
  // actual circulating pavement. Run after median pairing and before drain
  // inference, so final pedestrian ownership is available for enclosure. Before all vehicle,
  // measured pavement and mapped path cuts which still take precedence.
  restoreRoundaboutApproachSidewalks(resolvedRoads,roundabouts,junctions,waterwaySegments,chunk,anchorLat,anchorLon,metersPerLat,metersPerLon);
  resolveSidewalkCrossingBreaks(resolvedRoads, junctions);
  cutMeasuredPedestrianSpans(resolvedRoads,measuredPavements);
  // Resolve ownership only after all vehicle and measured pavement cuts.
  cutInferredSidewalkOverlaps(resolvedRoads);
  const inferredSidewalkRemovals=pruneIsolatedInferredSidewalks(resolvedRoads,junctions,landings);
  // Infer drainage covers only from the final finite pedestrian intervals.
  resolveDrainCovers(waterwaySegments,resolvedRoads,{junctions,landings});

  return {
    roads: resolvedRoads,
    junctions,
    roundabouts,
    waterwaySegments,
    medians,
    measuredPavements,
    inferredSidewalkRemovals,
    culverts,
    bridgeAbutments,
    toLocalRaw,
  };
}

/**
 * Spatial-hashed O(N) pass that detects every mid-segment road intersection or
 * T-junction where another roadway meets a road's sidewalk edge, inserting exact
 * normalized [t0, t1] sidewalk breaks so curbs and sidewalks never block roads.
 */
function resolveSidewalkCrossingBreaks(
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

  const CELL = 24.0;
  const grid = new Map<string, SegEntry[]>();
  const allSegs: SegEntry[] = [];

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
      const gx0 = Math.floor(entry.minX / CELL);
      const gx1 = Math.floor(entry.maxX / CELL);
      const gz0 = Math.floor(entry.minZ / CELL);
      const gz1 = Math.floor(entry.maxZ / CELL);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const k = `${gx}_${gz}`;
          let arr = grid.get(k);
          if (!arr) {
            arr = [];
            grid.set(k, arr);
          }
          arr.push(entry);
        }
      }
    }
  }

  for (const sA of allSegs) {
    const rA = roads[sA.rIdx];
    const hasLeft = rA.leftEdgeMode[sA.sIdx] === 'sidewalk';
    const hasRight = rA.rightEdgeMode[sA.sIdx] === 'sidewalk';
    if (!hasLeft && !hasRight && !rA.footwayVehicleCuts) continue;

    const ux = (sA.bx - sA.ax) / sA.len;
    const uz = (sA.bz - sA.az) / sA.len;
    const nx = -uz;
    const nz = ux;
    const tested = new Set<SegEntry>();

    const gx0 = Math.floor(sA.minX / CELL);
    const gx1 = Math.floor(sA.maxX / CELL);
    const gz0 = Math.floor(sA.minZ / CELL);
    const gz1 = Math.floor(sA.maxZ / CELL);

    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const bucket = grid.get(`${gx}_${gz}`);
        if (!bucket) continue;
        for (const sB of bucket) {
          if (sB.rIdx === sA.rIdx || tested.has(sB)) continue;
          tested.add(sB);
          if (sB.maxX < sA.minX || sB.minX > sA.maxX || sB.maxZ < sA.minZ || sB.minZ > sA.maxZ) {
            continue;
          }

          // Adjacent sections of the same verified continuation already share
          // their mitered cross-section. Independent rectangle clipping would
          // cut a false sidewalk gap at that exact seam. Other pairs still clip.
          const rB=roads[sB.rIdx];
          // A separated elevation band cannot own a ground pedestrian cut.
          if(!surfaceGradesMayMeet(rA.pts[sA.sIdx].y+rA.layerY,rA.pts[sA.sIdx+1].y+rA.layerY,
            rB.pts[sB.sIdx].y+rB.layerY,rB.pts[sB.sIdx+1].y+rB.layerY))continue;
          const shared=[rA.pts[sA.sIdx],rA.pts[sA.sIdx+1]].some(p=>{
            const c=junctions.get(p.key)?.continuation;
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
  }
}

function markWaterwayCrossings(
  waterwayGrid: Map<string, ResolvedWaterwaySegment[]>,
  cellSize: number,
  ax: number, az: number, bx: number, bz: number,
  roadHalfClearanceM: number,
  pavementHalfWidthM: number
): ResolvedWaterwaySegment | null {
  if (waterwayGrid.size === 0) return null;
  const rLen = Math.hypot(bx - ax, bz - az);
  if (rLen < 0.2) return null;
  const rUx = (bx - ax) / rLen;
  const rUz = (bz - az) / rLen;

  // Bank intersections are searched against the padded waterway grid.
  const pad = roadHalfClearanceM + 2.0;
  const gx0 = Math.floor((Math.min(ax, bx) - pad) / cellSize);
  const gx1 = Math.floor((Math.max(ax, bx) + pad) / cellSize);
  const gz0 = Math.floor((Math.min(az, bz) - pad) / cellSize);
  const gz1 = Math.floor((Math.max(az, bz) + pad) / cellSize);

  let matched: ResolvedWaterwaySegment | null = null;
  const seen = new Set<ResolvedWaterwaySegment>();

  for (let gx = gx0; gx <= gx1; gx++) {
    for (let gz = gz0; gz <= gz1; gz++) {
      const bucket = waterwayGrid.get(`${gx}_${gz}`);
      if (!bucket) continue;
      for (let i = 0; i < bucket.length; i++) {
        const w = bucket[i];
        if (seen.has(w)) continue;
        seen.add(w);

        // The road may meet a bank without crossing the canal centreline.
        // Clear actual coping footprints even at an approach ending beside water.
        const parallelDot = Math.abs(rUx * w.ux + rUz * w.uz);
        if(parallelDot>0.90){
          // Parallel pavement can conflict with one bank without touching the
          // other. Retain both sides' actual finite clearance independently.
          const banks=w.bankBreaks??(w.bankBreaks={left:[],right:[]});
          for(const side of ['left','right'] as const)banks[side].push(...corridorBankRoadBreaks(ax,az,bx,bz,roadHalfClearanceM,pavementHalfWidthM,w,side));
          continue;
        }
        w.crossingBreaks.push(...corridorBankRoadBreaks(ax,az,bx,bz,roadHalfClearanceM,pavementHalfWidthM,w));
        if(!clipRoadToChannel(ax,az,bx,bz,w))continue;
        const hit = segmentIntersect2D(ax, az, bx, bz, w.a.e, w.a.s, w.b.e, w.b.s);
        if (hit) {
          const halfT=(roadHalfClearanceM+0.15)/Math.max(0.1,w.len*Math.sqrt(1-parallelDot*parallelDot));
          w.crossingBreaks.push([Math.max(0, hit.v - halfT), Math.min(1, hit.v + halfT)]);
          matched = w;
          continue;
        }

        // Only count near-bank midpoint crossings if the road is genuinely TRANSVERSE to the canal
        // (angle > 44 deg; parallel embankment streets must NOT strip canal railings or spawn culverts!)
        if (parallelDot > 0.72) continue;

        const midX = (ax + bx) * 0.5;
        const midZ = (az + bz) * 0.5;
        const {dist, t} = pointToSegmentDist2D(midX, midZ, w.a.e, w.a.s, w.b.e, w.b.s);
        if (dist < w.halfW + 1.15) {
          const halfT=(roadHalfClearanceM+0.15)/Math.max(0.1,w.len*Math.sqrt(1-parallelDot*parallelDot));
          w.crossingBreaks.push([Math.max(0, t - halfT), Math.min(1, t + halfT)]);
          if (!matched) matched = w;
        }
      }
    }
  }
  return matched;
}

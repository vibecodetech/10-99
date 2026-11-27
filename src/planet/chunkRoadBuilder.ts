/**
 * 10-99 System B — Connected Mitered Road Network, Sidewalk, Median & Collider Builder
 *
 * Purpose:
 *   Consumes the authoritative `ResolvedChunkCorridor` topology to construct
 *   1:1 synchronized visual 3D road infrastructure AND physical colliders:
 *   gap-free mitered asphalt ribbons, circular junction pads, clean roundabout
 *   rings & approach transitions, continuous mitered outer sidewalks, shared
 *   dual-carriageway central medians, concrete canal culverts, post-junction
 *   lane markings/crosswalks, and continuous bridges/overpasses.
 * Responsibilities:
 *   - Emit every road, culvert, junction, roundabout, sidewalk, median, bridge,
 *     and overpass collider from the EXACT same resolved coordinates as the
 *     rendered meshes (zero fall-throughs, zero collider-vs-visual drift).
 *   - Keep approach sidewalks & lane markings cleanly OUTSIDE roundabouts and
 *     junction interiors, and replace colliding dual-carriageway inner slabs
 *     with coordinated curbed central medians.
 * Dependencies:
 *   - `three`, `../geospatial/geospatialPipeline.ts`, `../types.ts`,
 *     `../world/worldRegistryTypes.ts`, `./chunkCorridorTopology.ts`,
 *     `./chunkBridgeBuilder.ts`, `./chunkGeometryUtils.ts`,
 *     `./chunkRoundaboutBuilder.ts`, `./worldCollisionSystem.ts`.
 * Invariants:
 *   - Zero external runtime requests; 100% driven by Layer 2 OSM geometry.
 *   - All horizontal quads emit verified +Y upward normals (FrontSide CCW).
 * Limitations:
 *   - Multi-level stacked motorway interchanges use standard grade decks.
 */

import * as THREE from 'three';

import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import type {WalkableBridgeDeck} from '../types.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
import {buildContinuousBridge} from './chunkBridgeBuilder.ts';
import {
  resolveChunkCorridorTopology,
  type ResolvedChunkCorridor,
} from './chunkCorridorTopology.ts';
import {
  createPosNormUvBuf,
  createPosNormUvColBuf,
  pushBox,
  pushDisk,
  pushQuadUV,
  toBufferGeometry,
  toColoredBufferGeometry,
} from './chunkGeometryUtils.ts';
import {
  emitContinuousSidewalkRibbon,
  emitCrosswalk,
  emitDashedLine,
  emitEdgeLine,
  lerpPt,
} from './chunkRoadMarkings.ts';
import {
  buildRoundaboutIsland,
  type RoundaboutIslandSpec,
} from './chunkRoundaboutBuilder.ts';
import type {
  BarrierSegmentCollider,
  SurfaceDiskCollider,
  SurfaceStripCollider,
} from './worldCollisionSystem.ts';

export type {RoundaboutIslandSpec};

export interface ChunkRoadGeometries {
  asphalt: THREE.BufferGeometry | null;
  curb: THREE.BufferGeometry | null;
  redCurb: THREE.BufferGeometry | null;
  laneWhite: THREE.BufferGeometry | null;
  laneYellow: THREE.BufferGeometry | null;
  bridgeWalkways: THREE.BufferGeometry | null;
  concrete: THREE.BufferGeometry | null;
  steel: THREE.BufferGeometry | null;
  turf: THREE.BufferGeometry | null;
  flagCloth: THREE.BufferGeometry | null;
  walkableBridges: WalkableBridgeDeck[];
  roundabouts: RoundaboutIslandSpec[];
  corridor: ResolvedChunkCorridor;
  strips: SurfaceStripCollider[];
  disks: SurfaceDiskCollider[];
  barriers: BarrierSegmentCollider[];
}

export function buildChunkRoadsGeometry(
  chunk: NarcoChunkData,
  anchorLat: number,
  anchorLon: number,
  metersPerLat: number,
  metersPerLon: number,
  pipeline: GeospatialPipeline,
  preResolved?: ResolvedChunkCorridor,
  ownsRoad: (id: string) => boolean = () => true,
  ownsJunction: (key: string) => boolean = () => true
): ChunkRoadGeometries {
  const corridor =
    preResolved ??
    resolveChunkCorridorTopology(chunk, anchorLat, anchorLon, metersPerLat, metersPerLon, pipeline);

  const asphalt = createPosNormUvBuf();
  const curb = createPosNormUvBuf();
  const redCurb = createPosNormUvBuf();
  const laneWhite = createPosNormUvBuf();
  const laneYellow = createPosNormUvBuf();
  const bridgeWalkways = createPosNormUvBuf();
  const concrete = createPosNormUvBuf();
  const steel = createPosNormUvBuf();
  const turf = createPosNormUvBuf();
  const flagCloth = createPosNormUvColBuf();

  const walkableBridges: WalkableBridgeDeck[] = [];
  const roundabouts: RoundaboutIslandSpec[] = [];
  const strips: SurfaceStripCollider[] = [];
  const disks: SurfaceDiskCollider[] = [];
  const barriers: BarrierSegmentCollider[] = [];

  // Pass 1: Continuous bridges & pedestrian overpasses (with matching colliders)
  for (const road of chunk.roads) {
    if (road.coords.length < 2 || !road.bridge || !ownsRoad(road.id)) continue;
    buildContinuousBridge(road, {
      asphalt,
      bridgeWalkways,
      concrete,
      steel,
      laneWhite,
      walkableBridges,
      strips,
      barriers,
      metersPerLat,
      metersPerLon,
      bridgeAbutments: corridor.bridgeAbutments,
      toLocal: corridor.toLocalRaw,
    });
  }

  // Pass 2: Circular asphalt junction pads at shared intersection nodes + disk colliders
  for (const node of corridor.junctions.values()) {
    if (node.count < 2 || node.maxHalfW < 2.0 || node.insideRoundabout || !ownsJunction(node.key)) continue;
    const padR = node.maxHalfW * 1.1;
    const padY = node.y + node.maxLayer - 0.004;
    const padAsl = node.rawElev + node.maxLayer;
    pushDisk(asphalt, node.e, padY, node.s, padR, 16, 0.16, 0);
    disks.push({
      centerLat: node.lat,
      centerLon: node.lon,
      outerRadiusM: padR,
      innerRadiusM: 0,
      elevM: padAsl,
      kind: 'junction',
      name: 'Road Intersection',
    });
  }

  // Pass 3: Mitered road ribbons, continuous outer sidewalks, markings & roundabouts
  for (const rc of corridor.roads) {
    if (!ownsRoad(rc.road.id)) continue;
    const {road, pts, width, halfW, layerY, isFootway, isMajor, isResidential, roundabout} = rc;
    const isRoundabout = Boolean(roundabout);
    const nPts = pts.length;
    if (nPts < 2) continue;

    const isClosedLoop =
      nPts >= 4 && Math.hypot(pts[0].e - pts[nPts - 1].e, pts[0].s - pts[nPts - 1].s) < 2.2;

    const leftPts: Array<{x: number; y: number; z: number}> = [];
    const rightPts: Array<{x: number; y: number; z: number}> = [];
    const leftOuterSw: Array<{x: number; y: number; z: number; lat: number; lon: number; asl: number}> = [];
    const rightOuterSw: Array<{x: number; y: number; z: number; lat: number; lon: number; asl: number}> = [];
    const arcDist: number[] = [0];

    const swW = isMajor ? 1.55 : 1.15;
    const swStepH = 0.16;

    for (let i = 1; i < nPts; i++) {
      arcDist.push(arcDist[i - 1] + Math.hypot(pts[i].e - pts[i - 1].e, pts[i].s - pts[i - 1].s));
    }

    for (let i = 0; i < nPts; i++) {
      const p = pts[i];
      const prevIdx = i > 0 ? i - 1 : isClosedLoop ? nPts - 2 : -1;
      const nextIdx = i < nPts - 1 ? i + 1 : isClosedLoop ? 1 : -1;

      let n1x = 0;
      let n1z = 0;
      let hasPrev = false;
      if (prevIdx >= 0) {
        const dx = p.e - pts[prevIdx].e;
        const dz = p.s - pts[prevIdx].s;
        const l = Math.hypot(dx, dz);
        if (l > 0.05) {
          n1x = -dz / l;
          n1z = dx / l;
          hasPrev = true;
        }
      }

      let n2x = 0;
      let n2z = 0;
      let hasNext = false;
      if (nextIdx >= 0) {
        const dx = pts[nextIdx].e - p.e;
        const dz = pts[nextIdx].s - p.s;
        const l = Math.hypot(dx, dz);
        if (l > 0.05) {
          n2x = -dz / l;
          n2z = dx / l;
          hasNext = true;
        }
      }

      let mx = hasNext ? n2x : n1x;
      let mz = hasNext ? n2z : n1z;
      let miterFactor = 1.0;
      if (hasPrev && hasNext) {
        mx = n1x + n2x;
        mz = n1z + n2z;
        const ml = Math.hypot(mx, mz);
        if (ml < 0.15) {
          mx = n2x;
          mz = n2z;
        } else {
          mx /= ml;
          mz /= ml;
          const dot = Math.max(0.48, mx * n2x + mz * n2z);
          miterFactor = Math.min(1.75, 1.0 / dot);
        }
      }

      const ry = p.y + layerY;
      const asl = p.rawElev + layerY;
      const roadScale = halfW * miterFactor;
      const swScale = (halfW + swW) * miterFactor;

      leftPts.push({x: p.e - mx * roadScale, y: ry, z: p.s - mz * roadScale});
      rightPts.push({x: p.e + mx * roadScale, y: ry, z: p.s + mz * roadScale});
      leftOuterSw.push({
        x: p.e - mx * swScale,
        y: ry + swStepH,
        z: p.s - mz * swScale,
        lat: p.lat + (mz * (halfW + swW * 0.5)) / metersPerLat,
        lon: p.lon - (mx * (halfW + swW * 0.5)) / metersPerLon,
        asl: asl + swStepH,
      });
      rightOuterSw.push({
        x: p.e + mx * swScale,
        y: ry + swStepH,
        z: p.s + mz * swScale,
        lat: p.lat - (mz * (halfW + swW * 0.5)) / metersPerLat,
        lon: p.lon + (mx * (halfW + swW * 0.5)) / metersPerLon,
        asl: asl + swStepH,
      });
    }

    const targetRoadBuf = isFootway ? curb : asphalt;
    const roadName = road.name || (isFootway ? 'Pedestrian Path' : 'Urban Street');

    for (let i = 0; i < nPts - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const segLen = Math.hypot(b.e - a.e, b.s - a.s);
      if (segLen < 0.25) continue;

      const lA = leftPts[i];
      const rA = rightPts[i];
      const lB = leftPts[i + 1];
      const rB = rightPts[i + 1];
      // Float32 meshes must cover the exact geographical endpoint, not terminate
      // on an ambiguous raster/triangle edge. Stay within collider end slack.
      const ux = (b.e - a.e) / segLen, uz = (b.s - a.s) / segLen;
      const shift = (v: {x:number;y:number;z:number}, m:number) => ({x:v.x+ux*m,y:v.y,z:v.z+uz*m});
      const first = !isClosedLoop && i === 0 ? -0.12 : 0;
      const last = !isClosedLoop && i === nPts-2 ? 0.12 : 0;
      const ta=shift(lA,first), tb=shift(rA,first), tc=shift(rB,last), td=shift(lB,last);
      const v0 = arcDist[i] / 8.0;
      const v1 = arcDist[i + 1] / 8.0;

      // Top asphalt/pavement ribbon (+Y upward normal) + downward shoulder skirts
      const skirtDrop = rc.segIsCulvert[i] ? 0.45 : 0.30;
      pushQuadUV(targetRoadBuf, ta.x, ta.y, ta.z, tb.x, tb.y, tb.z, tc.x, tc.y, tc.z, td.x, td.y, td.z, 0, v0, 1, v1);
      pushQuadUV(targetRoadBuf, ta.x, ta.y - skirtDrop, ta.z, ta.x, ta.y, ta.z, td.x, td.y, td.z, td.x, td.y - skirtDrop, td.z, 0, v0, 0.15, v1);
      pushQuadUV(targetRoadBuf, tc.x, tc.y - skirtDrop, tc.z, tc.x, tc.y, tc.z, tb.x, tb.y, tb.z, tb.x, tb.y - skirtDrop, tb.z, 0, v0, 0.15, v1);

      // 1:1 synchronized physical road/culvert/roundabout strip collider!
      strips.push({
        lat1: a.lat,
        lon1: a.lon,
        lat2: b.lat,
        lon2: b.lon,
        halfWidthM: halfW + 0.12,
        startElevM: a.rawElev + layerY,
        endElevM: b.rawElev + layerY,
        kind: isRoundabout ? 'roundabout' : rc.segIsCulvert[i] ? 'culvert' : isFootway ? 'sidewalk' : 'road',
        roadName,
        roadWidthM: width,
      });

      if (isFootway) continue;

      const startJunc = corridor.junctions.get(a.key);
      const endJunc = corridor.junctions.get(b.key);
      const startIsJunction = (startJunc?.count ?? 1) >= 2;
      const endIsJunction = (endJunc?.count ?? 1) >= 2;

      const dx = (b.e - a.e) / segLen;
      const dz = (b.s - a.s) / segLen;
      const nx = -dz;
      const nz = dx;

      const trimStart = startIsJunction
        ? Math.min(segLen * 0.42, (startJunc?.maxHalfW ?? halfW) * 0.95)
        : 0;
      const trimEnd = endIsJunction
        ? Math.min(segLen * 0.42, (endJunc?.maxHalfW ?? halfW) * 0.95)
        : 0;
      const usableLen = segLen - trimStart - trimEnd;

      // Continuous mitered outer sidewalks cleanly broken at EVERY intersection & crossing road!
      if ((isMajor || isResidential) && !isRoundabout && !rc.segInRoundaboutZone[i] && usableLen > 1.2) {
        const s0 = trimStart / segLen;
        const s1 = 1 - trimEnd / segLen;

        if (rc.leftEdgeMode[i] === 'sidewalk') {
          const leftSpans = subtractSubIntervals(s0, s1, rc.leftSidewalkBreaks[i]);
          for (const [u0, u1] of leftSpans) {
            if ((u1 - u0) * segLen < 1.0) continue;
            emitContinuousSidewalkRibbon(
              curb,
              lerpPt(lA, lB, u0), lerpPt(lA, lB, u1),
              lerpPt(leftOuterSw[i], leftOuterSw[i + 1], u0),
              lerpPt(leftOuterSw[i], leftOuterSw[i + 1], u1),
              swStepH,
              v0 + (v1 - v0) * u0,
              v0 + (v1 - v0) * u1,
              true
            );
            strips.push({
              lat1: leftOuterSw[i].lat + (leftOuterSw[i + 1].lat - leftOuterSw[i].lat) * u0,
              lon1: leftOuterSw[i].lon + (leftOuterSw[i + 1].lon - leftOuterSw[i].lon) * u0,
              lat2: leftOuterSw[i].lat + (leftOuterSw[i + 1].lat - leftOuterSw[i].lat) * u1,
              lon2: leftOuterSw[i].lon + (leftOuterSw[i + 1].lon - leftOuterSw[i].lon) * u1,
              halfWidthM: swW * 0.55,
              startElevM: leftOuterSw[i].asl + (leftOuterSw[i + 1].asl - leftOuterSw[i].asl) * u0,
              endElevM: leftOuterSw[i].asl + (leftOuterSw[i + 1].asl - leftOuterSw[i].asl) * u1,
              kind: 'sidewalk',
              roadName: `${roadName} Sidewalk`,
              roadWidthM: swW,
            });
          }
        }

        if (rc.rightEdgeMode[i] === 'sidewalk') {
          const rightSpans = subtractSubIntervals(s0, s1, rc.rightSidewalkBreaks[i]);
          for (const [u0, u1] of rightSpans) {
            if ((u1 - u0) * segLen < 1.0) continue;
            emitContinuousSidewalkRibbon(
              curb,
              lerpPt(rA, rB, u0), lerpPt(rA, rB, u1),
              lerpPt(rightOuterSw[i], rightOuterSw[i + 1], u0),
              lerpPt(rightOuterSw[i], rightOuterSw[i + 1], u1),
              swStepH,
              v0 + (v1 - v0) * u0,
              v0 + (v1 - v0) * u1,
              false
            );
            strips.push({
              lat1: rightOuterSw[i].lat + (rightOuterSw[i + 1].lat - rightOuterSw[i].lat) * u0,
              lon1: rightOuterSw[i].lon + (rightOuterSw[i + 1].lon - rightOuterSw[i].lon) * u0,
              lat2: rightOuterSw[i].lat + (rightOuterSw[i + 1].lat - rightOuterSw[i].lat) * u1,
              lon2: rightOuterSw[i].lon + (rightOuterSw[i + 1].lon - rightOuterSw[i].lon) * u1,
              halfWidthM: swW * 0.55,
              startElevM: rightOuterSw[i].asl + (rightOuterSw[i + 1].asl - rightOuterSw[i].asl) * u0,
              endElevM: rightOuterSw[i].asl + (rightOuterSw[i + 1].asl - rightOuterSw[i].asl) * u1,
              kind: 'sidewalk',
              roadName: `${roadName} Sidewalk`,
              roadWidthM: swW,
            });
          }
        }
      }

      // Clean post-junction lane markings & zebra crosswalks (NEVER inside roundabout approaches!)
      if (usableLen > 2.2 && !rc.segInRoundaboutZone[i]) {
        const markStart = trimStart + (startIsJunction ? 0.5 : 0);
        const markEnd = segLen - trimEnd - (endIsJunction ? 0.5 : 0);
        if (markEnd > markStart + 1.2) {
          const yMark = (a.y + b.y) * 0.5 + layerY + 0.018;
          if (isRoundabout) {
            emitDashedLine(laneWhite, a, b, segLen, markStart, markEnd, nx, nz, yMark, 0.13, 3.2, 2.8);
          } else if (isMajor) {
            const isDualCarriageway =
              rc.leftEdgeMode[i] === 'median' || rc.rightEdgeMode[i] === 'median';
            if (isDualCarriageway) {
              emitDashedLine(laneWhite, a, b, segLen, markStart, markEnd, nx, nz, yMark, 0.11, 3.8, 3.4);
            } else {
              emitDashedLine(laneYellow, a, b, segLen, markStart, markEnd, nx, nz, yMark, 0.12, 4.5, 3.2);
            }
            emitEdgeLine(laneWhite, a, b, segLen, markStart, markEnd, nx, nz, halfW - 0.36, yMark, 0.11);
            emitEdgeLine(laneWhite, a, b, segLen, markStart, markEnd, nx, nz, -(halfW - 0.36), yMark, 0.11);
            if (startIsJunction && usableLen > 6.8) {
              emitCrosswalk(laneWhite, a, b, segLen, trimStart + 1.6, nx, nz, halfW - 0.6, yMark + 0.004);
            }
            if (endIsJunction && usableLen > 6.8) {
              emitCrosswalk(laneWhite, a, b, segLen, segLen - trimEnd - 1.6, nx, nz, halfW - 0.6, yMark + 0.004);
            }
          } else if (width >= 5.8 && usableLen > 5.5) {
            emitDashedLine(laneWhite, a, b, segLen, markStart, markEnd, nx, nz, yMark, 0.1, 3.0, 4.0);
          }
        }
      }
    }

    if (roundabout) {
      const island = buildRoundaboutIsland(
        road,
        roundabout.info,
        halfW,
        layerY,
        chunk.pois,
        corridor.toLocalRaw,
        {curb, redCurb, turf, concrete, steel, flagCloth}
      );
      roundabouts.push(island);
      // Full circulating roundabout carriageway + walkable central island disk colliders
      disks.push({
        centerLat: roundabout.info.lat,
        centerLon: roundabout.info.lon,
        outerRadiusM: roundabout.outerRadiusM + 0.65,
        innerRadiusM: Math.max(0, roundabout.innerRadiusM - 0.25),
        elevM: roundabout.ringAslM,
        kind: 'roundabout',
        name: island.name,
      });
      disks.push({
        centerLat: roundabout.info.lat,
        centerLon: roundabout.info.lon,
        outerRadiusM: roundabout.innerRadiusM,
        innerRadiusM: 0,
        elevM: roundabout.ringAslM + 0.26,
        kind: 'sidewalk',
        name: `${island.name} Island`,
      });
    }
  }

  // Pass 4: Coordinated dual-carriageway central medians (Freetown Rd / Central American Blvd)
  for (const med of corridor.medians) {
    if (!ownsRoad(med.roadId)) continue;
    const dx = med.bx - med.ax;
    const dz = med.bz - med.az;
    const len = Math.hypot(dx, dz);
    if (len < 1.0) continue;
    const ux = dx / len;
    const uz = dz / len;
    const mx = (med.ax + med.bx) * 0.5;
    const mz = (med.az + med.bz) * 0.5;
    const my = (med.yStart + med.yEnd) * 0.5;
    pushBox(curb, mx, my - 0.02, mz, ux, uz, med.widthM, 0.24, len + 0.14);
    if (med.widthM >= 1.65) {
      pushBox(turf, mx, my + 0.11, mz, ux, uz, med.widthM - 0.42, 0.08, len + 0.04);
    }
    strips.push({
      lat1: med.lat1,
      lon1: med.lon1,
      lat2: med.lat2,
      lon2: med.lon2,
      halfWidthM: med.widthM * 0.52,
      startElevM: med.aslStart,
      endElevM: med.aslEnd,
      kind: 'median',
      roadName: med.roadName,
      roadWidthM: med.widthM,
    });
  }

  // Pass 5: Concrete culvert support decks & flanking headwalls for roads crossing canals
  for (const cv of corridor.culverts) {
    if (!ownsRoad(cv.roadId)) continue;
    const dx = cv.bx - cv.ax;
    const dz = cv.bz - cv.az;
    const len = Math.hypot(dx, dz);
    if (len < 1.0) continue;
    const ux = dx / len;
    const uz = dz / len;
    const nx = -uz;
    const nz = ux;
    const mx = (cv.ax + cv.bx) * 0.5;
    const mz = (cv.az + cv.bz) * 0.5;
    // Concrete culvert deck soffit directly under asphalt + concrete parapet headwalls
    pushBox(concrete, mx, cv.deckY - 0.24, mz, ux, uz, cv.halfW * 2 + 0.9, 0.36, len + 0.25);
    for (const side of [-1, 1]) {
      const offM = side * (cv.halfW + 0.42);
      pushBox(
        concrete,
        mx + nx * offM,
        cv.deckY + 0.16,
        mz + nz * offM,
        ux,
        uz,
        0.34,
        0.48,
        len + 0.2
      );
      barriers.push({
        lat1: cv.lat1 - (nz * offM) / metersPerLat,
        lon1: cv.lon1 + (nx * offM) / metersPerLon,
        lat2: cv.lat2 - (nz * offM) / metersPerLat,
        lon2: cv.lon2 + (nx * offM) / metersPerLon,
        baseElevM: cv.deckAsl - 0.1,
        topElevM: cv.deckAsl + 0.48,
        thicknessM: 0.36,
        kind: 'bridge_railing',
      });
    }
  }

  return {
    asphalt: toBufferGeometry(asphalt),
    curb: toBufferGeometry(curb),
    redCurb: toBufferGeometry(redCurb),
    laneWhite: toBufferGeometry(laneWhite),
    laneYellow: toBufferGeometry(laneYellow),
    bridgeWalkways: toBufferGeometry(bridgeWalkways),
    concrete: toBufferGeometry(concrete),
    steel: toBufferGeometry(steel),
    turf: toBufferGeometry(turf),
    flagCloth: toColoredBufferGeometry(flagCloth),
    walkableBridges,
    roundabouts,
    corridor,
    strips,
    disks,
    barriers,
  };
}

function subtractSubIntervals(
  start: number,
  end: number,
  breaks: ReadonlyArray<[number, number]>
): Array<[number, number]> {
  if (breaks.length === 0) return [[start, end]];
  const sorted = [...breaks]
    .map(([a, b]): [number, number] => [Math.max(start, a), Math.min(end, b)])
    .filter(([a, b]) => b > a + 0.005)
    .sort((a, b) => a[0] - b[0]);
  if (sorted.length === 0) return [[start, end]];

  const merged: Array<[number, number]> = [];
  for (const [a, b] of sorted) {
    if (merged.length === 0 || a > merged[merged.length - 1][1]) {
      merged.push([a, b]);
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], b);
    }
  }

  const open: Array<[number, number]> = [];
  let cursor = start;
  for (const [a, b] of merged) {
    if (a > cursor + 0.01) open.push([cursor, a]);
    cursor = Math.max(cursor, b);
  }
  if (end > cursor + 0.01) open.push([cursor, end]);
  return open;
}

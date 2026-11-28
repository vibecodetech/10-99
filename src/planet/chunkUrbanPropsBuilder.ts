/**
 * 10-99 System B — Coordinated Urban Waterways, Canal Railings & Street Furniture Builder
 *
 * Purpose:
 *   Constructs chunk-local coastal seawalls, waterfront promenades, coordinated
 *   river/canal channels, canal-edge yellow safety railings (not ordinary roadside drains) (strictly anchored
 *   to validated canal coping edges with clean road-crossing breaks),
 *   streetlights, and tropical vegetation from Layer 2 OSM features.
 * Responsibilities:
 *   - Consume `ResolvedChunkCorridor` waterway segments so canal walls, coping
 *     caps, and yellow safety railings break cleanly wherever roads/bridges cross.
 *   - NEVER spawn arbitrary roadside guardrails unrelated to canals or hazards.
 *   - Emit synchronized `BarrierSegmentCollider` records for every yellow canal
 *     railing so the playable 1.8 m character cannot pass through railings.
 * Dependencies:
 *   - `three`, `../constants.ts`, `../geospatial/geospatialPipeline.ts`,
 *     `../geospatial/noise.ts`, `../world/worldRegistryTypes.ts`,
 *     `./chunkCorridorTopology.ts`, `./chunkGeometryUtils.ts`,
 *     `./chunkRoadBuilder.ts`, `./biomeGeometryFactory.ts`,
 *     `./worldCollisionSystem.ts`.
 * Invariants:
 *   - 100% deterministic from Layer 2 chunk coordinates; zero external requests.
 *   - All horizontal water/promenade quads emit verified +Y upward normals.
 * Limitations:
 *   - Utility wires between poles are omitted to avoid sub-pixel aliasing.
 */

import * as THREE from 'three';

import {WGS84_MEAN_RADIUS} from '../constants.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {hash2D} from '../geospatial/noise.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
import {
  createBroadleafCrownGeometry,
  createPalmCrownGeometry,
  createPalmTrunkGeometry,
} from './biomeGeometryFactory.ts';
import type {ResolvedChunkCorridor} from './chunkCorridorTopology.ts';
import {
  createPosNormUvBuf,
  pushBox,
  pushCylinderPillar,
  pushQuadUV,
  toBufferGeometry,
  type PosNormUvBuf,
} from './chunkGeometryUtils.ts';
import type {RoundaboutIslandSpec} from './chunkRoadBuilder.ts';
import type {
  BarrierSegmentCollider,
  SurfaceStripCollider,
} from './worldCollisionSystem.ts';

export interface ChunkUrbanPropsResult {
  waterSurface: THREE.BufferGeometry | null;
  embankmentConcrete: THREE.BufferGeometry | null;
  steelFurniture: THREE.BufferGeometry | null;
  yellowGuardrail: THREE.BufferGeometry | null;
  lampHeadGeo: THREE.BufferGeometry | null;
  palmMatrices: THREE.Matrix4[];
  treeMatrices: THREE.Matrix4[];
  shrubMatrices: THREE.Matrix4[];
  promenadeStrips: SurfaceStripCollider[];
  barriers: BarrierSegmentCollider[];
}

export interface SharedUrbanFoliageGeos {
  palmTrunk: THREE.BufferGeometry;
  palmCrown: THREE.BufferGeometry;
  treeTrunk: THREE.BufferGeometry;
  treeCrown: THREE.BufferGeometry;
  shrub: THREE.BufferGeometry;
  palmTrunkMat: THREE.MeshStandardMaterial;
  palmCrownMat: THREE.MeshStandardMaterial;
  treeTrunkMat: THREE.MeshStandardMaterial;
  treeCrownMat: THREE.MeshStandardMaterial;
  shrubMat: THREE.MeshStandardMaterial;
  lampHeadMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createSharedUrbanFoliageGeos(): SharedUrbanFoliageGeos {
  const palmTrunk = createPalmTrunkGeometry();
  const palmCrown = createPalmCrownGeometry();
  const treeTrunk = new THREE.CylinderGeometry(0.16, 0.3, 4.2, 7);
  treeTrunk.translate(0, 2.1, 0);
  const treeCrown = createBroadleafCrownGeometry();
  const shrub = new THREE.IcosahedronGeometry(0.85, 1);
  shrub.scale(1.35, 0.72, 1.35);
  shrub.translate(0, 0.45, 0);

  const palmTrunkMat = new THREE.MeshStandardMaterial({color: 0x847460, roughness: 0.9, metalness: 0.02});
  const palmCrownMat = new THREE.MeshStandardMaterial({color: 0x3b7d34, roughness: 0.68, metalness: 0.02, side: THREE.DoubleSide});
  const treeTrunkMat = new THREE.MeshStandardMaterial({color: 0x5c4634, roughness: 0.92, metalness: 0.02});
  const treeCrownMat = new THREE.MeshStandardMaterial({color: 0x2f6831, roughness: 0.76, metalness: 0.02});
  const shrubMat = new THREE.MeshStandardMaterial({color: 0x3e7e34, roughness: 0.82, metalness: 0.02});
  const lampHeadMat = new THREE.MeshStandardMaterial({color: 0xf4f1e4, emissive: 0xfff0c8, emissiveIntensity: 0.45, roughness: 0.3, metalness: 0.2});

  return {
    palmTrunk, palmCrown, treeTrunk, treeCrown, shrub,
    palmTrunkMat, palmCrownMat, treeTrunkMat, treeCrownMat, shrubMat, lampHeadMat,
    dispose: () => {
      palmTrunk.dispose();
      palmCrown.dispose();
      treeTrunk.dispose();
      treeCrown.dispose();
      shrub.dispose();
      palmTrunkMat.dispose();
      palmCrownMat.dispose();
      treeTrunkMat.dispose();
      treeCrownMat.dispose();
      shrubMat.dispose();
      lampHeadMat.dispose();
    },
  };
}

/**
 * Given crossing break intervals inside [0, 1], returns the remaining open
 * unobstructed sub-intervals where canal coping & safety railings belong.
 */
function subtractBreakIntervals(breaks: ReadonlyArray<[number, number]>): Array<[number, number]> {
  if (breaks.length === 0) return [[0, 1]];
  const sorted = [...breaks].sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const [s, e] of sorted) {
    if (merged.length === 0 || s > merged[merged.length - 1][1]) {
      merged.push([s, e]);
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], e);
    }
  }
  const open: Array<[number, number]> = [];
  let cursor = 0;
  for (const [s, e] of merged) {
    if (s > cursor + 0.02) open.push([cursor, s]);
    cursor = Math.max(cursor, e);
  }
  if (1 - cursor > 0.02) open.push([cursor, 1]);
  return open;
}

export function buildChunkUrbanProps(
  chunk: NarcoChunkData,
  roundabouts: readonly RoundaboutIslandSpec[],
  anchorLat: number,
  anchorLon: number,
  metersPerLat: number,
  metersPerLon: number,
  pipeline: GeospatialPipeline,
  corridor?: ResolvedChunkCorridor,
  ownsWaterway: (id: string) => boolean = () => true,
): ChunkUrbanPropsResult {
  const waterBuf = createPosNormUvBuf();
  const bankBuf = createPosNormUvBuf();
  const steelBuf = createPosNormUvBuf();
  const railBuf = createPosNormUvBuf();
  const lampBuf = createPosNormUvBuf();

  const palmMatrices: THREE.Matrix4[] = [];
  const treeMatrices: THREE.Matrix4[] = [];
  const shrubMatrices: THREE.Matrix4[] = [];
  const promenadeStrips: SurfaceStripCollider[] = [];
  const barriers: BarrierSegmentCollider[] = [];
  const dummy = new THREE.Object3D();

  const toLocal = (lat: number, lon: number) => {
    const east = (lon - anchorLon) * metersPerLon;
    const south = -(lat - anchorLat) * metersPerLat;
    const curveDrop = (east * east + south * south) / (2.0 * WGS84_MEAN_RADIUS);
    const elev = pipeline.sampleElevation(lat, lon) - curveDrop;
    return {east, south, elev};
  };

  const isUrbanChunk = chunk.roads.length >= 6 || chunk.buildings.length >= 12;

  // 1A. Real 3D Concrete Coastal Seawall & Seafront Promenade along urban coastlines
  let seawallLampAccum = 14;
  for (const ww of chunk.waterways) {
    if (ww.kind !== 'coastline' || ww.coords.length < 2 || !isUrbanChunk || !ownsWaterway(ww.id)) continue;
    for (let i = 0; i < ww.coords.length - 1; i++) {
      const a = toLocal(ww.coords[i][0], ww.coords[i][1]);
      const b = toLocal(ww.coords[i + 1][0], ww.coords[i + 1][1]);
      const dx = b.east - a.east;
      const dz = b.south - a.south;
      const len = Math.hypot(dx, dz);
      if (len < 0.7) continue;
      const ux = dx / len;
      const uz = dz / len;
      const landX = uz;
      const landZ = -ux;
      const seaX = -uz;
      const seaZ = ux;

      const mx = (a.east + b.east) * 0.5;
      const mz = (a.south + b.south) * 0.5;
      const curveDrop = (mx * mx + mz * mz) / (2.0 * WGS84_MEAN_RADIUS);
      const wallTopAsl = 1.42;
      const wallTopY = wallTopAsl - curveDrop;
      const wallBotY = -2.2 - curveDrop;
      const wallH = wallTopY - wallBotY;
      const promTopAsl = wallTopAsl + 0.06;

      pushBox(bankBuf, mx, (wallTopY + wallBotY) * 0.5, mz, ux, uz, 0.72, wallH, len + 0.16);
      pushBox(bankBuf, mx, wallTopY + 0.12, mz, ux, uz, 0.94, 0.24, len + 0.16);
      pushBox(bankBuf, mx + seaX * 0.85, -0.28 - curveDrop, mz + seaZ * 0.85, ux, uz, 1.15, 1.35, len + 0.12);
      pushBox(bankBuf, mx + landX * 1.65, wallTopY - 0.115, mz + landZ * 1.65, ux, uz, 2.7, 0.35, len + 0.16);

      // 1:1 synchronized seawall coping barrier & walkable seafront promenade collider
      barriers.push({
        lat1: ww.coords[i][0],
        lon1: ww.coords[i][1],
        lat2: ww.coords[i + 1][0],
        lon2: ww.coords[i + 1][1],
        baseElevM: wallTopAsl - 0.2,
        topElevM: wallTopAsl + 0.30,
        thicknessM: 0.92,
        kind: 'seawall',
      });
      promenadeStrips.push({
        lat1: ww.coords[i][0] - (landZ * 1.65) / metersPerLat,
        lon1: ww.coords[i][1] + (landX * 1.65) / metersPerLon,
        lat2: ww.coords[i + 1][0] - (landZ * 1.65) / metersPerLat,
        lon2: ww.coords[i + 1][1] + (landX * 1.65) / metersPerLon,
        halfWidthM: 1.4,
        startElevM: promTopAsl,
        endElevM: promTopAsl,
        kind: 'sidewalk',
        roadName: 'Seafront Promenade',
        roadWidthM: 2.7,
      });

      seawallLampAccum += len;
      if (seawallLampAccum >= 26.0) {
        seawallLampAccum = 0;
        emitStreetlight(steelBuf, lampBuf, mx + landX * 2.4, wallTopY + 0.05, mz + landZ * 2.4, seaX, seaZ, 6.8);
        if (palmMatrices.length < 110) {
          dummy.position.set(mx + landX * 3.8, wallTopY - 0.02, mz + landZ * 3.8);
          dummy.rotation.set(0.04, Math.atan2(seaX, seaZ), -0.02);
          dummy.scale.setScalar(0.86 + hash2D(i * 11, Math.round(mx), 29) * 0.36);
          dummy.updateMatrix();
          palmMatrices.push(dummy.matrix.clone());
        }
      }
    }
  }

  // 1B. Coordinated Rivers, Urban Canals & Drainage Channels (anchored rails + clean road breaks!)
  let arc = 0;
  const waterSegs = corridor?.waterwaySegments ?? [];
  for (const seg of waterSegs) {
    // Full corridor stays available for occupancy; only the owner emits geometry.
    if (!ownsWaterway(seg.waterwayId)) continue;
    const isRiver = seg.kind === 'river';
    const isCanalOrDrain = seg.kind === 'canal' || seg.kind === 'drain';
    // Covered roadside drainage: top slab and support share the same endpoints.
    // Do not render water, raised bank walls or rails across a walkable cover.
    if (seg.kind === 'drain' && seg.drainCover) {
      const cover=seg.drainCover, h=seg.halfW+0.24;
      pushQuadUV(bankBuf,seg.a.e-seg.nx*h,cover.startY,seg.a.s-seg.nz*h,
        seg.a.e+seg.nx*h,cover.startY,seg.a.s+seg.nz*h,
        seg.b.e+seg.nx*h,cover.endY,seg.b.s+seg.nz*h,
        seg.b.e-seg.nx*h,cover.endY,seg.b.s-seg.nz*h);
      promenadeStrips.push({lat1:seg.a.lat,lon1:seg.a.lon,lat2:seg.b.lat,lon2:seg.b.lon,
        halfWidthM:h,startElevM:cover.startAsl,endElevM:cover.endAsl,
        kind:'sidewalk',roadName:'Covered roadside drainage',roadWidthM:h*2});
      continue;
    }
    const v0 = arc * 0.1;
    const v1 = (arc + seg.len) * 0.1;
    arc += seg.len;

    // Continuous +Y upward water surface ribbon (passes cleanly under culverts/bridges!)
    pushQuadUV(
      waterBuf,
      seg.a.e - seg.nx * seg.halfW, seg.waterY, seg.a.s - seg.nz * seg.halfW,
      seg.a.e + seg.nx * seg.halfW, seg.waterY, seg.a.s + seg.nz * seg.halfW,
      seg.b.e + seg.nx * seg.halfW, seg.waterY, seg.b.s + seg.nz * seg.halfW,
      seg.b.e - seg.nx * seg.halfW, seg.waterY, seg.b.s - seg.nz * seg.halfW,
      0, v0, 1, v1
    );

    // Concrete U-channel floor slab beneath shallow urban canals/drains
    if (isCanalOrDrain) {
      const bedY = seg.waterY - (seg.kind === 'canal' ? 1.15 : 0.75);
      pushQuadUV(
        bankBuf,
        seg.a.e - seg.nx * seg.halfW, bedY, seg.a.s - seg.nz * seg.halfW,
        seg.a.e + seg.nx * seg.halfW, bedY, seg.a.s + seg.nz * seg.halfW,
        seg.b.e + seg.nx * seg.halfW, bedY, seg.b.s + seg.nz * seg.halfW,
        seg.b.e - seg.nx * seg.halfW, bedY, seg.b.s - seg.nz * seg.halfW,
        0, v0, 1, v1
      );
    }

    // Lower retaining walls run continuously below road decks; upper coping & yellow railings
    // ONLY appear on open unobstructed spans (cleanly broken across every road/bridge crossing!).
    const wallBot = seg.waterY - 1.9;
    const wallW = isRiver ? 0.85 : seg.kind === 'drain' ? 0.18 : Math.min(0.48,seg.halfW*0.45);
    const subSpans = subtractBreakIntervals(seg.crossingBreaks);
    const fullWallH = Math.max(0.85, seg.bankTopY - wallBot);
    const mxFull = (seg.a.e + seg.b.e) * 0.5;
    const mzFull = (seg.a.s + seg.b.s) * 0.5;

    for (const side of [-1, 1]) {
      const wallOff = seg.halfW + wallW * 0.45;
      // Submerged/lower retaining concrete bank wall (kept below culvert road soffit)
      const lowerTop = Math.min(seg.bankTopY - 0.18, seg.waterY + 0.95);
      const lowerH = Math.max(0.6, lowerTop - wallBot);
      pushBox(
        bankBuf,
        mxFull + side * seg.nx * wallOff,
        wallBot + lowerH * 0.5,
        mzFull + side * seg.nz * wallOff,
        seg.ux,
        seg.uz,
        wallW,
        lowerH,
        seg.len + 0.16
      );

      // Upper bank wall coping + anchored yellow canal safety railings on unobstructed spans ONLY
      for (const [t0, t1] of subSpans) {
        const subLen = (t1 - t0) * seg.len;
        if (subLen < 1.1) continue;
        const tMid = (t0 + t1) * 0.5;
        const sx = seg.a.e + (seg.b.e - seg.a.e) * tMid;
        const sz = seg.a.s + (seg.b.s - seg.a.s) * tMid;
        const wallX = sx + side * seg.nx * wallOff;
        const wallZ = sz + side * seg.nz * wallOff;

        // Upper retaining wall + coping cap flush with ground/sidewalk
        pushBox(bankBuf, wallX, wallBot + fullWallH * 0.5, wallZ, seg.ux, seg.uz, wallW, fullWallH, subLen + 0.08);
        pushBox(bankBuf, wallX, seg.bankTopY + 0.06, wallZ, seg.ux, seg.uz, wallW + 0.14, 0.12, subLen + 0.08);

        if (isUrbanChunk && seg.kind === 'canal' && subLen >= 1.8) {
          const railOff = seg.halfW + wallW * 0.45;
          const rx = sx + side * seg.nx * railOff;
          const rz = sz + side * seg.nz * railOff;
          // Seat posts 6 cm directly into coping cap (top at seg.bankTopY + 0.12) so zero gap/floating
          emitSafetyYellowRailing(railBuf, rx, seg.bankTopY + 0.08, rz, seg.ux, seg.uz, subLen);

          // 1:1 synchronized horizontal physical railing barrier collider!
          const latA = seg.a.lat + (seg.b.lat - seg.a.lat) * t0 - (side * seg.nz * railOff) / metersPerLat;
          const lonA = seg.a.lon + (seg.b.lon - seg.a.lon) * t0 + (side * seg.nx * railOff) / metersPerLon;
          const latB = seg.a.lat + (seg.b.lat - seg.a.lat) * t1 - (side * seg.nz * railOff) / metersPerLat;
          const lonB = seg.a.lon + (seg.b.lon - seg.a.lon) * t1 + (side * seg.nx * railOff) / metersPerLon;
          barriers.push({
            lat1: latA,
            lon1: lonA,
            lat2: latB,
            lon2: lonB,
            baseElevM: seg.bankTopAsl,
            topElevM: seg.bankTopAsl + 1.12,
            thicknessM: 0.22,
            kind: 'canal_railing',
          });
        }
      }
    }
  }

  // 2. Roundabout Landscaping: Royal Palms, Ornamental Shrubs & Perimeter Streetlights
  for (let rIdx = 0; rIdx < roundabouts.length; rIdx++) {
    const rb = roundabouts[rIdx];
    const palmRingR = Math.max(2.6, rb.innerRadiusM * 0.66);
    const palmCount = Math.max(4, Math.min(10, Math.round(rb.innerRadiusM * 0.42)));

    for (let i = 0; i < palmCount; i++) {
      const ang = (i / palmCount) * Math.PI * 2 + rIdx * 0.35;
      const px = rb.centerEast + Math.cos(ang) * palmRingR;
      const pz = rb.centerSouth + Math.sin(ang) * palmRingR;
      dummy.position.set(px, rb.elev + 0.18, pz);
      dummy.rotation.set(0.03, ang + 1.2, -0.02);
      dummy.scale.setScalar(0.88 + hash2D(rIdx * 17 + i, 5, 19) * 0.34);
      dummy.updateMatrix();
      palmMatrices.push(dummy.matrix.clone());
    }

    const shrubRingR = Math.max(2.0, rb.innerRadiusM - 1.75);
    const shrubCount = Math.max(8, Math.min(20, Math.round(rb.innerRadiusM * 0.85)));
    for (let i = 0; i < shrubCount; i++) {
      const ang = (i / shrubCount) * Math.PI * 2 + 0.15;
      const sx = rb.centerEast + Math.cos(ang) * shrubRingR;
      const sz = rb.centerSouth + Math.sin(ang) * shrubRingR;
      dummy.position.set(sx, rb.elev + 0.02, sz);
      dummy.rotation.set(0, ang, 0);
      dummy.scale.setScalar(0.72 + hash2D(rIdx * 29 + i, 11, 31) * 0.45);
      dummy.updateMatrix();
      shrubMatrices.push(dummy.matrix.clone());
    }

    const lampR = rb.outerRadiusM + 1.65;
    const lampCount = Math.max(4, Math.min(8, Math.round(rb.outerRadiusM * 0.25)));
    for (let i = 0; i < lampCount; i++) {
      const ang = (i / lampCount) * Math.PI * 2 + 0.25;
      const lx = rb.centerEast + Math.cos(ang) * lampR;
      const lz = rb.centerSouth + Math.sin(ang) * lampR;
      emitStreetlight(steelBuf, lampBuf, lx, rb.elev - 0.18, lz, -Math.cos(ang), -Math.sin(ang), 8.2);
    }
  }

  // 3. Roadside Streetlights & Boulevard Trees/Palms along Primary/Secondary Arterials
  //    (ONLY on outer sidewalk edges — zero random guardrails, zero lamps inside medians/roundabouts!)
  let lampTotal = 0;
  const resolvedRoads = corridor?.roads ?? [];
  for (const rc of resolvedRoads) {
    if (!rc.isMajor || rc.roundabout || rc.pts.length < 2) continue;
    const isPrimary =
      rc.road.highway === 'primary' || rc.road.highway === 'trunk' || rc.road.highway === 'motorway';
    const spacing = isPrimary ? 28.0 : 36.0;
    let accum = spacing * 0.4;

    for (let i = 0; i < rc.pts.length - 1; i++) {
      if (rc.segInRoundaboutZone[i] || rc.segIsCulvert[i]) continue;
      const a = rc.pts[i];
      const b = rc.pts[i + 1];
      const dx = b.e - a.e;
      const dz = b.s - a.s;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 2.0) continue;
      const ux = dx / segLen;
      const uz = dz / segLen;
      const nx = -uz;
      const nz = ux;

      // Pick outer sidewalk side (never spawn poles in a central median)
      const leftOk = rc.leftEdgeMode[i] === 'sidewalk';
      const rightOk = rc.rightEdgeMode[i] === 'sidewalk';
      if (!leftOk && !rightOk) continue;

      let cursor = accum;
      while (cursor <= segLen && lampTotal < 70) {
        const t = cursor / segLen;
        const px = a.e + dx * t;
        const pz = a.s + dz * t;
        const py = a.y + (b.y - a.y) * t + rc.layerY + 0.14;
        const side: -1 | 1 =
          leftOk && rightOk ? (lampTotal % 2 === 0 ? 1 : -1) : rightOk ? 1 : -1;
        emitStreetlight(steelBuf, lampBuf, px + side * nx * (rc.halfW + 1.45), py, pz + side * nz * (rc.halfW + 1.45), -side * nx, -side * nz, 8.6);
        lampTotal++;

        const treeSide: -1 | 1 =
          leftOk && rightOk ? (side === 1 ? -1 : 1) : side;
        if (palmMatrices.length < 130 && hash2D(lampTotal * 7, i * 13, 41) < 0.65) {
          const tx = px + treeSide * nx * (rc.halfW + 3.4);
          const tz = pz + treeSide * nz * (rc.halfW + 3.4);
          if (!isInsideAnyWaterway(tx, tz, waterSegs)) {
            dummy.position.set(tx, py - 0.08, tz);
            dummy.rotation.set(0, hash2D(lampTotal, 3, 17) * Math.PI * 2, 0);
            dummy.scale.setScalar(0.84 + hash2D(lampTotal, 9, 23) * 0.42);
            dummy.updateMatrix();
            if (hash2D(lampTotal, 15, 53) < 0.56) palmMatrices.push(dummy.matrix.clone());
            else treeMatrices.push(dummy.matrix.clone());
          }
        }
        cursor += spacing;
      }
      accum = cursor - segLen;
    }
  }

  // 4. Parks, Meadows & Urban Open Lots: tropical shade trees & shrubs
  for (let nIdx = 0; nIdx < chunk.naturalAreas.length; nIdx++) {
    const area = chunk.naturalAreas[nIdx];
    if (area.kind !== 'grass' && area.kind !== 'meadow' && area.kind !== 'park' && area.kind !== 'forest' && area.kind !== 'wood') continue;
    if (area.coords.length < 3 || treeMatrices.length > 135) continue;

    let cx = 0, cz = 0, cElev = 0;
    for (const pt of area.coords) {
      const l = toLocal(pt[0], pt[1]);
      cx += l.east; cz += l.south; cElev += l.elev;
    }
    cx /= area.coords.length; cz /= area.coords.length; cElev /= area.coords.length;
    if (cElev < 0.35) continue;
    if (roundabouts.some((rb) => Math.hypot(rb.centerEast - cx, rb.centerSouth - cz) < rb.outerRadiusM + 2.0)) continue;

    const treesHere = area.kind === 'forest' || area.kind === 'wood' ? 6 : 3;
    for (let k = 0; k < treesHere; k++) {
      const h1 = hash2D(nIdx * 13 + k, 7, 61), h2 = hash2D(nIdx * 13 + k, 19, 71);
      const offR = 2.0 + h1 * 8.5, ang = h2 * Math.PI * 2;
      const tx = cx + Math.cos(ang) * offR, tz = cz + Math.sin(ang) * offR;
      if (isInsideAnyWaterway(tx, tz, waterSegs)) continue;
      dummy.position.set(tx, cElev, tz);
      dummy.rotation.set(0, ang, 0);
      dummy.scale.setScalar(0.85 + h1 * 0.48);
      dummy.updateMatrix();
      if (h2 < 0.46) palmMatrices.push(dummy.matrix.clone());
      else treeMatrices.push(dummy.matrix.clone());
    }
  }

  return {
    waterSurface: toBufferGeometry(waterBuf),
    embankmentConcrete: toBufferGeometry(bankBuf),
    steelFurniture: toBufferGeometry(steelBuf),
    yellowGuardrail: toBufferGeometry(railBuf),
    lampHeadGeo: toBufferGeometry(lampBuf),
    palmMatrices, treeMatrices, shrubMatrices, promenadeStrips, barriers,
  };
}

function isInsideAnyWaterway(
  x: number, z: number,
  segs: ReadonlyArray<{a: {e: number; s: number}; b: {e: number; s: number}; halfW: number}>
): boolean {
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i], dx = s.b.e - s.a.e, dz = s.b.s - s.a.s, lenSq = dx * dx + dz * dz;
    if (lenSq < 0.1) continue;
    const t = Math.max(0, Math.min(1, ((x - s.a.e) * dx + (z - s.a.s) * dz) / lenSq));
    if (Math.hypot(x - (s.a.e + t * dx), z - (s.a.s + t * dz)) <= s.halfW + 1.8) return true;
  }
  return false;
}

function emitSafetyYellowRailing(
  railBuf: PosNormUvBuf, cx: number, baseY: number, cz: number,
  ux: number, uz: number, railLen: number
): void {
  pushBox(railBuf, cx, baseY + 0.92, cz, ux, uz, 0.08, 0.09, railLen);
  pushBox(railBuf, cx, baseY + 0.50, cz, ux, uz, 0.07, 0.07, railLen);
  const posts = Math.max(2, Math.min(18, Math.floor(railLen / 2.6) + 1));
  for (let p = 0; p < posts; p++) {
    const t = posts > 1 ? p / (posts - 1) - 0.5 : 0;
    // Extend post 0.06 m down into the concrete coping cap so it is physically anchored
    pushBox(railBuf, cx + ux * railLen * t, baseY + 0.45, cz + uz * railLen * t, ux, uz, 0.09, 1.02, 0.09);
  }
}

function emitStreetlight(
  steelBuf: PosNormUvBuf, lampBuf: PosNormUvBuf, x: number, baseY: number, z: number,
  armDirX: number, armDirZ: number, height: number
): void {
  const l = Math.hypot(armDirX, armDirZ) || 1, dx = armDirX / l, dz = armDirZ / l;
  pushCylinderPillar(steelBuf, x, baseY, z, 0.14, 0.45, 6);
  pushCylinderPillar(steelBuf, x, baseY + 0.45, z, 0.08, height - 0.45, 6);
  pushBox(steelBuf, x + dx * 0.825, baseY + height - 0.1, z + dz * 0.825, dx, dz, 0.07, 0.07, 1.65);
  pushBox(lampBuf, x + dx * 1.83, baseY + height - 0.18, z + dz * 1.83, dx, dz, 0.28, 0.11, 0.58);
}

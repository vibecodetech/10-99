/**
 * R241 waterwayJunctionOpenings.ts clips coastal structure and support; roadSurfaceTriangles.ts projects retained top; inferred riverBed owned by chunkGpuCandidate.ts. Tests waterway-junction-openings.ts; r241-waterway-junction-audit.md. Candidate.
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
 *   - Procedural props use corridorPropClearance.ts and propBuildingClearance.ts; surveyed placement
 *     and cross-chunk occupancy remain unverified. Tests: dump-truck.ts, urban-detail-repair.ts.
 * R111: chunkGpuCandidate.ts supplies shared footprint clearance without
 * changing local prop emission or urban classification.
 * File: src/planet/chunkUrbanPropsBuilder.ts; L3 transient geometry/instance buffers.
 * Consumers: chunkGpuCandidate.ts, narcoChunk3dManager.ts; tests/urban-detail-repair.ts.
 * Public: ChunkUrbanPropsResult, SharedUrbanFoliageGeos, buildChunkUrbanProps, createSharedUrbanFoliageGeos.
 * R197: transfer the original building-only clearance closure to the candidate;
 * runtime foliage occupancy and prop emission share one immutable local-frame index.
 * Reviewed-ground clearance remains separate. No new source IO or physical collision.
 * Knowledge r197-shared-prop-clearance-audit.md; changelog pending R199; integration pending.
 * Pending nativeGroundClearance.ts callback prevents procedural prop overlap
 * with reviewed native ground. Tests civil-native-occupancy.ts; source-authorized
 * furniture placement remains open. Units: local metres, ASL and WGS84 degrees.
 * No external IO; CHANGELOG.md (0.1.11-alpha).
  * v0.1.33: structural ElevationSampler supports exact revision memo and dependency tracing;
 * tests/construction-elevation-dependencies.ts. No change to terrain coordinates or units.
 * R256 implemented. biomeGeometryFactory.ts emits colored double-sided tree crowns.
 * Tests: tests/pocket-botany.ts, tests/foliage-stage-transaction.ts. ADR and map: artifacts/r256.md, CHANGELOG.md.
 */

import * as THREE from 'three';

import {WGS84_MEAN_RADIUS} from '../constants.ts';
import type {ElevationSampler} from './constructionElevationMemo.ts';
import {hash2D} from '../geospatial/noise.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
import {
  createBroadleafCrownGeometry,
  createPalmCrownGeometry,
  createPalmTrunkGeometry,
} from './biomeGeometryFactory.ts';
import {coastalWaterOpenSpans} from './waterwayJunctionOpenings.ts';
import {createRoadSurfaceProjector} from './roadSurfaceTriangles.ts';
import {emitChannelGeometry} from './chunkChannelGeometry.ts';
import {corridorPropClear} from './corridorPropClearance.ts';
import type {NativeGroundClearance} from './nativeGroundClearance.ts';
import {buildPropBuildingClearance,pointInLocalRing} from './propBuildingClearance.ts';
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
  /** Original mapped-building index; native-ground clearance is deliberately excluded. */
  buildingClear: ReturnType<typeof buildPropBuildingClearance>;
  waterSurface: THREE.BufferGeometry | null;
  /** Finite inferred tidal sediment, separate from retaining concrete. */
  riverBed?: THREE.BufferGeometry | null;
  embankmentConcrete: THREE.BufferGeometry | null;
  drainCovers: THREE.BufferGeometry | null;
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
  const treeTrunk = new THREE.CylinderGeometry(0.16, 0.3, 4.2, 12, 3);
  treeTrunk.translate(0, 2.1, 0);
  const treeCrown = createBroadleafCrownGeometry(2);
  const shrub = new THREE.IcosahedronGeometry(0.85, 1);
  shrub.scale(1.35, 0.72, 1.35);
  shrub.translate(0, 0.45, 0);

  const palmTrunkMat = new THREE.MeshStandardMaterial({color: 0x847460, roughness: 0.9, metalness: 0.02});
  const palmCrownMat = new THREE.MeshStandardMaterial({color: 0x3b7d34, roughness: 0.68, metalness: 0.02, side: THREE.DoubleSide});
  const treeTrunkMat = new THREE.MeshStandardMaterial({color: 0x5c4634, roughness: 0.92, metalness: 0.02});
  const treeCrownMat = new THREE.MeshStandardMaterial({color: 0xffffff, vertexColors:true, side:THREE.DoubleSide, roughness: 0.76, metalness: 0.02});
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

export function buildChunkUrbanProps(
  chunk: NarcoChunkData,
  roundabouts: readonly RoundaboutIslandSpec[],
  anchorLat: number,
  anchorLon: number,
  metersPerLat: number,
  metersPerLon: number,
  pipeline: ElevationSampler,
  corridor?: ResolvedChunkCorridor,
  ownsWaterway: (id: string) => boolean = () => true,
  clearanceCorridor: ResolvedChunkCorridor|undefined = corridor,
  nativeGroundClear?:NativeGroundClearance,
  clearanceBuildings:readonly NarcoChunkData['buildings'][number][]=chunk.buildings,
): ChunkUrbanPropsResult {
  const waterBuf = createPosNormUvBuf();
  const riverBedBuf = createPosNormUvBuf();
  const bankBuf = createPosNormUvBuf();
  const coverBuf = createPosNormUvBuf();
  const steelBuf = createPosNormUvBuf();
  const railBuf = createPosNormUvBuf();
  const lampBuf = createPosNormUvBuf();

  const palmMatrices: THREE.Matrix4[] = [];
  const treeMatrices: THREE.Matrix4[] = [];
  const shrubMatrices: THREE.Matrix4[] = [];
  const promenadeStrips: SurfaceStripCollider[] = [];
  const barriers: BarrierSegmentCollider[] = [];
  const dummy = new THREE.Object3D();
  // Shared ready footprints protect boundary-spanning prop placement. The
  // local source counts below still determine urban classification.
  // Reserve full foliage crown radii (including eaves), not just trunk bases.
  const buildingOnlyClear=buildPropBuildingClearance(clearanceBuildings,anchorLat,anchorLon,metersPerLat,metersPerLon);
  // Native ground owns its actual physical area. Prevent procedural props
  // from reoccupying reconstructed pavement, including outside old ribbons.
  const buildingClear=(x:number,z:number,radiusM:number)=>buildingOnlyClear(x,z,radiusM)&&
    (!nativeGroundClear||nativeGroundClear(x,z,radiusM));
  const treeClear=(x:number,z:number)=>buildingClear(x,z,5.4);
  const lampClear=(x:number,z:number)=>buildingClear(x,z,2.5);

  const toLocal = (lat: number, lon: number) => {
    const east = (lon - anchorLon) * metersPerLon;
    const south = -(lat - anchorLat) * metersPerLat;
    const curveDrop = (east * east + south * south) / (2.0 * WGS84_MEAN_RADIUS);
    const elev = pipeline.sampleElevation(lat, lon) - curveDrop;
    return {east, south, elev};
  };

  const isUrbanChunk = chunk.roads.length >= 6 || chunk.buildings.length >= 12;

  // 1A. Real 3D Concrete Coastal Seawall & Seafront Promenade along urban coastlines
  const waterSegs=corridor?.waterwaySegments??[];
  const projectTop=createRoadSurfaceProjector(anchorLat,anchorLon,metersPerLat,metersPerLon);
  let seawallLampAccum = 14;
  for (const ww of chunk.waterways) {
    if (ww.kind !== 'coastline' || ww.coords.length < 2 || !isUrbanChunk || !ownsWaterway(ww.id)) continue;
    for (let i = 0; i < ww.coords.length - 1; i++) {
      const start=toLocal(ww.coords[i][0],ww.coords[i][1]);
      const end=toLocal(ww.coords[i+1][0],ww.coords[i+1][1]);
      const spans=coastalWaterOpenSpans({a:{e:start.east,s:start.south},b:{e:end.east,s:end.south}},waterSegs);
      // Only dry finite spans own structure, collision and furniture.
      for(const [t0,t1] of spans){
      const at=(t:number)=>({east:start.east+(end.east-start.east)*t,south:start.south+(end.south-start.south)*t});
      const a=at(t0),b=at(t1);
      const latA=anchorLat-a.south/metersPerLat,lonA=anchorLon+a.east/metersPerLon;
      const latB=anchorLat-b.south/metersPerLat,lonB=anchorLon+b.east/metersPerLon;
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

      pushBox(bankBuf, mx, (wallTopY + wallBotY) * 0.5, mz, ux, uz, 0.72, wallH, len + (t0===0&&t1===1 ? 0.16 : 0));
      pushBox(bankBuf, mx, wallTopY + 0.12, mz, ux, uz, 0.94, 0.24, len + (t0===0&&t1===1 ? 0.16 : 0));
      pushBox(bankBuf, mx + seaX * 0.85, -0.28 - curveDrop, mz + seaZ * 0.85, ux, uz, 1.15, 1.35, len + (t0===0&&t1===1 ? 0.12 : 0));
      pushBox(bankBuf, mx + landX * 1.65, wallTopY - 0.115, mz + landZ * 1.65, ux, uz, 2.7, 0.35, len + (t0===0&&t1===1 ? 0.16 : 0));

      // 1:1 synchronized seawall coping barrier & walkable seafront promenade collider
      barriers.push({
        lat1: latA,
        lon1: lonA,
        lat2: latB,
        lon2: lonB,
        baseElevM: wallTopAsl - 0.2,
        topElevM: wallTopAsl + 0.30,
        thicknessM: 0.92,
        kind: 'seawall',
      });
      // Exact visible top quad, including only retained end overlap.
      const extra=t0===0&&t1===1 ? .08 : 0;
      const point=(end:number,side:number)=>({x:mx+landX*(1.65+side*1.35)+ux*end*(len/2+extra),y:wallTopY+.06,z:mz+landZ*(1.65+side*1.35)+uz*end*(len/2+extra)});
      promenadeStrips.push({
        lat1: latA - (landZ * 1.65) / metersPerLat,
        lon1: lonA + (landX * 1.65) / metersPerLon,
        lat2: latB - (landZ * 1.65) / metersPerLat,
        lon2: lonB + (landX * 1.65) / metersPerLon,
        halfWidthM: 1.35,
        startElevM: promTopAsl,
        endElevM: promTopAsl,
        kind: 'sidewalk',
        roadName: 'Seafront Promenade',
        roadWidthM: 2.7,
        triangles:projectTop(point(-1,1),point(-1,-1),point(1,-1),point(1,1)),
      });

      seawallLampAccum += len;
      if (seawallLampAccum >= 26.0) {
        seawallLampAccum = 0;
        if(lampClear(mx+landX*2.4,mz+landZ*2.4)&&!isInsideAnyWaterway(mx+landX*2.4,mz+landZ*2.4,waterSegs))emitStreetlight(steelBuf, lampBuf, mx + landX * 2.4, wallTopY + 0.05, mz + landZ * 2.4, seaX, seaZ, 6.8);
        if (palmMatrices.length < 110&&treeClear(mx+landX*3.8,mz+landZ*3.8)&&!isInsideAnyWaterway(mx+landX*3.8,mz+landZ*3.8,waterSegs)) {
          dummy.position.set(mx + landX * 3.8, wallTopY - 0.02, mz + landZ * 3.8);
          dummy.rotation.set(0.04, Math.atan2(seaX, seaZ), -0.02);
          dummy.scale.setScalar(0.86 + hash2D(i * 11, Math.round(mx), 29) * 0.36);
          dummy.updateMatrix();
          palmMatrices.push(dummy.matrix.clone());
        }
      }
      }
    }
  }

  // Use the same resolved channel spans for geometry and physical records.
  emitChannelGeometry(waterSegs,{waterBuf,bankBuf,riverBedBuf,coverBuf,railBuf,steelRailBuf:steelBuf,promenadeStrips,barriers,metersPerLat,metersPerLon,ownsWaterway});

  // 2. Roundabout Landscaping: Royal Palms, Ornamental Shrubs & Perimeter Streetlights
  for (let rIdx = 0; rIdx < roundabouts.length; rIdx++) {
    const rb = roundabouts[rIdx];
    const palmRingR = Math.max(2.6, rb.innerRadiusM * 0.66);
    const palmCount = Math.max(4, Math.min(10, Math.round(rb.innerRadiusM * 0.42)));

    for (let i = 0; i < palmCount; i++) {
      const ang = (i / palmCount) * Math.PI * 2 + rIdx * 0.35;
      const px = rb.centerEast + Math.cos(ang) * palmRingR;
      const pz = rb.centerSouth + Math.sin(ang) * palmRingR;
      if(!treeClear(px,pz))continue;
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
      if(!buildingClear(sx,sz,1.8))continue;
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
      // Radial lamp positions can coincide with connected approach roads.
      if(!corridorPropClear(clearanceCorridor,lx,lz,.45)||!lampClear(lx,lz))continue;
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
        const lx=px+side*nx*(rc.halfW+1.45),lz=pz+side*nz*(rc.halfW+1.45);
        if(corridorPropClear(clearanceCorridor,lx,lz,.45)&&lampClear(lx,lz)&&!isInsideAnyWaterway(lx,lz,waterSegs)){
          emitStreetlight(steelBuf,lampBuf,lx,py,lz,-side*nx,-side*nz,8.6);lampTotal++;
        }

        const treeSide: -1 | 1 =
          leftOk && rightOk ? (side === 1 ? -1 : 1) : side;
        if (palmMatrices.length < 130 && hash2D(lampTotal * 7, i * 13, 41) < 0.65) {
          const tx = px + treeSide * nx * (rc.halfW + 3.4);
          const tz = pz + treeSide * nz * (rc.halfW + 3.4);
          if (corridorPropClear(clearanceCorridor,tx,tz,2)&&treeClear(tx,tz)&&!isInsideAnyWaterway(tx, tz, waterSegs)) {
            // Sample the tree's actual ground rather than the neighboring road.
            const ground=toLocal(anchorLat-tz/metersPerLat,anchorLon+tx/metersPerLon).elev;
            if(ground<.35){cursor+=spacing;continue;}
            dummy.position.set(tx, ground, tz);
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

    const landRing=area.coords.map(([la,lo])=>({x:(lo-anchorLon)*metersPerLon,z:-(la-anchorLat)*metersPerLat}));
    const treesHere = area.kind === 'forest' || area.kind === 'wood' ? 6 : 3;
    for (let k = 0; k < treesHere; k++) {
      const h1 = hash2D(nIdx * 13 + k, 7, 61), h2 = hash2D(nIdx * 13 + k, 19, 71);
      const offR = 2.0 + h1 * 8.5, ang = h2 * Math.PI * 2;
      const tx = cx + Math.cos(ang) * offR, tz = cz + Math.sin(ang) * offR;
      if (!pointInLocalRing(tx,tz,landRing)||!corridorPropClear(clearanceCorridor,tx,tz,2)||!treeClear(tx,tz)||isInsideAnyWaterway(tx, tz, waterSegs)) continue;
      const ground=toLocal(anchorLat-tz/metersPerLat,anchorLon+tx/metersPerLon).elev;
      if(ground<.35)continue;
      dummy.position.set(tx, ground, tz);
      dummy.rotation.set(0, ang, 0);
      dummy.scale.setScalar(0.85 + h1 * 0.48);
      dummy.updateMatrix();
      if (h2 < 0.46) palmMatrices.push(dummy.matrix.clone());
      else treeMatrices.push(dummy.matrix.clone());
    }
  }

  return {
    // Transfer the already-built index; no second grid is needed by runtime occupancy.
    buildingClear: buildingOnlyClear,
    waterSurface: toBufferGeometry(waterBuf),
    riverBed: toBufferGeometry(riverBedBuf),
    embankmentConcrete: toBufferGeometry(bankBuf),
    drainCovers: toBufferGeometry(coverBuf),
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

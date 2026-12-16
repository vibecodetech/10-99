/**
 * R247 waterwayBoundaryLines.ts follows exact visible joined wet sections and omits covered drains. Diagnostic only, no physical changes.
 * 10-99 System B — Infrastructure Diagnostic & Collision Overlay Builder
 *
 * Purpose:
 *   Builds lightweight, toggleable Three.js diagnostic overlays per Layer 2
 *   chunk so engineers can visually inspect physical colliders, road corridor
 *   centerlines, roundabout envelopes, canal boundaries, and railing barriers
 *   directly inside the live 3D world via `F2 -> Diag`.
 * Responsibilities:
 *   - Construct translucent collider meshes from ChunkCollisionBundle; exact
 *     registered triangles for pedestrian decks, approximated ribbons for legacy strips.
 *   - Construct road topology centerlines, junction markers, and roundabout
 *     exclusion rings from `ResolvedChunkCorridor`.
 *   - Construct canal boundary & crossing-break highlights.
 * Dependencies:
 *   - `three`, `../constants.ts`, `./chunkCorridorTopology.ts`,
 *     `./worldCollisionSystem.ts`.
 * Invariants:
 *   - Constructed lazily only when diagnostic toggles are enabled.
 *   - All returned geometries are tracked and disposed on chunk eviction.
 * Limitations:
 *   - Shared diagnostic materials are owned by `NarcoChunk3dManager`.
 */

import * as THREE from 'three';

import {waterwayBoundaryLines} from './waterwayBoundaryLines.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import type {ResolvedChunkCorridor} from './chunkCorridorTopology.ts';
import type {ChunkCollisionBundle} from './worldCollisionSystem.ts';

export interface InfraDebugMaterials {
  colliderMat: THREE.MeshBasicMaterial;
  barrierMat: THREE.LineBasicMaterial;
  topologyMat: THREE.LineBasicMaterial;
  waterwayMat: THREE.LineBasicMaterial;
  dispose: () => void;
}

export function createInfraDebugMaterials(): InfraDebugMaterials {
  const colliderMat = new THREE.MeshBasicMaterial({
    color: 0x22e58b,
    transparent: true,
    opacity: 0.34,
    wireframe: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const barrierMat = new THREE.LineBasicMaterial({color: 0xff8c24});
  const topologyMat = new THREE.LineBasicMaterial({color: 0xffe44d});
  const waterwayMat = new THREE.LineBasicMaterial({color: 0x38bdf8});

  return {
    colliderMat,
    barrierMat,
    topologyMat,
    waterwayMat,
    dispose: () => {
      colliderMat.dispose();
      barrierMat.dispose();
      topologyMat.dispose();
      waterwayMat.dispose();
    },
  };
}

export interface ChunkDebugOverlays {
  collisionGroup: THREE.Group;
  topologyGroup: THREE.Group;
  waterwayGroup: THREE.Group;
  geometries: THREE.BufferGeometry[];
}

export function buildChunkDebugOverlays(
  bundle: ChunkCollisionBundle,
  corridor: ResolvedChunkCorridor,
  anchorLat: number,
  anchorLon: number,
  metersPerLat: number,
  metersPerLon: number,
  mats: InfraDebugMaterials,
  ownsWaterway:(id:string)=>boolean=()=>true
): ChunkDebugOverlays {
  const geometries: THREE.BufferGeometry[] = [];

  const toLocalAt = (lat: number, lon: number, aslM: number): [number, number, number] => {
    const e = (lon - anchorLon) * metersPerLon;
    const s = -(lat - anchorLat) * metersPerLat;
    const drop = (e * e + s * s) / (2.0 * WGS84_MEAN_RADIUS);
    return [e, aslM - drop + 0.08, s];
  };

  // 1. Physical Collision Overlay (translucent strips + disks + orange railing barrier lines)
  const collisionGroup = new THREE.Group();
  collisionGroup.name = 'InfraCollisionDebug';
  const colPositions: number[] = [];

  for (const st of bundle.strips) {
    // Exact pedestrian deck triangles are not rounded/rectangular strip caps.
    if(st.triangles){
      for(const triangle of st.triangles)for(const [lat,lon,asl] of triangle)colPositions.push(...toLocalAt(lat,lon,asl));
      continue;
    }
    const [ax, ay, az] = toLocalAt(st.lat1, st.lon1, st.startElevM);
    const [bx, by, bz] = toLocalAt(st.lat2, st.lon2, st.endElevM);
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 0.1) continue;
    const nx = (-dz / len) * st.halfWidthM;
    const nz = (dx / len) * st.halfWidthM;
    colPositions.push(
      ax - nx, ay, az - nz, ax + nx, ay, az + nz, bx + nx, by, bz + nz,
      ax - nx, ay, az - nz, bx + nx, by, bz + nz, bx - nx, by, bz - nz
    );
  }

  for (const d of bundle.disks) {
    const [cx, cy, cz] = toLocalAt(d.centerLat, d.centerLon, d.elevM);
    const segs = 20;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      if (d.innerRadiusM > 0.1) {
        colPositions.push(
          cx + c0 * d.innerRadiusM, cy, cz + s0 * d.innerRadiusM,
          cx + c0 * d.outerRadiusM, cy, cz + s0 * d.outerRadiusM,
          cx + c1 * d.outerRadiusM, cy, cz + s1 * d.outerRadiusM,
          cx + c0 * d.innerRadiusM, cy, cz + s0 * d.innerRadiusM,
          cx + c1 * d.outerRadiusM, cy, cz + s1 * d.outerRadiusM,
          cx + c1 * d.innerRadiusM, cy, cz + s1 * d.innerRadiusM
        );
      } else {
        colPositions.push(
          cx, cy, cz,
          cx + c0 * d.outerRadiusM, cy, cz + s0 * d.outerRadiusM,
          cx + c1 * d.outerRadiusM, cy, cz + s1 * d.outerRadiusM
        );
      }
    }
  }

  if (colPositions.length > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(colPositions, 3));
    geometries.push(geo);
    collisionGroup.add(new THREE.Mesh(geo, mats.colliderMat));
  }

  const barLines: number[] = [];
  for (const bar of bundle.barriers) {
    const [ax, ay, az] = toLocalAt(bar.lat1, bar.lon1, bar.topElevM);
    const [bx, by, bz] = toLocalAt(bar.lat2, bar.lon2, bar.endTopElevM??bar.topElevM);
    const [, by0] = toLocalAt(bar.lat1, bar.lon1, bar.baseElevM);
    const [, by1] = toLocalAt(bar.lat2, bar.lon2, bar.endBaseElevM??bar.baseElevM);
    barLines.push(ax, ay, az, bx, by, bz);
    barLines.push(ax, by0, az, ax, ay, az);
    barLines.push(bx, by1, bz, bx, by, bz);
  }
  for (const bld of bundle.buildings) {
    const n = bld.ring.length;
    for (let i = 0; i < n; i++) {
      const a = bld.ring[i];
      const b = bld.ring[(i + 1) % n];
      const [ax, ay0, az] = toLocalAt(a[0], a[1], bld.baseElevM + 0.4);
      const [bx, by0, bz] = toLocalAt(b[0], b[1], bld.baseElevM + 0.4);
      const [, ay1] = toLocalAt(a[0], a[1], bld.roofElevM);
      const [, by1] = toLocalAt(b[0], b[1], bld.roofElevM);
      barLines.push(ax, ay0, az, bx, by0, bz);
      barLines.push(ax, ay1, az, bx, by1, bz);
      barLines.push(ax, ay0, az, ax, ay1, az);
    }
  }
  if (barLines.length > 0) {
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.Float32BufferAttribute(barLines, 3));
    geometries.push(bGeo);
    collisionGroup.add(new THREE.LineSegments(bGeo, mats.barrierMat));
  }

  // 2. Road Topology Centerlines, Junction Crosshairs & Roundabout Exclusion Rings
  const topologyGroup = new THREE.Group();
  topologyGroup.name = 'InfraTopologyDebug';
  const topoLines: number[] = [];

  for (const rc of corridor.roads) {
    for (let i = 0; i < rc.pts.length - 1; i++) {
      const a = rc.pts[i];
      const b = rc.pts[i + 1];
      topoLines.push(a.e, a.y + rc.layerY + 0.25, a.s, b.e, b.y + rc.layerY + 0.25, b.s);
    }
  }
  for (const rb of corridor.roundabouts) {
    const segs = 28;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const y = rb.ringLocalY + 0.28;
      topoLines.push(
        rb.info.cx + Math.cos(a0) * rb.exclusionRadiusM, y, rb.info.cz + Math.sin(a0) * rb.exclusionRadiusM,
        rb.info.cx + Math.cos(a1) * rb.exclusionRadiusM, y, rb.info.cz + Math.sin(a1) * rb.exclusionRadiusM
      );
    }
  }
  if (topoLines.length > 0) {
    const tGeo = new THREE.BufferGeometry();
    tGeo.setAttribute('position', new THREE.Float32BufferAttribute(topoLines, 3));
    geometries.push(tGeo);
    topologyGroup.add(new THREE.LineSegments(tGeo, mats.topologyMat));
  }

  // 3. Waterway Channel Boundaries & Crossing Break Markers
  const waterwayGroup = new THREE.Group();
  waterwayGroup.name = 'InfraWaterwayDebug';
  // Inspect actual rendered wet edges, not flat bank-height approximations.
  const wwLines=waterwayBoundaryLines(corridor.waterwaySegments,ownsWaterway);
  if (wwLines.length > 0) {
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.Float32BufferAttribute(wwLines, 3));
    geometries.push(wGeo);
    waterwayGroup.add(new THREE.LineSegments(wGeo, mats.waterwayMat));
  }

  return {collisionGroup, topologyGroup, waterwayGroup, geometries};
}

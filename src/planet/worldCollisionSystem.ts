/**
 * 10-99 System B — Unified Infrastructure & Solid Building Physical Collision System
 *
 * Purpose:
 *   Provides a single authoritative physical collision store synchronized 1:1
 *   with every rendered road, intersection pad, roundabout carriageway,
 *   sidewalk, central median, culvert crossing, vehicular bridge, pedestrian
 *   overpass, canal/bridge safety railing, coastal seawall, and solid 3D
 *   building footprint streamed by Layer 2 chunks.
 * Responsibilities:
 *   - Register, activate, deactivate, and evict per-chunk collision bundles in
 *     lockstep with `NarcoChunk3dManager` (zero stale colliders after unload).
 *   - Index every chunk's strips, disks, barriers, and buildings into an O(1)
 *     spatial hash grid (~40 m cells) so frame collision queries never degrade
 *     in dense downtown Belize City chunks.
 *   - Resolve authoritative vertical grounding (`querySurface`) with exact 1:1
 *     analytical support; rendered-mesh parity requires independent measurement.
 *   - Resolve 2-pass iterative horizontal capsule pushout against railings,
 *     bridge parapets, seawalls, and closed 2D solid building polygons so the
 *     character is constrained by registered solid footprints and finite rail contacts.
 * Dependencies:
 *   - ../types.ts; ./finiteBarrierContact.ts; ./pedestrianDeckSupport.ts; ./cameraObstruction.ts.
 * Invariants:
 *   - NEVER uses a global flat city collision plane hack: every collider maps
 *     1:1 to a rendered structural primitive generated from the same geometry.
 *   - Ground-level surfaces register analytical support; no guarantee of
 *     non-tunneling without regression evidence.
 * Limitations:
 *   - Uses analytic WGS84 tangent-plane 2D capsules/strips/disks/polygons for
 *     local queries over active spatial cells; actual time depends on candidates.
 * File: src/planet/worldCollisionSystem.ts; owns L3 collider registry.
 * Optional sourceRoadIds associates emitted vehicle tops with native crossing
 * paint; civilCrossingMesh.ts consumes it, collision queries unchanged.
 * Consumers include characterController.ts, narcoChunk3dManager.ts and diagnostics.
 * Public camera query uses radius/altitude, not player body extents.
 * Tests: camera-clearance.ts, geodetic-bridge-traversal.ts, road-surface-parity.ts.
 * Spatial indexing includes actual triangle bounds; terrain drape excludes elevated decks.
 * v0.1.64 non-enterable drainage covers recover bodies below exact slab footprints.
 * v0.1.44 junction fan triangles from junctionPadGeometry.ts govern player/spawn
 * and terrain support; legacy analytic disks remain for roundabouts and fixtures.
 * Interior shell walls use finite barriers; floor triangles use the same support registry.
 * Tests: tests/hotel-crossings.ts; CHANGELOG.md (0.1.13-alpha).
 * buildingRoofSupport.ts uses actual roof triangles; legacy scalar fixtures remain supported.
 * Tests building-roof-parity.ts; CHANGELOG.md v0.1.19-alpha. Conservative volume margins remain.
 * Horizontal contact evidence retains one historical resolved collider for diagnostics;
 * tests/horizontal-contact-evidence.ts; no collision decision changes.
 * buildingSlabCollision.ts adds finite interior slab/head and camera contacts;
 * upper interior support is excluded from auto-spawn and terrain drape.
 * Tests building-two-storeys.ts, Issue #1; CHANGELOG.md v0.1.22-alpha.
 * v0.1.34: localWgs84Metric.ts shared with detailed geometry and camera contact;
 * conservative latitude-bound padding; local planar contact remains approximate.
 * Tests: tests/world-metric-scale.ts; polar and antimeridian indexing not implemented.
 * Status: implemented, browser camera acceptance pending.
  * Surface collision uses querySurfaceWaterway, excluding explicitly buried culverts.
 */

import {narcoHydrology} from '../world/narcoHydrology.ts';
import {localWgs84Metric} from '../geodesy/localWgs84Metric.ts';
import type {SurfaceCollisionSample, SurfaceKind} from '../types.ts';

import {finiteBarrierContact} from './finiteBarrierContact.ts';
import {cameraPointBlocked} from './cameraObstruction.ts';
import {ContactEvidenceStore,type HorizontalContactEvidence} from './horizontalContactEvidence.ts';
import {roofSupportAt,roofVolumeTopAt} from './buildingRoofSupport.ts';
import {ceilingCrossing,slabBlocksCamera} from './buildingSlabCollision.ts';
import {deckTriangleElevation,type DeckTriangle} from './pedestrianDeckSupport.ts';

const CELL_LAT = 0.00036; // ~40 m spatial hash cell height
const CELL_LON = 0.00038; // ~40 m spatial hash cell width at Belize latitude

export interface SurfaceStripCollider {
  /** Exact source road owners of native ground tops; paint association only. */
  sourceRoadIds?:readonly string[];
  lat1: number;
  lon1: number;
  lat2: number;
  lon2: number;
  halfWidthM: number;
  startElevM: number;
  endElevM: number;
  kind: Exclude<SurfaceKind, 'terrain' | 'canal_bed' | 'river_bed' | 'water_bed' | 'building_roof'>;
  roadName: string;
  roadWidthM: number;
  /** True only for elevated grade-separated pedestrian overpasses/flyovers. */
  isElevated?: boolean;
  /** Interior treads and upper slabs are not spawn destinations. */
  excludeFromSpawn?:boolean;
  /** Non-enterable drainage cover: recover below its actual top, not an underpass. */
  nonEnterableCover?:boolean;
  /** Actual slab thickness below triangle tops; finite overhead collision. */
  solidThicknessM?:number;
  /** Exact triangle footprint for switchback decks; legacy road strips omit this. */
  triangles?: readonly DeckTriangle[];
}

export interface SurfaceDiskCollider {
  centerLat: number;
  centerLon: number;
  outerRadiusM: number;
  innerRadiusM: number;
  elevM: number;
  kind: 'junction' | 'roundabout' | 'sidewalk';
  name: string;
  /** Actual emitted top fan; legacy roundabout/fixture disks retain analytic support. */
  triangles?:readonly DeckTriangle[];
}

export interface BarrierSegmentCollider {
  lat1: number;
  lon1: number;
  lat2: number;
  lon2: number;
  baseElevM: number;
  topElevM: number;
  /** End heights for grade-following barriers; flat legacy barriers omit these. */
  endBaseElevM?:number;
  endTopElevM?:number;
  thicknessM: number;
  kind: 'canal_railing' | 'bridge_railing' | 'seawall' | 'vehicle_body' | 'building_wall';
}

export interface BuildingCollider {
  id: string;
  name: string;
  /** Closed polygon footprint in WGS84 [latDeg, lonDeg] order. */
  ring: ReadonlyArray<readonly [number, number]>;
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
  baseElevM: number;
  roofElevM: number;
  /** Actual emitted roof faces; absence denotes legacy scalar fixture. */
  roofTriangles?:readonly DeckTriangle[];
  /** Constructed interior ceiling underneath the remaining solid roof volume. */
  interiorCeilingM?:number;
}

export interface ChunkCollisionBundle {
  chunkId: string;
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
  strips: SurfaceStripCollider[];
  disks: SurfaceDiskCollider[];
  barriers: BarrierSegmentCollider[];
  buildings: BuildingCollider[];
  culvertCount: number;
}

export interface CollisionStats {
  /** Historical last resolved contact, not necessarily a current obstruction. */
  lastContact?:HorizontalContactEvidence|null;
  activeChunks: number;
  stripCount: number;
  diskCount: number;
  barrierCount: number;
  buildingCount: number;
  culvertCount: number;
}

export interface HorizontalResolveResult {
  latDeg: number;
  lonDeg: number;
  blocked: boolean;
  hitKind: BarrierSegmentCollider['kind'] | 'building' | null;
  normalEast: number;
  normalNorth: number;
}

interface SpatialCell {
  strips: SurfaceStripCollider[];
  slabs:SurfaceStripCollider[];
  interiorCaps:BuildingCollider[];
  disks: SurfaceDiskCollider[];
  barriers: BarrierSegmentCollider[];
  buildings: BuildingCollider[];
}

interface IndexedChunk {
  bundle: ChunkCollisionBundle;
  cells: Map<number, SpatialCell>;
}

function packCellKey(row: number, col: number): number {
  return (row + 500_000) * 1_000_000 + (col + 500_000);
}

function getOrCreateCell(cells: Map<number, SpatialCell>, row: number, col: number): SpatialCell {
  const key = packCellKey(row, col);
  let cell = cells.get(key);
  if (!cell) {
    cell = {strips: [], slabs:[], interiorCaps:[], disks: [], barriers: [], buildings: []};
    cells.set(key, cell);
  }
  return cell;
}

function buildSpatialIndex(bundle: ChunkCollisionBundle): IndexedChunk {
  const cells = new Map<number, SpatialCell>();
  // Use conservative metric minima over chunk latitude bounds so finite
  // metre padding is not reduced at the edges of the local spatial index.
  const nearEquator=bundle.minLat<=0&&bundle.maxLat>=0?0:
    Math.abs(bundle.minLat)<Math.abs(bundle.maxLat)?bundle.minLat:bundle.maxLat;
  const farEquator=Math.abs(bundle.minLat)>Math.abs(bundle.maxLat)?bundle.minLat:bundle.maxLat;
  const mPerLat=localWgs84Metric(nearEquator).metersPerLat;
  const mPerLon=localWgs84Metric(farEquator).metersPerLon;

  for (let i = 0; i < bundle.strips.length; i++) {
    const s = bundle.strips[i];
    const padLat = (s.halfWidthM + 1.0) / mPerLat;
    const padLon = (s.halfWidthM + 1.0) / mPerLon;
    // Index triangle tips as well as legacy centreline envelopes: acute miters
    // may extend beyond the nominal strip and even into the next spatial cell.
    let minLat=Math.min(s.lat1,s.lat2),maxLat=Math.max(s.lat1,s.lat2);
    let minLon=Math.min(s.lon1,s.lon2),maxLon=Math.max(s.lon1,s.lon2);
    for(const tri of s.triangles??[])for(const [lat,lon] of tri){
      minLat=Math.min(minLat,lat);maxLat=Math.max(maxLat,lat);
      minLon=Math.min(minLon,lon);maxLon=Math.max(maxLon,lon);
    }
    const r0=Math.floor((minLat-padLat)/CELL_LAT),r1=Math.floor((maxLat+padLat)/CELL_LAT);
    const c0=Math.floor((minLon-padLon)/CELL_LON),c1=Math.floor((maxLon+padLon)/CELL_LON);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const cell=getOrCreateCell(cells,r,c);
        cell.strips.push(s);
        // Hot camera/head queries never scan unrelated road strips.
        if(s.solidThicknessM&&s.triangles)cell.slabs.push(s);
      }
    }
  }

  for (let i = 0; i < bundle.disks.length; i++) {
    const d = bundle.disks[i];
    const padLat = (d.outerRadiusM + 0.5) / mPerLat;
    const padLon = (d.outerRadiusM + 0.5) / mPerLon;
    let minLat=d.centerLat-padLat,maxLat=d.centerLat+padLat,minLon=d.centerLon-padLon,maxLon=d.centerLon+padLon;
    // Exact fan vertices can extend beyond an approximate local radius at distant anchors.
    for(const tri of d.triangles??[])for(const [lat,lon] of tri){minLat=Math.min(minLat,lat);maxLat=Math.max(maxLat,lat);minLon=Math.min(minLon,lon);maxLon=Math.max(maxLon,lon);}
    const r0 = Math.floor(minLat / CELL_LAT);
    const r1 = Math.floor(maxLat / CELL_LAT);
    const c0 = Math.floor(minLon / CELL_LON);
    const c1 = Math.floor(maxLon / CELL_LON);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        getOrCreateCell(cells, r, c).disks.push(d);
      }
    }
  }

  for (let i = 0; i < bundle.barriers.length; i++) {
    const bar = bundle.barriers[i];
    const padLat = (bar.thicknessM + 1.2) / mPerLat;
    const padLon = (bar.thicknessM + 1.2) / mPerLon;
    const r0 = Math.floor((Math.min(bar.lat1, bar.lat2) - padLat) / CELL_LAT);
    const r1 = Math.floor((Math.max(bar.lat1, bar.lat2) + padLat) / CELL_LAT);
    const c0 = Math.floor((Math.min(bar.lon1, bar.lon2) - padLon) / CELL_LON);
    const c1 = Math.floor((Math.max(bar.lon1, bar.lon2) + padLon) / CELL_LON);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        getOrCreateCell(cells, r, c).barriers.push(bar);
      }
    }
  }

  for (let i = 0; i < bundle.buildings.length; i++) {
    const b = bundle.buildings[i];
    const padLat = 1.2 / mPerLat;
    const padLon = 1.2 / mPerLon;
    // Include physical eaves in support indexing without expanding wall footprint.
    let minLat=b.minLat,maxLat=b.maxLat,minLon=b.minLon,maxLon=b.maxLon;
    for(const tri of b.roofTriangles??[])for(const [lat,lon] of tri){
      minLat=Math.min(minLat,lat);maxLat=Math.max(maxLat,lat);
      minLon=Math.min(minLon,lon);maxLon=Math.max(maxLon,lon);
    }
    const r0 = Math.floor((minLat - padLat) / CELL_LAT);
    const r1 = Math.floor((maxLat + padLat) / CELL_LAT);
    const c0 = Math.floor((minLon - padLon) / CELL_LON);
    const c1 = Math.floor((maxLon + padLon) / CELL_LON);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const cell=getOrCreateCell(cells,r,c);cell.buildings.push(b);
        if(b.interiorCeilingM!==undefined)cell.interiorCaps.push(b);
      }
    }
  }

  return {bundle, cells};
}

function isPointInPolygonDeg(
  lat: number,
  lon: number,
  ring: ReadonlyArray<readonly [number, number]>
): boolean {
  let inside = false;
  const n = ring.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const yi = ring[i][0];
    const xi = ring[i][1];
    const yj = ring[j][0];
    const xj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-15) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export class WorldCollisionSystem {
  private readonly contactEvidence=new ContactEvidenceStore();
  private readonly indexed = new Map<string, IndexedChunk>();
  private readonly activeChunkIds = new Set<string>();

  registerChunk(bundle: ChunkCollisionBundle): void {
    this.indexed.set(bundle.chunkId, buildSpatialIndex(bundle));
    this.activeChunkIds.add(bundle.chunkId);
  }

  setChunkActive(chunkId: string, active: boolean): void {
    if (active && this.indexed.has(chunkId)) {
      this.activeChunkIds.add(chunkId);
    } else {
      this.activeChunkIds.delete(chunkId);
    }
  }

  unregisterChunk(chunkId: string): void {
    this.indexed.delete(chunkId);
    this.activeChunkIds.delete(chunkId);
  }

  clear(): void {
    this.indexed.clear();
    this.activeChunkIds.clear();
  }

  /** Nearby camera sphere query uses the same active spatial registry. */
  isCameraObstructed(lat:number,lon:number,alt:number,radius=.24):boolean {
    const key=packCellKey(Math.floor(lat/CELL_LAT),Math.floor(lon/CELL_LON));
    for(const id of this.activeChunkIds){
      const cell=this.indexed.get(id)?.cells.get(key);
      if(cell&&(cameraPointBlocked(lat,lon,alt,radius,cell.barriers,cell.buildings)||
        slabBlocksCamera(cell.slabs,lat,lon,alt,radius)))return true;
    }
    return false;
  }

  /** Resolve rising head against an actual interior slab or cap. No spawn lift. */
  queryInteriorCeiling(lat:number,lon:number,fromHead:number,toHead:number):number|null{
    const key=packCellKey(Math.floor(lat/CELL_LAT),Math.floor(lon/CELL_LON));
    let best=Infinity;
    for(const id of this.activeChunkIds){
      const cell=this.indexed.get(id)?.cells.get(key);
      if(!cell)continue;
      const y=ceilingCrossing(cell.slabs,cell.interiorCaps,lat,lon,fromHead,toHead);
      if(y!==null)best=Math.min(best,y);
    }
    return Number.isFinite(best)?best:null;
  }

  getActiveBundles(): ChunkCollisionBundle[] {
    const out: ChunkCollisionBundle[] = [];
    for (const id of this.activeChunkIds) {
      const idx = this.indexed.get(id);
      if (idx) out.push(idx.bundle);
    }
    return out;
  }

  getActiveStats(): CollisionStats {
    let stripCount = 0;
    let diskCount = 0;
    let barrierCount = 0;
    let buildingCount = 0;
    let culvertCount = 0;
    for (const id of this.activeChunkIds) {
      const idx = this.indexed.get(id);
      if (!idx) continue;
      const b = idx.bundle;
      stripCount += b.strips.length;
      diskCount += b.disks.length;
      barrierCount += b.barriers.length;
      buildingCount += b.buildings.length;
      culvertCount += b.culvertCount;
    }
    return {
      lastContact:this.contactEvidence.snapshot(),
      activeChunks: this.activeChunkIds.size,
      stripCount,
      diskCount,
      barrierCount,
      buildingCount,
      culvertCount,
    };
  }

  /**
   * Fast O(1) road/junction/roundabout/sidewalk surface elevation lookup used by
   * `LocalEnvironment` so micro-terrain cleanly supports infrastructure without
   * poking through constructed asphalt or curbing.
   */
  queryInfrastructureSupportElev(latDeg: number, lonDeg: number): number | null {
    // No active detailed colliders at an exact pole; use a neutral metric
    // only when no geometry can be queried. A real polar chart is separate.
    const {metersPerLat:mPerLat,metersPerLon:mPerLon}=this.activeChunkIds.size===0?
      {metersPerLat:1,metersPerLon:1}:localWgs84Metric(latDeg);
    const cellKey = packCellKey(Math.floor(latDeg / CELL_LAT), Math.floor(lonDeg / CELL_LON));
    let best: number | null = null;

    for (const id of this.activeChunkIds) {
      const entry = this.indexed.get(id);
      if (!entry) continue;
      const cell = entry.cells.get(cellKey);
      if (!cell) continue;

      for (let i = 0; i < cell.disks.length; i++) {
        const d = cell.disks[i];
        if(d.triangles){
          const elev=deckTriangleElevation(d.triangles,latDeg,lonDeg);
          if(elev!==null&&(best===null||elev<best))best=elev;
          continue;
        }
        const dist = Math.hypot((lonDeg - d.centerLon) * mPerLon, (latDeg - d.centerLat) * mPerLat);
        if (dist <= d.outerRadiusM + 0.4 && dist >= d.innerRadiusM) {
          if (best === null || d.elevM < best) best = d.elevM;
        }
      }
      for (let i = 0; i < cell.strips.length; i++) {
        const s = cell.strips[i];
        if (s.isElevated || s.kind === 'bridge' || s.kind === 'overpass' || s.kind === 'culvert') continue;
        // Terrain draping must not infer support outside the actual road top.
        if(s.triangles){
          const elev=deckTriangleElevation(s.triangles,latDeg,lonDeg);
          if(elev!==null&&(best===null||elev<best))best=elev;
          continue;
        }
        const px = (lonDeg - s.lon1) * mPerLon;
        const py = (latDeg - s.lat1) * mPerLat;
        const dx = (s.lon2 - s.lon1) * mPerLon;
        const dy = (s.lat2 - s.lat1) * mPerLat;
        const lenSq = dx * dx + dy * dy;
        if (lenSq < 0.04) continue;
        const t = Math.max(0, Math.min(1, (px * dx + py * dy) / lenSq));
        if (Math.hypot(px - dx * t, py - dy * t) <= s.halfWidthM + 0.5) {
          const elev = s.startElevM + (s.endElevM - s.startElevM) * t;
          if (best === null || elev < best) best = elev;
        }
      }
    }
    return best;
  }

  /**
   * Returns true if (latDeg, lonDeg) lies inside or within `marginM` of any
   * active solid building footprint at `altM`.
   */
  isPointInsideBuilding(latDeg: number, lonDeg: number, altM: number, marginM = 0.35): boolean {
    // No active detailed colliders at an exact pole; use a neutral metric
    // only when no geometry can be queried. A real polar chart is separate.
    const {metersPerLat:mPerLat,metersPerLon:mPerLon}=this.activeChunkIds.size===0?
      {metersPerLat:1,metersPerLon:1}:localWgs84Metric(latDeg);
    const cellKey = packCellKey(Math.floor(latDeg / CELL_LAT), Math.floor(lonDeg / CELL_LON));
    const padLat = (marginM + 0.5) / mPerLat;
    const padLon = (marginM + 0.5) / mPerLon;
    const charFootY = altM + 0.14;
    const charHeadY = altM + 1.68;

    for (const id of this.activeChunkIds) {
      const entry = this.indexed.get(id);
      if (!entry) continue;
      const cell = entry.cells.get(cellKey);
      if (!cell) continue;
      // Entry/spawn checks must also reject the finite interior shell walls.
      if(cameraPointBlocked(latDeg,lonDeg,altM+.9,marginM,cell.barriers.filter(b=>b.kind==='building_wall'),[]))return true;
      for (let i = 0; i < cell.buildings.length; i++) {
        const b = cell.buildings[i];
        if (charHeadY < b.baseElevM || charFootY > roofVolumeTopAt(b,latDeg,lonDeg)) continue;
        if (
          latDeg < b.minLat - padLat ||
          latDeg > b.maxLat + padLat ||
          lonDeg < b.minLon - padLon ||
          lonDeg > b.maxLon + padLon
        ) {
          continue;
        }
        if (isPointInPolygonDeg(latDeg, lonDeg, b.ring)) return true;
        if (marginM > 0) {
          const ring = b.ring;
          for (let e = 0; e < ring.length; e++) {
            const p0 = ring[e];
            const p1 = ring[(e + 1) % ring.length];
            const ax = (p0[1] - lonDeg) * mPerLon;
            const ay = (p0[0] - latDeg) * mPerLat;
            const dx = (p1[1] - p0[1]) * mPerLon;
            const dy = (p1[0] - p0[0]) * mPerLat;
            const lenSq = dx * dx + dy * dy;
            if (lenSq < 0.04) continue;
            const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
            if (Math.hypot(ax + t * dx, ay + t * dy) < marginM) return true;
          }
        }
      }
    }
    return false;
  }

  /**
   * Queries the authoritative physical supporting surface at (latDeg, lonDeg)
   * using the spatial hash. This is not a rendered-mesh measurement.
   */
  querySpawnSurface(latDeg: number, lonDeg: number, rawTerrainElevM: number): SurfaceCollisionSample {
    // Spawn enumeration is deliberately distinct from directional grounding.
    return this.querySurface(latDeg, lonDeg, 0, rawTerrainElevM, true);
  }

  querySurface(
    latDeg: number,
    lonDeg: number,
    currentAltM: number,
    rawTerrainElevM: number,
    forSpawn = false
  ): SurfaceCollisionSample {
    // No active detailed colliders at an exact pole; use a neutral metric
    // only when no geometry can be queried. A real polar chart is separate.
    const {metersPerLat:mPerLat,metersPerLon:mPerLon}=this.activeChunkIds.size===0?
      {metersPerLat:1,metersPerLon:1}:localWgs84Metric(latDeg);
    const cellKey = packCellKey(Math.floor(latDeg / CELL_LAT), Math.floor(lonDeg / CELL_LON));

    let bestColliderElev = -Infinity;
    const waterway = rawTerrainElevM < 0 ? narcoHydrology.querySurfaceWaterway(latDeg, lonDeg) : null;
    let bestKind: SurfaceKind = 'terrain';
    if (rawTerrainElevM < 0) {
      bestKind = 'water_bed';
      if (waterway && waterway.distM <= waterway.halfWidthM) {
        bestKind = waterway.kind === 'river' ? 'river_bed' : 'canal_bed';
      }
    }
    let bestName: string | null = null;
    let bestWidth: number | null = null;
    let hasCollider = false;

    for (const id of this.activeChunkIds) {
      const entry = this.indexed.get(id);
      if (!entry) continue;
      const cell = entry.cells.get(cellKey);
      if (!cell) continue;

      // 1. Check circular junction & roundabout ring colliders
      for (let i = 0; i < cell.disks.length; i++) {
        const d = cell.disks[i];
        let elev:number;
        if(d.triangles){
          const hit=deckTriangleElevation(d.triangles,latDeg,lonDeg);
          if(hit===null)continue;
          elev=hit;
        }else{
          const dx = (lonDeg - d.centerLon) * mPerLon;
          const dy = (latDeg - d.centerLat) * mPerLat;
          const dist = Math.hypot(dx, dy);
          if (dist > d.outerRadiusM || dist < d.innerRadiusM) continue;
          elev=d.elevM;
        }
        // Junctions obey the same upward reach as strips.
        if (!forSpawn && elev > currentAltM + 0.32) continue;
        if (!hasCollider || elev > bestColliderElev) {
          bestColliderElev = elev;
          bestKind = d.kind;
          bestName = d.name;
          bestWidth = (d.outerRadiusM - d.innerRadiusM) * (d.innerRadiusM > 0 ? 1 : 2);
          hasCollider = true;
        }
      }

      // 2. Check oriented strip colliders (roads, culverts, sidewalks, medians, bridges, overpasses)
      for (let i = 0; i < cell.strips.length; i++) {
        const s = cell.strips[i];
        if(forSpawn&&s.excludeFromSpawn)continue;
        let elev:number;
        if(s.triangles){
          const y=deckTriangleElevation(s.triangles,latDeg,lonDeg);
          if(y===null)continue;
          elev=y;
        }else{
          const px=(lonDeg-s.lon1)*mPerLon,py=(latDeg-s.lat1)*mPerLat;
          const dx=(s.lon2-s.lon1)*mPerLon,dy=(s.lat2-s.lat1)*mPerLat;
          const lenSq=dx*dx+dy*dy;if(lenSq<0.04)continue;
          const len=Math.sqrt(lenSq),tRaw=(px*dx+py*dy)/lenSq,endSlack=0.28/len;
          if(tRaw< -endSlack||tRaw>1+endSlack)continue;
          const tc=Math.max(0,Math.min(1,tRaw));
          if(Math.hypot(px-dx*tc,py-dy*tc)>s.halfWidthM)continue;
          elev=s.startElevM+(s.endElevM-s.startElevM)*tc;
        }

        // Only explicitly non-enterable, triangle-backed drainage covers recover
        // a body trapped underneath. Real bridges/interior slabs keep step reach.
        if (!forSpawn && elev > currentAltM + 0.32 && !(s.nonEnterableCover&&s.triangles)) continue;

        if (!hasCollider || elev > bestColliderElev) {
          bestColliderElev = elev;
          bestKind = s.kind;
          bestName = s.roadName;
          bestWidth = s.roadWidthM;
          hasCollider = true;
        }
      }

      // 3. Support standing on solid building roofs if descending from above
      for (let i = 0; i < cell.buildings.length; i++) {
        const b = cell.buildings[i];
        if(forSpawn)continue;
        const roof=roofSupportAt(b,latDeg,lonDeg);
        if(roof===null||roof>currentAltM+.32)continue;
        if (!hasCollider || roof > bestColliderElev) {
          bestColliderElev = roof;
          bestKind = 'building_roof';
          bestName = b.name;
          bestWidth = null;
          hasCollider = true;
        }
      }
    }

    const finalElev = hasCollider ? bestColliderElev : rawTerrainElevM;

    return {
      elevM: finalElev,
      surfaceKind: bestKind,
      visibleElevM: null,
      colliderElevM: hasCollider ? finalElev : null,
      deltaM: null,
      roadName: bestName,
      roadWidthM: bestWidth,
      hasCollider,
    };
  }

  /**
   * Resolves horizontal movement against vertical safety barriers (canal
   * railings, bridge parapets, seawalls) AND solid 3D building footprints using
   * 2-pass iterative 2D capsule pushout so the character slides cleanly along
   * walls and railings. Limits: finite fixed-step contacts, not full 3D CCD.
   */
  resolveHorizontalMovement(
    fromLat: number,
    fromLon: number,
    toLat: number,
    toLon: number,
    altM: number,
    radiusM = 0.34
  ): HorizontalResolveResult {
    const {metersPerLat:mPerLat,metersPerLon:mPerLon}=this.activeChunkIds.size===0?
      {metersPerLat:1,metersPerLon:1}:localWgs84Metric(toLat);
    let curLat = toLat;
    let curLon = toLon;
    let blocked = false;
    let hitKind: HorizontalResolveResult['hitKind'] = null;
    let lastNx = 0;
    let lastNy = 0;

    const charFootY = altM + 0.14;
    const charHeadY = altM + 1.68;

    for (let pass = 0; pass < 2; pass++) {
      let passHit = false;
      const cellKey = packCellKey(Math.floor(curLat / CELL_LAT), Math.floor(curLon / CELL_LON));

      for (const id of this.activeChunkIds) {
        const entry = this.indexed.get(id);
        if (!entry) continue;
        const cell = entry.cells.get(cellKey);
        if (!cell) continue;

        // A. Linear barriers (canal railings, bridge parapets, coastal seawalls)
        for (let i = 0; i < cell.barriers.length; i++) {
          const bar = cell.barriers[i];
          if(charHeadY<Math.min(bar.baseElevM,bar.endBaseElevM??bar.baseElevM)||charFootY>Math.max(bar.topElevM,bar.endTopElevM??bar.topElevM))continue;

          const ax = (bar.lon1 - curLon) * mPerLon;
          const ay = (bar.lat1 - curLat) * mPerLat;
          const bx = (bar.lon2 - curLon) * mPerLon;
          const by = (bar.lat2 - curLat) * mPerLat;
          // Resolve finite contacts in metres. The original projected-endpoint
          // plane test could use a different intersection than the actual step.
          const fromX=(fromLon-curLon)*mPerLon,fromY=(fromLat-curLat)*mPerLat;
          const stepDist=Math.hypot((toLon-fromLon)*mPerLon,(toLat-fromLat)*mPerLat);
          const contact=finiteBarrierContact(ax,ay,bx,by,fromX,fromY,
            radiusM+bar.thicknessM*.5,pass===0&&stepDist<4.5);
          if(!contact)continue;
          // Height must be evaluated at the actual finite contact, especially
          // on adjacent switchback ramps at different elevations.
          const base=bar.baseElevM+((bar.endBaseElevM??bar.baseElevM)-bar.baseElevM)*contact.t;
          const top=bar.topElevM+((bar.endTopElevM??bar.topElevM)-bar.topElevM)*contact.t;
          // A short masonry sill may nearly meet the capsule's 0.14 m foot clearance
          // on a graded tread. Limit tangent tolerance to short masonry only.
          const sillTolerance=(bar.kind==='building_wall'&&top-base<=.151)? .005:0;
          if(charHeadY<base||charFootY>top||(sillTolerance>0&&charFootY>=top-sillTolerance))continue;
          this.contactEvidence.record({chunkId:id,kind:bar.kind,source:'barrier segment',lat:curLat,lon:curLon,altM,baseM:base,topM:top});
          blocked=true;passHit=true;hitKind=bar.kind;
          curLon+=contact.nx*contact.push/mPerLon;
          curLat+=contact.ny*contact.push/mPerLat;
          lastNx=contact.nx;lastNy=contact.ny;
        }

        // B. Solid 3D building polygon footprints (prevent wall penetration & interior entry)
        const bPadLat = (radiusM + 0.5) / mPerLat;
        const bPadLon = (radiusM + 0.5) / mPerLon;
        for (let i = 0; i < cell.buildings.length; i++) {
          const b = cell.buildings[i];
          if (charHeadY < b.baseElevM || charFootY > roofVolumeTopAt(b,curLat,curLon)) continue;
          if (
            curLat < b.minLat - bPadLat ||
            curLat > b.maxLat + bPadLat ||
            curLon < b.minLon - bPadLon ||
            curLon > b.maxLon + bPadLon
          ) {
            continue;
          }

          const ring = b.ring;
          const inside = isPointInPolygonDeg(curLat, curLon, ring);
          let bestDist = Infinity;
          let bestPushX = 0;
          let bestPushY = 0;

          for (let e = 0; e < ring.length; e++) {
            const p0 = ring[e];
            const p1 = ring[(e + 1) % ring.length];
            const ax = (p0[1] - curLon) * mPerLon;
            const ay = (p0[0] - curLat) * mPerLat;
            const dx = (p1[1] - p0[1]) * mPerLon;
            const dy = (p1[0] - p0[0]) * mPerLat;
            const lenSq = dx * dx + dy * dy;
            if (lenSq < 0.04) continue;

            const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
            const cx = ax + t * dx;
            const cy = ay + t * dy;
            const dist = Math.hypot(cx, cy);

            if (inside) {
              if (dist < bestDist) {
                bestDist = dist;
                if (dist > 1e-4) {
                  // Push from interior point outward across nearest edge
                  bestPushX = (cx / dist) * (dist + radiusM + 0.04);
                  bestPushY = (cy / dist) * (dist + radiusM + 0.04);
                } else {
                  const len = Math.sqrt(lenSq);
                  bestPushX = (dy / len) * (radiusM + 0.05);
                  bestPushY = (-dx / len) * (radiusM + 0.05);
                }
              }
            } else if (dist < radiusM) {
              blocked = true;
              passHit = true;
              hitKind = 'building';
              this.contactEvidence.record({chunkId:id,kind:'building',source:b.id+' '+b.name,lat:curLat,lon:curLon,altM,baseM:b.baseElevM,topM:roofVolumeTopAt(b,curLat,curLon)});
              let nx: number;
              let ny: number;
              if (dist > 1e-4) {
                // Vector from closest edge point toward player
                nx = -cx / dist;
                ny = -cy / dist;
              } else {
                const len = Math.sqrt(lenSq);
                nx = dy / len;
                ny = -dx / len;
              }
              const push = radiusM - dist + 0.015;
              curLon += (nx * push) / mPerLon;
              curLat += (ny * push) / mPerLat;
              lastNx = nx;
              lastNy = ny;
            }
          }

          if (inside && bestDist < Infinity) {
            blocked = true;
            passHit = true;
            hitKind = 'building';
            this.contactEvidence.record({chunkId:id,kind:'building',source:b.id+' '+b.name,lat:curLat,lon:curLon,altM,baseM:b.baseElevM,topM:roofVolumeTopAt(b,curLat,curLon)});
            curLon += bestPushX / mPerLon;
            curLat += bestPushY / mPerLat;
            const pl = Math.hypot(bestPushX, bestPushY) || 1;
            lastNx = bestPushX / pl;
            lastNy = bestPushY / pl;
          }
        }
      }

      if (!passHit) break;
    }

    return {
      latDeg: curLat,
      lonDeg: curLon,
      blocked,
      hitKind,
      normalEast: lastNx,
      normalNorth: lastNy,
    };
  }
}

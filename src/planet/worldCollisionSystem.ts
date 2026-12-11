/**
 * File: src/planet/worldCollisionSystem.ts — Unified Infrastructure & Solid Building Physical Collision System
 *
 * Purpose:
 *   Provides the shared physical collision store for registered road,
 *   intersection pad, roundabout carriageway,
 *   sidewalk, central median, culvert crossing, vehicular bridge, pedestrian
 *   overpass, canal/bridge safety railing, coastal seawall, and solid 3D
 *   building footprint streamed by Layer 2 chunks.
 * Responsibilities:
 *   - Register, activate, deactivate, and evict per-chunk collision bundles in
 *     coordination with `NarcoChunk3dManager`; explicit unregister removes ownership.
 *   - Index registered strips, disks, barriers and buildings into angular cells;
 *     lookup is hash-based, total query work depends on active candidates.
 *   - Resolve vertical grounding (`querySurface`) from registered analytic
 *     and triangle support; mesh parity requires independent measurement.
 *   - Delegate ordered horizontal contacts and overlap recovery against railings,
 *     bridge parapets, seawalls, and closed 2D solid building polygons so the
 *     character is constrained by registered solid footprints and finite rail contacts.
 * Dependencies:
 *   - ./horizontalCollisionResolution.ts; ./worldCollisionIndex.ts;
 *     ./worldCollisionTypes.ts; ./collisionCellCoverage.ts; ./collisionQueryInput.ts;
 *     ./pedestrianDeckSupport.ts; ./cameraObstruction.ts;
 *     ./horizontalContactEvidence.ts; ./buildingRoofSupport.ts;
 *     ./buildingSlabCollision.ts; ./collisionFootprintMath.ts;
 *     ./surfaceTopElevation.ts; ../geodesy/localWgs84Metric.ts; ../world/narcoHydrology.ts;
 *     ../world/legacyTerrainSupport.ts; ../geospatial/urbanTerrainPolicy.ts; ../types.ts.
 * R43 horizontal admission clips graded barrier heights before finite contact.
 * R87: installPrepared accepts prebuilt worldCollisionIndex.ts data for
 * detached neighborhood construction; registerChunk remains compatible.
 * R174: only authentic immutable preparations may be installed; active bundles
 * expose typed read-only frozen snapshots; builders retain mutable input types.
 * Tests tests/prepared-collision-ownership.ts; artifacts/r174-prepared-index-audit.md.
 * Invariants:
 *   - No global flat-city collision override; registered source/derived geometry
 *     and the terrain fallback determine physical queries.
 *   - Actual triangles override analytic tops; no guarantee of
 *     non-tunneling without regression evidence.
 * Limitations:
 *   - Uses analytic WGS84 tangent-plane 2D capsules/strips/disks/polygons for
 *     local queries over active spatial cells; actual time depends on candidates.
 * File: src/planet/worldCollisionSystem.ts; owns L3 collider registry.
 * Optional sourceRoadIds associates emitted vehicle tops with native crossing
 * paint; civilCrossingMesh.ts consumes it, collision queries unchanged.
 * Consumers: characterController.ts, characterCamera.ts, characterSpawnLocation.ts, dumpTruckWorld.ts;
 * narcoChunk3dManager.ts and diagnostics; exact file-level links: artifacts/generated-file-map.md.
 * Public WorldCollisionSystem registry/lifecycle, support, spawn, camera, ceiling and movement APIs.
 * WGS84 degrees, metres legacy game ASL. Synchronous queries; no IO or mesh construction.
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
 * R42: worldCollisionTypes.ts owns data contracts, worldCollisionIndex.ts owns
 * cell construction, horizontalCollisionResolution.ts owns finite movement
 * contacts, collisionFootprintMath.ts owns the shared containment predicate.
 * Registry owns activation, lifecycle and support/ceiling/camera queries;
 * public types and movement API remain compatible. Short-step barrier coverage
 * crosses cell seams and detects missed side/cap sweeps.
 * Tests finite-barrier-sweep.ts; full polygon CCD and browser remain pending.
 * Tests: graded-barrier-sweep.ts, finite-barrier-radius-coverage.ts.
 * Knowledge: geodesy-physics.md, consolidated-repair-working.md; CHANGELOG.md.
 * R44: global firstBarrierEntry.ts arbitration before horizontal recovery;
 * fixed-height finite first entry, initial overlap gate, no within-step slide.
 * Tests: ordered-barrier-entry.ts; residual polygon/multi-overlap recovery pending.
 * Status: R174 scoped candidate; pinned application and owner acceptance pending.
 * R88: legacyTerrainSupport.ts shares provisional mapped bed/stage classification
 * with terrainSampleCore.ts; retain stage alongside elevated collider support.
 * Surface collision uses querySurfaceWaterway, excluding explicitly buried culverts.
 * R89: surfaceTopElevation.ts shares physical top containment with terrain
 * seating, removing the separate analytic seating apron; lowest ground top
 * vs reachable highest collider ownership remains intentionally distinct.
 * R96: optional resident dry terrain fallback from LocalEnvironment; never replaces
 * eligible infrastructure or changes raw water-stage classification. The provider
 * admits only revision-current unmasked local triangles; no L2 source mutation.
 * Tests: tests/micro-terrain-seating.ts, tests/local-terrain-surface.ts; historical R89/R96 registers.
 * R166: vertical eligibility precedes per-collection triangle reduction; ground
 * seating uses the lowest actual top and directional support the highest reachable.
 * Keep spawn, wet fallback, cover recovery and roof volume semantics unchanged.
 * R168: reject nonfinite directional altitude before querying any candidate;
 * spawn remains explicitly unbounded. Tests tests/layered-surface-support.ts;
 * artifacts/r166-layered-support-audit.md, r168-vertical-query-audit.md.
 * R169: all public physical queries admit canonical coordinates, used finite
 * heights and nonnegative radii/margins before lookup. Invalid input throws;
 * empty/inactive registries do not bypass admission. Query-only contract, not
 * collider admission or polar/seam redesign. Tests tests/collision-query-admission.ts;
 * artifacts/r169-collision-query-audit.md, r169-dependency-delta.md.
 */

import {narcoHydrology} from '../world/narcoHydrology.ts';
import {classifyLegacyTerrainSupport,type LegacyTerrainSupport} from '../world/legacyTerrainSupport.ts';
import {inBelizeCityTerrainRegion} from '../geospatial/urbanTerrainPolicy.ts';
import {localWgs84Metric} from '../geodesy/localWgs84Metric.ts';
import type {SurfaceCollisionSample, SurfaceKind} from '../types.ts';

import {CELL_LAT,CELL_LON,packCellKey} from './collisionCellCoverage.ts';
import {requireCollisionPosition,requireCollisionHeight,requireCollisionRadius} from './collisionQueryInput.ts';
import {cameraPointBlocked} from './cameraObstruction.ts';
import {ContactEvidenceStore} from './horizontalContactEvidence.ts';
import {roofSupportAt,roofVolumeTopAt} from './buildingRoofSupport.ts';
import {ceilingCrossing,slabBlocksCamera} from './buildingSlabCollision.ts';
import {diskTopElevation,stripTopElevation} from './surfaceTopElevation.ts';
import type {SurfaceElevationSelection} from './pedestrianDeckSupport.ts';


import {buildSpatialIndex,requirePreparedCollisionIndex,type IndexedChunk} from './worldCollisionIndex.ts';
import {isPointInPolygonDeg} from './collisionFootprintMath.ts';
import {resolveHorizontalContact} from './horizontalCollisionResolution.ts';
import type {CollisionBundleSnapshot,CollisionStats,HorizontalResolveResult} from './worldCollisionTypes.ts';
// Existing builders and tests import these contracts from the registry facade.
export type {SurfaceStripCollider,SurfaceDiskCollider,BarrierSegmentCollider,BuildingCollider,
  ChunkCollisionBundle,CollisionBundleSnapshot,CollisionStats,HorizontalResolveResult} from './worldCollisionTypes.ts';

export class WorldCollisionSystem {
  private readonly contactEvidence=new ContactEvidenceStore();
  private readonly indexed = new Map<string, IndexedChunk>();
  private readonly activeChunkIds = new Set<string>();
  private localTerrainFallback:((lat:number,lon:number)=>number|null)|null=null;

  /** Bind the local patch owner, not an independent terrain source. Chunk cache
   * flushes retain this binding; the owner withdraws stale/hidden patch admission. */
  setLocalTerrainFallback(query:((lat:number,lon:number)=>number|null)|null):void{
    this.localTerrainFallback=query;
  }

  registerChunk(bundle: CollisionBundleSnapshot): void {
    this.installPrepared(buildSpatialIndex(bundle));
  }

  /** The ground-only query is also used by the vehicle chase camera; retain
   * registered obstacle handling in the existing separate camera query. */
  queryTerrainElevation(lat:number,lon:number,rawTerrainElevM:number):number{
    // Admit the request before any hydrology/cache lookup.
    requireCollisionPosition(lat,lon);
    requireCollisionHeight(rawTerrainElevM,'raw terrain elevation');
    const ground=classifyLegacyTerrainSupport(rawTerrainElevM,
      narcoHydrology.querySurfaceWaterway(lat,lon),inBelizeCityTerrainRegion(lat,lon));
    return this.resolveTerrainFallback(lat,lon,ground);
  }

  private resolveTerrainFallback(lat:number,lon:number,ground:LegacyTerrainSupport):number{
    // Wet beds retain the classified physical source. Dry terrain may admit
    // an exact resident local triangle, but never changes the underlying stage.
    const localElev=ground.kind==='terrain'?this.localTerrainFallback?.(lat,lon)??null:null;
    if(localElev!==null&&!Number.isFinite(localElev))throw new Error('Invalid local terrain fallback elevation');
    return localElev??ground.elevM;
  }

  /** Publish a fully constructed detached index without further geometry work. */
  installPrepared(index:IndexedChunk):void {
    // Admission must precede any registry mutation, including activation.
    requirePreparedCollisionIndex(index);
    this.indexed.set(index.bundle.chunkId,index);
    this.activeChunkIds.add(index.bundle.chunkId);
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
    // A malformed sphere is not an unobstructed camera.
    requireCollisionPosition(lat,lon);
    requireCollisionHeight(alt,'camera altitude');
    requireCollisionRadius(radius,'camera radius');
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
    // Both head samples are required; valid descending motion still returns no ceiling.
    requireCollisionPosition(lat,lon);
    requireCollisionHeight(fromHead,'initial head elevation');
    requireCollisionHeight(toHead,'target head elevation');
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

  /** Return a fresh list of immutable physical snapshots; no caller-owned alias. */
  getActiveBundles(): CollisionBundleSnapshot[] {
    const out: CollisionBundleSnapshot[] = [];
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
   * Spatially indexed ground-top elevation lookup used by
   * `LocalEnvironment` so micro-terrain cleanly supports infrastructure without
   * poking through constructed asphalt or curbing.
   */
  queryInfrastructureSupportElev(latDeg: number, lonDeg: number): number | null {
    // A missing candidate must not mask invalid coordinates.
    requireCollisionPosition(latDeg,lonDeg);
    // No active detailed colliders at an exact pole; use a neutral metric
    // only when no geometry can be queried. A real polar chart is separate.
    const {metersPerLat:mPerLat,metersPerLon:mPerLon}=this.activeChunkIds.size===0?
      {metersPerLat:1,metersPerLon:1}:localWgs84Metric(latDeg);
    const cellKey = packCellKey(Math.floor(latDeg / CELL_LAT), Math.floor(lonDeg / CELL_LON));
    let best: number | null = null;
    const groundTop:SurfaceElevationSelection={lowest:true};

    for (const id of this.activeChunkIds) {
      const entry = this.indexed.get(id);
      if (!entry) continue;
      const cell = entry.cells.get(cellKey);
      if (!cell) continue;

      // Use the same top footprint as physical grounding. Select the lowest
      // eligible ground top so terrain cannot poke through a stacked ground surface.
      for (const d of cell.disks) {
        const elev=diskTopElevation(d,latDeg,lonDeg,mPerLat,mPerLon,groundTop);
        if(elev!==null&&(best===null||elev<best))best=elev;
      }
      for (const s of cell.strips) {
        // Grade-separated decks and culvert covers do not own the underlying bed.
        if(s.isElevated||s.kind==='bridge'||s.kind==='overpass'||s.kind==='culvert')continue;
        const elev=stripTopElevation(s,latDeg,lonDeg,mPerLat,mPerLon,groundTop);
        if(elev!==null&&(best===null||elev<best))best=elev;
      }
    }
    return best;
  }

  /**
   * Returns true if (latDeg, lonDeg) lies inside or within `marginM` of any
   * active solid building footprint at `altM`.
   */
  isPointInsideBuilding(latDeg: number, lonDeg: number, altM: number, marginM = 0.35): boolean {
    // Occupancy admission is independent of active building membership.
    requireCollisionPosition(latDeg,lonDeg);
    requireCollisionHeight(altM,'building query altitude');
    requireCollisionRadius(marginM,'building margin');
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
    // Validate before spatial lookup; no active candidates must not hide invalid state.
    requireCollisionPosition(latDeg,lonDeg);
    requireCollisionHeight(rawTerrainElevM,'raw terrain elevation');
    // Spawn does not use the directional altitude; preserve that distinct contract.
    if(!forSpawn)requireCollisionHeight(currentAltM,'directional support altitude');
    // No active detailed colliders at an exact pole; use a neutral metric
    // only when no geometry can be queried. A real polar chart is separate.
    const {metersPerLat:mPerLat,metersPerLon:mPerLon}=this.activeChunkIds.size===0?
      {metersPerLat:1,metersPerLon:1}:localWgs84Metric(latDeg);
    const cellKey = packCellKey(Math.floor(latDeg / CELL_LAT), Math.floor(lonDeg / CELL_LON));

    let bestColliderElev = -Infinity;
    // Apply the existing step allowance to each top, not to a preselected maximum.
    const reachable:SurfaceElevationSelection|undefined=forSpawn?undefined:{maxElevM:currentAltM+.32};
    // Never infer water from the absolute bed sign in a mapped inland channel.
    // Raw elevations remain in the same legacy game datum as all colliders.
    const ground=classifyLegacyTerrainSupport(rawTerrainElevM,
      narcoHydrology.querySurfaceWaterway(latDeg,lonDeg),inBelizeCityTerrainRegion(latDeg,lonDeg));
    let bestKind: SurfaceKind = ground.kind;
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
        const elev=diskTopElevation(d,latDeg,lonDeg,mPerLat,mPerLon,reachable);
        if(elev===null)continue;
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
        // Only explicitly non-enterable, triangle-backed drainage covers recover
        // a body trapped underneath. Real bridges/interior slabs keep step reach.
        const elev=stripTopElevation(s,latDeg,lonDeg,mPerLat,mPerLon,
          s.nonEnterableCover&&s.triangles?undefined:reachable);
        if(elev===null)continue;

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
        const roof=roofSupportAt(b,latDeg,lonDeg,reachable);
        if(roof===null)continue;
        if (!hasCollider || roof > bestColliderElev) {
          bestColliderElev = roof;
          bestKind = 'building_roof';
          bestName = b.name;
          bestWidth = null;
          hasCollider = true;
        }
      }
    }

    // When infrastructure does not support the query, use the completed local
    // dry mesh where admitted. Water and nonresident/overlap/masked areas keep
    // the existing raw-bed contract; never manufacture water from a seated mesh.
    const finalElev = hasCollider ? bestColliderElev : this.resolveTerrainFallback(latDeg,lonDeg,ground);

    return {
      elevM: finalElev,
      surfaceKind: bestKind,
      ...(ground.waterSurfaceElevM===null?{}:{waterSurfaceElevM:ground.waterSurfaceElevM}),
      visibleElevM: null,
      colliderElevM: hasCollider ? finalElev : null,
      deltaM: null,
      roadName: bestName,
      roadWidthM: bestWidth,
      hasCollider,
    };
  }

  /** Delegate horizontal physics while retaining registry state ownership. */
  resolveHorizontalMovement(fromLat:number,fromLon:number,toLat:number,toLon:number,
    altM:number,radiusM=.34):HorizontalResolveResult {
    // Reject invalid motion before the resolver can publish a result or contact evidence.
    requireCollisionPosition(fromLat,fromLon);
    requireCollisionPosition(toLat,toLon);
    requireCollisionHeight(altM,'movement altitude');
    requireCollisionRadius(radiusM,'movement radius');
    return resolveHorizontalContact(this.indexed,this.activeChunkIds,this.contactEvidence,
      fromLat,fromLon,toLat,toLon,altM,radiusM);
  }
}

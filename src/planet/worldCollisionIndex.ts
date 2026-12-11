/**
 * File: src/planet/worldCollisionIndex.ts — construct per-chunk spatial index.
 * Purpose: associate each physical collider with all cells it may occupy.
 * Responsibilities: immutable geometry reference indexing, conservative metre
 * padding and triangle bounds. Non-responsibilities: activation, query policy,
 * mesh generation, persistence, player state or IO.
 * L3 construction; immutable detached snapshot, private backing cell map. Depends on
 * localWgs84Metric.ts, collisionCellCoverage.ts, collisionIndexAdmission.ts,
 * worldCollisionTypes.ts (types), collisionIndexSnapshot.ts.
 * Consumer worldCollisionSystem.ts; horizontalCollisionResolution.ts uses types.
 * Public buildSpatialIndex, requirePreparedCollisionIndex, IndexedChunk,
 * SpatialCell, CollisionCellLookup, ReadonlySpatialCell; WGS84 degrees/metres.
 * Deterministic index creation, no mutation of supplied bundle. Existing finite
 * nonpolar chart and padding preserved exactly. No antimeridian redesign.
 * R173: validate every typed collider before allocation; bound cell references
 * before each enumeration. Failure throws before detached index publication.
 * Tests: tests/collision-index-admission.ts; artifacts/r173-index-admission-audit.md,
 * r173-dependency-delta.md. No clipping; provisional budget, no seam/polar redesign.
 * R174: authenticate only builder-created immutable indexes; caller data remains
 * mutable, published bundle/cells immutable at runtime. Tests prepared-collision-ownership.ts,
 * artifacts/r174-prepared-index-audit.md, r174-dependency-delta.md.
 * Tests tests/chunk-traversal.ts, finite-barrier-sweep.ts, camera-clearance.ts;
 * knowledge consolidated-repair-working.md; CHANGELOG.md pending R175; scoped candidate.
 */
import {localWgs84Metric} from '../geodesy/localWgs84Metric.ts';
import {CELL_LAT,CELL_LON,packCellKey} from './collisionCellCoverage.ts';
import {validateCollisionBundle,createCollisionCellBudget} from './collisionIndexAdmission.ts';
import {snapshotCollisionBundle,sealCollisionCells} from './collisionIndexSnapshot.ts';
import type {SurfaceStripCollider,SurfaceDiskCollider,BarrierSegmentCollider,BuildingCollider,CollisionBundleSnapshot} from './worldCollisionTypes.ts';

export interface SpatialCell {
  strips: SurfaceStripCollider[];
  slabs:SurfaceStripCollider[];
  interiorCaps:BuildingCollider[];
  disks: SurfaceDiskCollider[];
  barriers: BarrierSegmentCollider[];
  buildings: BuildingCollider[];
}

/** Query-only lookup: expose no mutable backing Map or iterator. */
export type ReadonlySpatialCell={readonly [K in keyof SpatialCell]:ReadonlyArray<Readonly<SpatialCell[K][number]>>};
export type CollisionCellLookup=Readonly<Pick<ReadonlyMap<number,ReadonlySpatialCell>,'size'|'get'>>;

export interface IndexedChunk {
  readonly bundle: CollisionBundleSnapshot;
  readonly cells: CollisionCellLookup;
}

// Only this builder can authenticate completed immutable preparations. Weak
// identity does not extend the lifetime of evicted indexes.
const preparedIndexes=new WeakSet<IndexedChunk>();

/** Reject forged structural objects before registry ownership changes. */
export function requirePreparedCollisionIndex(index:IndexedChunk):void{
  if(!preparedIndexes.has(index))throw new RangeError('Invalid prepared collision index');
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

export function buildSpatialIndex(source: CollisionBundleSnapshot): IndexedChunk {
  // Validate the exact owned copy, not a mutable alias of caller geometry.
  const bundle=snapshotCollisionBundle(source);
  validateCollisionBundle(bundle);
  const reserveCells=createCollisionCellBudget();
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
    // Prove bounded, injective enumeration before entering either loop.
    reserveCells(r0,r1,c0,c1);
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
    // Prove bounded, injective enumeration before entering either loop.
    reserveCells(r0,r1,c0,c1);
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
    // Prove bounded, injective enumeration before entering either loop.
    reserveCells(r0,r1,c0,c1);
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
    // Prove bounded, injective enumeration before entering either loop.
    reserveCells(r0,r1,c0,c1);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const cell=getOrCreateCell(cells,r,c);cell.buildings.push(b);
        if(b.interiorCeilingM!==undefined)cell.interiorCaps.push(b);
      }
    }
  }

  // Membership and bundle data are sealed before a preparation can be installed.
  const index:IndexedChunk=Object.freeze({bundle,cells:sealCollisionCells(cells)});
  preparedIndexes.add(index);
  return index;
}

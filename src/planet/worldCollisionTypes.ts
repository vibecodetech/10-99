/**
 * File: src/planet/worldCollisionTypes.ts — shared collision data contracts.
 * Purpose: describe chunk-local L3 physical geometry and query results without
 * importing registry implementation. Caller owns construction bundles; R174
 * registry owns independent immutable CollisionBundleSnapshot data.
 * Responsibilities: strip/disk/barrier/building/bundle/stat/contact interfaces.
 * Non-responsibilities: index, geometry emission, rendering, simulation or IO.
 * Depends on ../types.ts, pedestrianDeckSupport.ts, horizontalContactEvidence.ts
 * (types only); re-exported by worldCollisionSystem.ts for existing consumers.
 * Units WGS84 degrees, metres, ASL, local contact normals. Deterministic types.
 * Invariants: finite geometry required by construction; optional triangles
 * supersede legacy analytic tops; base/top follow source endpoint elevations.
 * Limits: types do not certify real-world geometry or validate runtime inputs.
 * Tests tests/chunk-traversal.ts, finite-barrier-sweep.ts and existing geometry
 * runner; tests/prepared-collision-ownership.ts. Knowledge consolidated-repair-working.md,
 * artifacts/r174-prepared-index-audit.md; CHANGELOG.md pending R175. R174 scoped.
 */
import type {SurfaceKind} from '../types.ts';
import type {DeckTriangle} from './pedestrianDeckSupport.ts';
import type {HorizontalContactEvidence} from './horizontalContactEvidence.ts';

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

/** The registry and queries consume read-only arrays and collider records;
 * construction bundles remain writable and structurally assignable to this view. */
export type CollisionBundleSnapshot=Readonly<Omit<ChunkCollisionBundle,'strips'|'disks'|'barriers'|'buildings'>> & {
  readonly strips:readonly Readonly<SurfaceStripCollider>[];
  readonly disks:readonly Readonly<SurfaceDiskCollider>[];
  readonly barriers:readonly Readonly<BarrierSegmentCollider>[];
  readonly buildings:readonly Readonly<BuildingCollider>[];
};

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

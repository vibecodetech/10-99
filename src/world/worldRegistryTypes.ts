/**
 * File: src/world/worldRegistryTypes.ts — persistent world registry & chunk schema types
 * v0.1.86 optional whole-way curb finish evidence; consumer curbFinishPolicy.ts.
 * Legacy records remain readable; missing evidence is unknown. No acquisition migration.
 *
 * Purpose:
 *   Defines canonical TypeScript interfaces for NARCO's Layer 2 Persistent
 *   World Repository, the 17-field Construction & Dataset Registry, 8-stage
 *   Region Maturity milestones, Construction Lifecycle vs. Runtime Memory
 *   states, and immutable geographic world chunks.
 * Responsibilities:
 *   - Enforce strict separation between Construction Lifecycle States and
 *     Runtime Memory States.
 *   - Provide strongly typed schemas for Belize chunks, overview vectors,
 *     internal search index, binary DEM metadata, and gameplay overlay stubs.
 * Dependencies:
 *   - civilSourceEvidence.ts, siteSourceEvidence.ts, civilGroundAssembly.ts,
 *     buildingEntranceEvidence.ts (type-only native construction contracts).
 * Invariants:
 *   - Chunk IDs follow deterministic geographic addressing (`bz_r{row}_c{col}`).
 *   - Coordinates are WGS84 decimal degrees (`[lat, lon]`).
 * Limitations:
 *   - Optional facilityKind preserves source business/public-service tags, no invented identity.
 * Consumers: buildingIdentity.ts, belizeOsmExtractor.mjs (schema contract),
 * waterwayRailPolicy.ts (optional construction-time metal rail evidence).
 * Tests urban-detail-repair.ts, waterway-rail-policy.ts; v0.1.31.
 * CHANGELOG.md (0.1.11-alpha). Layer L2 types; no runtime state or IO.
 *   - Gameplay overlay records are reserved structurally for future phases and
 *     carry no Phase 1 gameplay behavior.
 */

import type {CivilSourceEvidence} from './civilSourceEvidence.ts';
import type {SiteSourceEvidence} from './siteSourceEvidence.ts';
import type {CivilGroundAssembly} from './civilGroundAssembly.ts';
import type {BuildingEntranceEvidence} from './buildingEntranceEvidence.ts';

export type ConstructionLifecycleState =
  | 'NOT_IMPORTED'
  | 'ACQUIRING'
  | 'ACQUIRED'
  | 'PROCESSING'
  | 'RECONSTRUCTING'
  | 'VALIDATING'
  | 'READY'
  | 'FAILED'
  | 'UPDATE_AVAILABLE';

export type RuntimeMemoryState =
  | 'UNLOADED'
  | 'LOADING'
  | 'ACTIVE'
  | 'INACTIVE'
  | 'UNLOADING';

export interface GeoBounds {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

export interface RegionMaturityMilestones {
  stage1_planetaryFoundation: boolean;
  stage2_elevationAndTerrain: boolean;
  stage3_bathymetryAndOceans: boolean;
  stage4_coastlinesHydrologyLandcover: boolean;
  stage5_roadsSettlementsInfrastructure: boolean;
  stage6_buildingsEnvironmentalAssets: boolean;
  stage7_regionalPhotorealisticRefinement: boolean;
  stage8_liveGameplaySimulationReady: boolean;
}

export interface ArtifactMeta {
  file: string;
  sha256: string;
  bytes?: number;
  byteSize?: number;
  width?: number;
  height?: number;
  bounds?: GeoBounds;
  minElevMeters?: number;
  maxElevMeters?: number;
}

export interface ChunkDirectoryEntry {
  row: number;
  col: number;
  pack?: string;
  sha256: string;
  bytes: number;
  roads: number;
  buildings: number;
  waterways: number;
  pois: number;
  /** Present only for imports that retain native civil evidence. */
  civilFeatures?: number;
  siteFeatures?:number;
  nativeGroundSha256?:string;
}

/** Authoritative 17-field Construction & Dataset Registry record. */
export interface NarcoRegionRegistryEntry {
  datasetId: string;
  sourceName: string;
  sourceType: string;
  sourceVersion: string;
  license: string;
  attribution: string;
  geographicalCoverage: {
    country: string;
    iso3: string;
    bounds: GeoBounds;
    chunkSizeDeg: number;
    cityInsetBounds: GeoBounds;
  };
  coordinateReferenceSystem: string;
  spatialResolution: string;
  acquisitionTimestamp: string;
  constructionTimestamp: string;
  sourceChecksumSha256: string;
  /** Exact DEM archive revision for source-bound native assets. */
  demSourceChecksumSha256?:string;
  constructedChecksumSha256: string;
  dataSizeBytes: number;
  constructionStatus: ConstructionLifecycleState;
  validationStatus: 'PASSED' | 'DEGRADED' | 'FAILED';
  maturityLevel: string;
  maturityMilestones: RegionMaturityMilestones;
  counts: {
    chunks: number;
    roads: number;
    bridges: number;
    buildings: number;
    waterways: number;
    coastlines: number;
    naturalAreas: number;
    places: number;
    peaks: number;
    searchEntries: number;
    /** Unique source identities, not duplicated per-chunk copies. */
    civilSourceRecords?:number;
    civilIncompleteRecords?:number;
    civilUnlocatedRecords?:number;
    roadPartialWays?:number;
    siteSourceRecords?:number;
    siteIncompleteRecords?:number;
    siteUnlocatedRecords?:number;
    buildingIncompleteOutlines?:number;
    naturalIncompleteAreas?:number;
  };
  artifacts: {
    basePath: string;
    overviewVectors: ArtifactMeta;
    searchIndex: ArtifactMeta;
    nationalElevation: ArtifactMeta;
    cityInsetElevation: ArtifactMeta;
    bakedAlbedo: ArtifactMeta;
    bakedRelief: ArtifactMeta;
  };
  chunks: Record<string, ChunkDirectoryEntry>;
}

export interface NarcoWorldManifest {
  schemaVersion: string;
  brand: string;
  buildId: string;
  generatedAt: string;
  attribution: {
    openstreetmap: string;
    elevation: string;
    notice: string;
  };
  regions: NarcoRegionRegistryEntry[];
}

/** Whole-way finish evidence, scoped to the named physical curb role. */
export type CurbFinish='red'|'yellow'|'concrete';
export type CurbFinishTarget='left'|'right'|'median'|'roundaboutIsland';
export interface CurbFinishEvidence {
  finish:CurbFinish;
  /** Nonempty construction-time observation or survey reference, not traffic rules. */
  source:string;
}
export interface NarcoRoad {
  id: string;
  name: string;
  ref: string;
  highway: string;
  width: number;
  /** Optional provenance on newly constructed packs; legacy widths are unclassified estimates. */
  widthEvidence?:{source:'osm_width'|'osm_lanes_estimate'|'type_estimate';value:string};
  lanes?:number;
  /** Source service subtype distinguishes an alley/driveway from a public street. */
  service?:string;
  oneway?:string;
  junction?:string;
  /** Explicit source sidewalk presence; absent values are not surveyed. */
  sidewalk?:string;
  sidewalkLeft?:string;
  sidewalkRight?:string;
  /** Optional L2 observation; absence means unknown, never observed concrete. */
  curbFinishes?:Partial<Record<CurbFinishTarget,CurbFinishEvidence>>;
  bridge: boolean;
  surface: string;
  /** Native ordered source refs align exactly with coords for new imports. */
  sourceNodeIds?: string[];
  /** Native OSM attributes, not interpreted/surveyed geometry. */
  sourceTags?: Readonly<Record<string,string>>;
  /** False means only a contiguous source run was retained. Legacy absent is unknown. */
  sourceGeometryComplete?: boolean;
  coords: [number, number][];
}

export interface NarcoBuilding {
  id: string;
  name: string;
  kind: string;
  /** Explicit named facility tag from a newer construction-time source import. */
  facilityKind?:string;
  height: number;
  heightEvidence?: {source: 'osm_height' | 'osm_levels_estimate' | 'type_estimate'; value: string};
  /** Independent explicit whole storey count, even when height is tagged. */
  reportedLevels?:number;
  /** Shared source-node entrances, including restrictions; legacy absence is unknown. */
  mappedEntrances?:BuildingEntranceEvidence[];
  roofShape: string;
  center: [number, number];
  footprint: [number, number][];
}

/** Construction-time observation of metal protection along the entire source
 * way. Left/right follow source coordinate order; split the way or use a
 * future interval overlay for partial coverage. No automatic presence inference. */
export interface WaterwayRailEvidence {
  side:'left'|'right'|'both';
  finish:'yellow'|'steel';
  source:string;
  heightM?:number;
  postSpacingM?:number;
}

export interface NarcoWaterway {
  /** Explicit mapped enclosure only; absent in legacy packs (unknown). */
  enclosure?: {kind:'open'|'covered';source:'osm_covered'|'osm_tunnel';value:string};
  id: string;
  name: string;
  kind: string;
  width: number;
  widthEvidence?: {source: 'osm_width' | 'type_estimate' | 'local_corridor_estimate'; value: string};
  railEvidence?:WaterwayRailEvidence;
  coords: [number, number][];
}

export interface NarcoNaturalArea {
  id: string;
  name: string;
  kind: string;
  coords: [number, number][];
}

export interface NarcoPoi {
  id: string;
  name: string;
  kind: string;
  lat: number;
  lon: number;
  eleMeters?: number;
  /** Explicit mapped milestone; orientation may be unresolved. */
  milepost?:{mile:number;source:string;facingDeg?:number};
}

export interface NarcoChunkData {
  id: string;
  row: number;
  col: number;
  bounds: GeoBounds;
  roads: NarcoRoad[];
  buildings: NarcoBuilding[];
  waterways: NarcoWaterway[];
  naturalAreas: NarcoNaturalArea[];
  pois: NarcoPoi[];
  /** Source evidence only. Absent in legacy packs means coverage unknown. */
  civilFeatures?: CivilSourceEvidence[];
  /** Native architecture and water-area evidence; absent means legacy unknown. */
  siteFeatures?:SiteSourceEvidence[];
  /** Optional independently reviewed persistent physical ground batch.
   * Raw mapping evidence alone never enables native replacement. */
  nativeGroundAssembly?: CivilGroundAssembly;
  /** Binds reviewed physical construction to immutable source bytes. */
  nativeGroundBinding?:{schema:1;sourceChunkSha256:string;osmSha256:string;demSha256:string;assemblySha256:string};
}

export interface NarcoSearchEntry {
  id: string;
  name: string;
  kind: string;
  category: 'settlement' | 'landform' | 'transport' | 'landmark' | 'road';
  lat: number;
  lon: number;
  population?: number;
  eleMeters?: number;
  region: string;
}

export interface NarcoOverviewData {
  bounds: GeoBounds;
  highways: Array<{
    name: string;
    ref: string;
    highway: string;
    coords: [number, number][];
  }>;
  waterways: Array<{
    name: string;
    kind: string;
    coords: [number, number][];
  }>;
  coastlines: [number, number][][];
  reefs: [number, number][][];
  peaks: NarcoSearchEntry[];
  settlements: NarcoSearchEntry[];
}

export interface ChunkRuntimeRecord {
  id: string;
  memoryState: RuntimeMemoryState;
  data: NarcoChunkData | null;
  lastUsedMs: number;
  source: 'indexeddb' | 'narco-repo' | 'none';
}

export interface ExternalGeoRequestEvent {
  timestamp: number;
  channel: 'fetch' | 'xhr' | 'image';
  url: string;
  blocked: boolean;
}

export interface RuntimeNetworkGuardStats {
  installed: boolean;
  blockExternalGeoHosts: boolean;
  sameOriginNarcoLoads: number;
  externalGeoAttempts: number;
  externalGeoBlocked: number;
  recentExternalEvents: ExternalGeoRequestEvent[];
}

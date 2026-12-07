/**
 * v0.1.17-alpha: building_entry distinguishes actual threshold-step support from floor/sidewalk.
 * Consumer buildingEntryApproach.ts; tests/building-openings.ts.
 * File: src/types.ts — 10-99 core domain types and data contracts
 *
 * Purpose:
 *   Defines canonical geodetic, terrain, character, and telemetry interfaces
 *   shared across the 1:1 WGS84 Earth runtime.
 * Layer: shared contracts; no runtime ownership, IO or lifecycle side effects.
 * SurfaceKind building_floor consumed by planet/worldCollisionSystem.ts,
 * planet/buildingInteriorShell.ts and player telemetry. Units: degrees, metres, ASL.
 * Tests: tests/hotel-crossings.ts; knowledge world-reconstruction.md; CHANGELOG.md.
 * R67 StreamingDiagnostics carries optional native patch review status; consumers
 * earthSceneScript.ts and ui/devDiagnosticsTab.ts. Research only, not active collision.
 * R88: optional underlying water stage on SurfaceCollisionSample; legacyTerrainSupport.ts.
 * R97/R98 StreamingDiagnostics: optional terrain count/denial and logical owned-buffer metrics;
 * sceneDiagnostics.ts owns live sampling, devDiagnosticsTab.ts and hudController.ts
 * present it. Tests scene-simulation-routing.ts; hierarchical-world-streaming.md.
 * R108 recovery: chunkBufferStats uses world/streaming/ownedBufferLedger.ts.
 * Status: interior-floor surface contract implemented; upper-floor access not implemented.
 */

export interface GeodeticCoord {
  /** Geodetic latitude in degrees [-90, +90]. */
  latDeg: number;
  /** Geodetic longitude in degrees [-180, +180]. */
  lonDeg: number;
  /** Altitude above the WGS84 reference ellipsoid / mean sea level in metres. */
  altMeters: number;
}

export interface EcefVec3 {
  /** X axis in metres (passes through 0°N, 0°E). */
  x: number;
  /** Y axis in metres (passes through 0°N, 90°E). */
  y: number;
  /** Z axis in metres (passes through North Pole +90°N). */
  z: number;
}

export interface EnuBasis {
  east: EcefVec3;
  north: EcefVec3;
  up: EcefVec3;
}

export type BiomeType =
  | 'ocean_trench'
  | 'abyssal_ocean'
  | 'continental_shelf'
  | 'coral_reef'
  | 'coastal_beach'
  | 'mangrove_wetland'
  | 'tropical_rainforest'
  | 'tropical_savanna'
  | 'desert'
  | 'scrubland'
  | 'grassland'
  | 'temperate_forest'
  | 'boreal_forest'
  | 'tundra'
  | 'alpine_rock'
  | 'glacier_ice'
  | 'urban_coastal';

export type DataProvenance =
  | 'narco-persistent-belize'
  | 'narco-persistent-dem'
  | 'embedded-real-world'
  | 'surveyed-landmark'
  | 'procedural-detail';

export type MapBasemapStyle = 'street' | 'satellite' | 'terrain';

export interface WalkableBridgeDeck {
  /** Center latitude / longitude of bridge segment. */
  lat1: number;
  lon1: number;
  lat2: number;
  lon2: number;
  /** Half-width of walkable deck in metres. */
  halfWidthM: number;
  /** Deck elevation at endpoints and mid-span in metres ASL. */
  startElevM: number;
  midElevM: number;
  endElevM: number;
  /** Ramp fraction at each end [0..0.4]. */
  rampFraction: number;
}

export type SurfaceKind =
  | 'terrain'
  | 'road'
  | 'junction'
  | 'roundabout'
  | 'sidewalk'
  | 'median'
  | 'culvert'
  | 'bridge'
  | 'overpass'
  | 'building_entry'
  | 'building_floor'
  | 'building_roof'
  | 'canal_bed'
  | 'river_bed'
  | 'water_bed';

export interface SurfaceCollisionSample {
  /** Authoritative supporting elevation in metres ASL. */
  elevM: number;
  /** Physical surface category supporting the character. */
  surfaceKind: SurfaceKind;
  /** Provisional local water plane over the underlying bed, if wet (legacy game metres). */
  waterSurfaceElevM?: number;
  /** Rendered visible mesh elevation at this location (metres ASL). */
  visibleElevM: number | null;
  /** Physical collider elevation at this location (metres ASL). */
  colliderElevM: number | null;
  /** Signed vertical difference (colliderElevM - visibleElevM) in metres. */
  deltaM: number | null;
  /** Active road or structure name if standing on constructed infrastructure. */
  roadName: string | null;
  /** Width of active road/bridge/sidewalk surface in metres, or null on raw terrain. */
  roadWidthM: number | null;
  /** True when supported by a registered infrastructure collider. */
  hasCollider: boolean;
}

export interface InfrastructureDebugOptions {
  collisionOverlay: boolean;
  topologyOverlay: boolean;
  roadWireframe: boolean;
  waterwayOverlay: boolean;
}

export interface TerrainSample {
  /** Existing positive-up legacy-game-asl metres; not a reviewed geoid or ellipsoid datum. */
  elevationMeters: number;
  /** True when the shared provisional bed/stage contract classifies dry terrain. */
  isLand: boolean;
  /** True when coordinate lies inside a mapped inland river, canal, or urban drain. */
  isInlandWaterway?: boolean;
  /** Provisional local water surface in the legacy game datum; absent for dry terrain. */
  waterSurfaceElevM?:number;
  /** Distance-like coastal indicator (positive inland, negative offshore). */
  landMask: number;
  /** Biome classification derived from climate, elevation, and geography. */
  biome: BiomeType;
  /** Surface RGB albedo in linear-friendly 0..1 components. */
  colorR: number;
  colorG: number;
  colorB: number;
  /** Estimated mean annual temperature in Celsius. */
  temperatureC: number;
  /** Normalized moisture index [0, 1]. */
  moisture: number;
  /** Vegetation density [0, 1]. */
  vegetationDensity: number;
  /** Source provenance tag for honest fidelity reporting. */
  provenance: DataProvenance;
}

export interface GeospatialDatasetMeta {
  id: string;
  name: string;
  category: 'elevation' | 'bathymetry' | 'imagery' | 'infrastructure' | 'biome';
  license: string;
  attribution: string;
  resolutionDesc: string;
  status: 'persistent-layer2' | 'active-embedded' | 'offline-baked' | 'pipeline-ready';
}

export type SettlementKind =
  | 'capital'
  | 'city'
  | 'town'
  | 'village'
  | 'natural_landmark';

export type ArchitecturalStyle =
  | 'caribbean_colonial'
  | 'latin_colonial'
  | 'north_american_metro'
  | 'andean_highland'
  | 'amazon_riverfront'
  | 'coastal_village';

export interface StreetSegmentSpec {
  readonly name: string;
  readonly e1: number;
  readonly n1: number;
  readonly e2: number;
  readonly n2: number;
  readonly width: number;
  readonly tier: 'highway' | 'primary' | 'secondary' | 'waterfront';
  readonly isBridge?: boolean;
}

export interface LandmarkSpec {
  readonly name: string;
  readonly subtitle: string;
  readonly kind: 'monument' | 'civic' | 'bridge' | 'lighthouse' | 'cathedral' | 'plaza' | 'harbor' | 'nature';
  /** Offset in metres relative to the settlement origin (East, North). */
  readonly eastM: number;
  readonly northM: number;
  readonly description: string;
}

export interface SettlementRecord {
  readonly id: string;
  readonly name: string;
  readonly kind: SettlementKind;
  readonly country: string;
  readonly region: string;
  readonly continent: string;
  readonly latDeg: number;
  readonly lonDeg: number;
  readonly population: number;
  readonly elevationDesc: string;
  readonly viewAltMeters: number;
  readonly style: ArchitecturalStyle;
  readonly isPrimaryRegion: boolean;
  readonly isSurveyedDistrict?: boolean;
  readonly summary: string;
  readonly streets: readonly string[];
  readonly landmarks: readonly string[];
}

export interface LocationContext {
  readonly activeStreet: string | null;
  readonly crossStreet: string | null;
  readonly activeHighway: string | null;
  readonly activeHighwayRef: string | null;
  readonly nearestLandmark: string | null;
  readonly nearestLandmarkDistM: number | null;
  readonly settlement: SettlementRecord | null;
  readonly distanceToSettlementM: number;
  readonly bearingToSettlementDeg: number;
  readonly inSettlementBounds: boolean;
  readonly provenanceLabel: string;
}

export interface LocationPreset {
  id: string;
  name: string;
  kind: SettlementKind | 'orbit';
  country: string;
  region: string;
  continent: string;
  latDeg: number;
  lonDeg: number;
  viewAltMeters: number;
  expectedElevationDesc: string;
  isPrimaryRegion: boolean;
}

export type LocomotionState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'crouch'
  | 'jump'
  | 'fall'
  | 'swim'
  | 'fly';

export type CameraPerspective = 'third-person' | 'first-person';

export type AppMode = 'title' | 'playing' | 'paused';

export interface PlayerTelemetry {
  /** Set only while the local player occupies the engineering dump truck. */
  vehicleMode?:'dump_truck';
  geodetic: GeodeticCoord;
  terrainElevationMeters: number;
  altitudeAglMeters: number;
  speedMetersPerSec: number;
  locomotion: LocomotionState;
  perspective: CameraPerspective;
  biome: BiomeType;
  headingDeg: number;
  isSubmerged: boolean;
  provenance: DataProvenance;
}

export interface StreamingDiagnostics {
  activeTiles: number;
  cachedTiles: number;
  queuedBuilds: number;
  maxLodLevel: number;
  visibleTriangles: number;
  /** Observed CPU terrain work, structural frontier failures and frame times. */
  terrainBuildMs?:number;
  terrainBuildCount?:number;
  terrainCoverageFailures?:number;
  /** R97 count admission; detached staging and GPU bytes are not included. */
  terrainCacheCapacity?:number;
  terrainAdmissionDenials?:number;
  /** R98 logical owned terrain backing bytes; excludes GPU, textures and GC overhead. */
  terrainBufferBytes?:number;
  terrainBufferCapacityBytes?:number;
  terrainPeakBufferBytes?:number;
  /** Physical chunk CPU backing extents, phase totals may share allocations. */
  chunkBufferStats?:import('./world/streaming/ownedBufferLedger.ts').OwnedBufferStats;
  /** R67 opt-in native patch candidate diagnostics; never denotes live terrain. */
  nativeTerrainReview?:string;
  frameMs?:number;
  maxFrameMs?:number;
  flightDistanceM?:number;
  fps: number;
  simulationSeconds?: number;
  droppedSimulationSeconds?: number;
  memoryMb: number | null;
  originShifts: number;
  offlineModeOnly: boolean;
  activeSettlementName: string | null;
  americasAtlasCount: number;
}

export type AuditStatus = 'PASS' | 'FAIL' | 'NOT_VERIFIED';

export interface VerificationResult {
  id: string;
  title: string;
  status: AuditStatus;
  measured: string;
  expected: string;
}

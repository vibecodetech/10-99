import {ALL_LOCATION_PRESETS} from './geospatial/americasAtlas.ts';
import {GeodeticCoord, GeospatialDatasetMeta, LocationPreset} from './types.ts';

/**
 * Authoritative WGS84 Earth Ellipsoid constants (SI units: metres).
 * Equatorial diameter = 2 * a = 12,756,274 m (12,756.274 km)
 * Polar diameter      = 2 * b = 12,713,504.628 m (~12,713.505 km)
 */
export const WGS84_A = 6_378_137.0;
export const WGS84_INV_F = 298.257223563;
export const WGS84_F = 1.0 / WGS84_INV_F;
export const WGS84_B = WGS84_A * (1.0 - WGS84_F); // 6,356,752.314245179 m
export const WGS84_E2 = 2.0 * WGS84_F - WGS84_F * WGS84_F;
export const WGS84_EP2 = (WGS84_A * WGS84_A - WGS84_B * WGS84_B) / (WGS84_B * WGS84_B);
export const EARTH_MEAN_RADIUS = 6_371_008.8;
export const WGS84_MEAN_RADIUS = EARTH_MEAN_RADIUS;
export const EARTH_EQUATORIAL_CIRCUMFERENCE = 2.0 * Math.PI * WGS84_A;
export const EARTH_GRAVITY_MS2 = 9.80665;
export const EARTH_AXIAL_TILT_DEG = 23.439281;
export const ATMOSPHERE_TOP_METERS = 110_000.0;
export const CLOUD_LAYER_ALTITUDE_METERS = 6_500.0;

/**
 * Default configurable spawn location: Belize City, Belize, Central America.
 * Downtown Albert St / Regent St just south of the real Swing Bridge over Haulover Creek.
 */
export const DEFAULT_SPAWN_BELIZE: GeodeticCoord = {
  latDeg: 17.4956,
  lonDeg: -88.1864,
  altMeters: 2.0,
};

/** Realistic human character physical constants (metres & m/s). */
export const CHARACTER_CONSTANTS = {
  heightMeters: 1.8,
  eyeHeightStanding: 1.64,
  eyeHeightCrouching: 1.05,
  walkSpeed: 1.45,
  runSpeed: 3.7,
  sprintSpeed: 6.8,
  crouchSpeed: 0.88,
  swimSpeed: 1.95,
  swimSprintSpeed: 2.85,
  jumpSpeed: 5.05,
  maxWalkableSlopeDeg: 44,
  coyoteTimeSec: 0.12,
  jumpBufferSec: 0.12,
  waterEntryDepth: -0.95,
  defaultCamDistance: 4.8,
  minCamDistance: 2.0,
  maxCamDistance: 16.0,
};

/** Authoritative 10-99 Persistent Layer 2 Geographical Dataset Registry (Zero Runtime External APIs). */
export const GEOSPATIAL_DATASETS: readonly GeospatialDatasetMeta[] = [
  {
    id: 'narco-belize-dem',
    name: '10-99 Persistent Belize Elevation & Bathymetry Grids (SRTM / GEBCO Source)',
    category: 'elevation',
    license: 'Public Open Data (Compiled in System A)',
    attribution: 'SRTM / GEBCO / Mapzen Open Elevation Tiles (Pre-compiled into Layer 2 NARE Binary)',
    resolutionDesc: 'Persistent Int16 decimeter binary grids (National Belize + Belize City coastal inset)',
    status: 'persistent-layer2',
  },
  {
    id: 'narco-belize-chunks',
    name: '10-99 Persistent Belize Spatial Chunks (Geofabrik OSM Source)',
    category: 'infrastructure',
    license: 'ODbL 1.0 — © OpenStreetMap contributors',
    attribution: '© OpenStreetMap contributors (Acquired once in System A; stored in Layer 2)',
    resolutionDesc: 'Complete country 0.02° × 0.02° deterministic chunks: cities, towns, villages, roads, bridges, buildings & waterways',
    status: 'persistent-layer2',
  },
  {
    id: 'narco-baked-rasters',
    name: '10-99 Baked Regional Albedo & Shaded Relief Rasters',
    category: 'imagery',
    license: '10-99 Native Baked Assets (Derived from Open DEM & OSM)',
    attribution: '© OpenStreetMap contributors · SRTM / GEBCO derived regional albedo & relief',
    resolutionDesc: 'Zero-external-call persistent regional rasters for Earth Atlas, Minimap & 3D ground draping',
    status: 'offline-baked',
  },
  {
    id: 'embedded-earth-baseline',
    name: '10-99 Global WGS84 Planetary Baseline, Americas Atlas & Whittaker Biomes',
    category: 'biome',
    license: 'Built-in Persistent Reference Layer',
    attribution: 'WGS84 Ellipsoid, Natural Earth coastlines & Whittaker biome classifier',
    resolutionDesc: 'Continuous 1:1 global terrain & bathymetry baseline for regions awaiting System A construction',
    status: 'active-embedded',
  },
];

/** Curated Belize City landmarks + Americas & Global locations derived from the offline Atlas. */
export const GLOBAL_LOCATIONS: readonly LocationPreset[] = [
  {
    id: 'belize-swing-bridge',
    name: 'Belize Swing Bridge (Haulover Creek)',
    kind: 'city',
    country: 'Belize',
    region: 'Belize City, Belize',
    continent: 'Central America',
    latDeg: 17.4954,
    lonDeg: -88.1870,
    viewAltMeters: 3.5,
    expectedElevationDesc: '~2 m ASL · Historic steel swing bridge spanning Haulover Creek',
    isPrimaryRegion: true,
  },
  {
    id: 'baron-bliss-lighthouse',
    name: 'Baron Bliss Lighthouse & Belize Sign',
    kind: 'city',
    country: 'Belize',
    region: 'Fort George, Belize City',
    continent: 'Central America',
    latDeg: 17.49145,
    lonDeg: -88.18175,
    viewAltMeters: 2.0,
    expectedElevationDesc: '~2 m ASL · Red-and-white lighthouse, Caribbean seawall & BELIZE monument',
    isPrimaryRegion: true,
  },
  {
    id: 'belcan-flag-roundabout',
    name: 'Belcan Flag Roundabout',
    kind: 'city',
    country: 'Belize',
    region: 'Belize City, Belize',
    continent: 'Central America',
    latDeg: 17.504275,
    lonDeg: -88.196351,
    viewAltMeters: 2.0,
    expectedElevationDesc: '~2 m ASL · Flag Monument roundabout, BelCan Bridge & Manuel Esquivel Overpass',
    isPrimaryRegion: true,
  },
  {
    id: 'belize-city-downtown',
    name: 'Central Bank & Downtown Belize City',
    kind: 'city',
    country: 'Belize',
    region: 'Belize City, Belize',
    continent: 'Central America',
    latDeg: 17.4946,
    lonDeg: -88.1856,
    viewAltMeters: 2.0,
    expectedElevationDesc: '~2 m ASL · Downtown commercial district, cathedrals & coastal seawall',
    isPrimaryRegion: true,
  },
  ...ALL_LOCATION_PRESETS,
];

/**
 * File: src/geospatial/locationPresets.ts — curated developer teleport catalogue.
 * L1 embedded reference data; no terrain generation, geodetic constants, or runtime IO.
 * Depends on ./americasAtlas.ts (ALL_LOCATION_PRESETS), ../types.ts (LocationPreset).
 * Consumers: ../ui/devDrawerView.ts, ./titleDestinationCatalogue.ts (ground destinations only). Exports GLOBAL_LOCATIONS, readonly ordered presets.
 * WGS84 degrees and legacy view-altitude metres; preserve all historical entries/order.
 * Separates atlas-dependent initialization from foundational physical constants.
 * No state mutation or failure fallback; atlas import errors propagate.
 * Tests: tests/scene-hud-presentation.ts (atlas-first import), tests/location-preset-initialization.ts.
 * Knowledge geodesy-physics.md, quality-register.md; CHANGELOG R94. Candidate.
 */
import {ALL_LOCATION_PRESETS} from './americasAtlas.ts';
import type {LocationPreset} from '../types.ts';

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

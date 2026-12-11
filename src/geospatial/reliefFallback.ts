/** File: src/geospatial/reliefFallback.ts — provisional height features only.
 * L2 read-only approximation pending measured global DEM/bathymetry. Owns
 * synthetic coefficients in degrees/metres, not land classification or IO.
 * Consumer terrainSampleCore.ts; no dependencies; deterministic, no mutation.
 * Not survey data. Tests inland-terrain-continuity.ts; KB r178-orbit-audit.md.
 * Status: provisional legacy relief retained; R178 removes hand-drawn coasts.
 */
export interface ReliefFeature {
  readonly name: string;
  readonly latDeg: number;
  readonly lonDeg: number;
  /** Elevation contribution in metres (positive for mountains/plateaus, negative for trenches/basins). */
  readonly peakMeters: number;
  /** Radius along latitude (degrees) and longitude (degrees). */
  readonly radLat: number;
  readonly radLon: number;
  /** Exponent sharpness (1 = broad plateau, 2 = Gaussian mountain, 3 = steep peak/trench). */
  readonly sharpness: number;
  /** Optional ridge strike angle in radians. */
  readonly angleRad?: number;
  /** If true, this feature modifies ocean bathymetry and never rises above shallow water (-4 m). */
  readonly isSubmarine?: boolean;
}

export const RELIEF_FEATURES: readonly ReliefFeature[] = [
  // Himalayas & Tibetan Plateau (Mount Everest peak calibrated to ~8,849 m ASL)
  {name: 'Tibetan Plateau', latDeg: 32.5, lonDeg: 88.0, peakMeters: 4450, radLat: 6.5, radLon: 12.0, sharpness: 1.3},
  {name: 'Himalayan Arc', latDeg: 28.5, lonDeg: 85.0, peakMeters: 2950, radLat: 2.2, radLon: 10.5, sharpness: 1.8, angleRad: -0.25},
  {name: 'Mount Everest', latDeg: 27.9881, lonDeg: 86.925, peakMeters: 4280, radLat: 0.48, radLon: 0.55, sharpness: 2.2},
  {name: 'Karakoram / K2', latDeg: 35.88, lonDeg: 76.51, peakMeters: 4100, radLat: 1.8, radLon: 3.5, sharpness: 2.0},

  // Americas — Andes, Rockies, Sierra Madre, Maya Mountains, Blue Mountains
  {name: 'Northern Andes (Colombia)', latDeg: 5.5, lonDeg: -75.5, peakMeters: 2450, radLat: 5.0, radLon: 2.2, sharpness: 1.7, angleRad: 0.2},
  {name: 'Central Andes & Altiplano', latDeg: -17.0, lonDeg: -69.5, peakMeters: 4100, radLat: 8.5, radLon: 2.8, sharpness: 1.5, angleRad: -0.18},
  {name: 'Southern Andes', latDeg: -34.0, lonDeg: -70.2, peakMeters: 3800, radLat: 10.0, radLon: 1.9, sharpness: 1.7},
  {name: 'Mount Aconcagua', latDeg: -32.6532, lonDeg: -70.0109, peakMeters: 2950, radLat: 0.75, radLon: 0.75, sharpness: 2.2},
  {name: 'Rocky Mountains', latDeg: 40.5, lonDeg: -107.5, peakMeters: 2950, radLat: 10.5, radLon: 4.5, sharpness: 1.5, angleRad: -0.22},
  {name: 'Mount Elbert (Rockies)', latDeg: 39.1178, lonDeg: -106.4454, peakMeters: 1300, radLat: 0.8, radLon: 0.8, sharpness: 2.0},
  {name: 'Alaska Range / Denali', latDeg: 63.07, lonDeg: -151.0, peakMeters: 5200, radLat: 2.2, radLon: 4.2, sharpness: 2.0},
  {name: 'Sierra Madre & Mexican Plateau', latDeg: 20.5, lonDeg: -100.5, peakMeters: 2050, radLat: 5.5, radLon: 3.6, sharpness: 1.4, angleRad: -0.45},
  {name: 'Guatemalan Highlands', latDeg: 15.1, lonDeg: -91.2, peakMeters: 2450, radLat: 1.5, radLon: 2.2, sharpness: 1.8},
  {name: 'Maya Mountains (Belize)', latDeg: 16.812, lonDeg: -88.68, peakMeters: 980, radLat: 0.42, radLon: 0.34, sharpness: 2.0},
  {name: 'Blue Mountains (Jamaica)', latDeg: 18.04, lonDeg: -76.58, peakMeters: 1950, radLat: 0.25, radLon: 0.45, sharpness: 2.2},
  {name: 'Amazon Basin Lowland', latDeg: -3.5, lonDeg: -63.0, peakMeters: -220, radLat: 6.5, radLon: 11.0, sharpness: 1.3},

  // Europe, Africa, Asia, Oceania, Antarctica Highlands
  {name: 'European Alps', latDeg: 46.5, lonDeg: 9.5, peakMeters: 3400, radLat: 1.5, radLon: 5.0, sharpness: 1.8},
  {name: 'Caucasus', latDeg: 43.0, lonDeg: 43.0, peakMeters: 4200, radLat: 1.2, radLon: 4.0, sharpness: 2.0},
  {name: 'Ethiopian Highlands', latDeg: 9.5, lonDeg: 39.0, peakMeters: 2700, radLat: 4.5, radLon: 4.0, sharpness: 1.6},
  {name: 'Mount Kilimanjaro', latDeg: -3.067, lonDeg: 37.355, peakMeters: 4800, radLat: 0.9, radLon: 0.9, sharpness: 2.2},
  {name: 'Atlas Mountains', latDeg: 31.8, lonDeg: -5.5, peakMeters: 2500, radLat: 1.8, radLon: 6.5, sharpness: 1.8},
  {name: 'Hoggar Mountains (Sahara)', latDeg: 23.29, lonDeg: 5.53, peakMeters: 1250, radLat: 3.5, radLon: 4.5, sharpness: 1.5},
  {name: 'Mount Fuji', latDeg: 35.3606, lonDeg: 138.7274, peakMeters: 3420, radLat: 0.42, radLon: 0.42, sharpness: 2.4},
  {name: 'Greenland Ice Sheet', latDeg: 72.5, lonDeg: -42.0, peakMeters: 2850, radLat: 9.0, radLon: 12.0, sharpness: 1.2},
  {name: 'East Antarctic Ice Sheet', latDeg: -81.0, lonDeg: 45.0, peakMeters: 2900, radLat: 11.0, radLon: 60.0, sharpness: 1.2},

  // Deep Ocean Trenches & Mid-Ocean Ridges (Bathymetry)
  {name: 'Mariana Trench (Challenger Deep)', latDeg: 11.3733, lonDeg: 142.5917, peakMeters: -6840, radLat: 2.2, radLon: 1.4, sharpness: 2.2, angleRad: 0.3},
  {name: 'Puerto Rico Trench', latDeg: 19.7, lonDeg: -66.5, peakMeters: -4600, radLat: 1.1, radLon: 4.5, sharpness: 2.0},
  {name: 'Cayman Trough', latDeg: 18.9, lonDeg: -81.5, peakMeters: -4200, radLat: 0.9, radLon: 5.2, sharpness: 2.0},
  {name: 'Peru-Chile Trench', latDeg: -23.0, lonDeg: -72.2, peakMeters: -4200, radLat: 12.0, radLon: 1.4, sharpness: 2.1},
  {name: 'Mid-Atlantic Ridge', latDeg: 20.0, lonDeg: -44.0, peakMeters: 1850, radLat: 38.0, radLon: 3.8, sharpness: 1.6, angleRad: 0.25, isSubmarine: true},
  // Belize Barrier Reef Shelf & Great Blue Hole (-124 m underwater sinkhole)
  {name: 'Mesoamerican Barrier Reef Shelf', latDeg: 17.4, lonDeg: -87.7, peakMeters: 1450, radLat: 1.35, radLon: 0.48, sharpness: 1.5, isSubmarine: true},
  {name: 'Great Blue Hole Sinkhole', latDeg: 17.316, lonDeg: -87.535, peakMeters: -120, radLat: 0.012, radLon: 0.012, sharpness: 2.4},
];

/**
 * Embedded real-world Earth geographical reference dataset:
 * - Accurate simplified continental and major island polygons (all 7 continents + Caribbean/Americas detail)
 * - Real-world mountain ranges, peaks (Everest 8,849 m, Andes, Rockies, Maya Mountains, Alps, Fuji, Kilimanjaro)
 * - Major basins, plateaus, deserts, coral reef systems (Mesoamerican Barrier Reef, Great Barrier Reef),
 *   and ocean trenches (Mariana -10,984 m, Puerto Rico, Cayman, Peru-Chile).
 */

export interface GeoPolygon {
  readonly name: string;
  readonly continent: string;
  /** [lonDeg, latDeg] vertices forming a closed ring (auto-closed). */
  readonly ring: ReadonlyArray<readonly [number, number]>;
  readonly minLon: number;
  readonly maxLon: number;
  readonly minLat: number;
  readonly maxLat: number;
}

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

function makePoly(
  name: string,
  continent: string,
  ring: ReadonlyArray<readonly [number, number]>,
): GeoPolygon {
  let minLon = 180;
  let maxLon = -180;
  let minLat = 90;
  let maxLat = -90;
  for (let i = 0; i < ring.length; i++) {
    const [lon, lat] = ring[i];
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return {name, continent, ring, minLon, maxLon, minLat, maxLat};
}

/**
 * Continental & major archipelago landmasses (prioritizing high coastline fidelity
 * across North America, Central America, Belize, the Caribbean, and South America).
 */
export const LAND_POLYGONS: readonly GeoPolygon[] = [
  // North America & Central America (high-fidelity coastlines: Alaska, Hudson Bay, Florida, Gulf, Yucatan, Belize, Central America, Baja California)
  makePoly('North & Central America', 'North America', [
    [-168.1, 65.6], [-166.0, 68.3], [-161.5, 70.4], [-156.5, 71.3], [-148.0, 70.2],
    [-141.0, 69.6], [-134.5, 69.3], [-126.5, 70.2], [-117.0, 69.0], [-108.0, 68.5],
    [-98.0, 68.8], [-92.0, 69.5], [-85.5, 66.8], [-82.0, 64.0], [-88.5, 62.8],
    [-94.2, 58.8], [-88.0, 55.2], [-80.2, 51.5], [-78.8, 55.5], [-77.5, 60.8],
    [-73.5, 62.2], [-66.5, 60.4], [-64.2, 58.5], [-60.0, 55.2], [-55.6, 52.0],
    [-61.0, 50.2], [-66.5, 49.0], [-64.5, 47.2], [-60.2, 46.2], [-65.5, 43.5],
    [-67.0, 44.8], [-70.2, 43.6], [-69.9, 41.7], [-72.0, 41.2], [-74.0, 40.5],
    [-75.1, 38.8], [-75.9, 36.8], [-75.5, 35.2], [-77.8, 34.0], [-79.9, 32.8],
    [-81.1, 31.2], [-81.4, 29.8], [-80.5, 28.4], [-80.05, 26.8], [-80.15, 25.4],
    [-81.1, 25.1], [-81.8, 26.2], [-82.6, 27.6], [-82.8, 28.9], [-84.2, 30.0],
    [-86.8, 30.3], [-88.8, 30.2], [-89.1, 29.1], [-90.8, 29.2], [-93.8, 29.7],
    [-95.2, 29.1], [-97.1, 27.7], [-97.2, 26.0], [-97.7, 23.8], [-97.8, 22.2],
    [-97.3, 20.6], [-96.1, 19.2], [-94.4, 18.2], [-92.2, 18.6], [-90.6, 19.8],
    [-90.4, 21.1], [-89.0, 21.3], [-87.1, 21.5], [-86.8, 21.1], [-87.0, 20.4],
    [-87.4, 19.7], [-87.45, 19.1], [-87.58, 18.72], [-87.84, 18.25], [-87.88, 18.55],
    [-88.08, 18.78], [-88.24, 18.56], [-88.34, 18.49], [-88.36, 18.39], [-88.31, 18.32],
    [-88.20, 18.30], [-88.12, 18.36], [-88.09, 18.28], [-88.18, 18.14], [-88.25, 17.95],
    [-88.22, 17.78], [-88.24, 17.62], [-88.27, 17.55], [-88.182, 17.508], [-88.176, 17.494],
    [-88.186, 17.484], [-88.22, 17.46], [-88.26, 17.42], [-88.28, 17.30], [-88.26, 17.15],
    [-88.22, 16.97], [-88.28, 16.72], [-88.36, 16.51], [-88.49, 16.32], [-88.78, 16.09],
    [-88.88, 15.90], [-88.58, 15.72], [-88.0, 15.85], [-86.8, 15.82], [-85.2, 15.95],
    [-83.5, 15.0], [-83.2, 14.3], [-83.5, 13.0], [-83.7, 11.8], [-83.7, 10.7],
    [-83.0, 9.9], [-82.2, 9.2], [-81.0, 8.9], [-79.9, 9.35], [-78.8, 9.4],
    [-77.4, 8.6], [-78.1, 7.3], [-79.5, 8.9], [-80.4, 7.4], [-81.8, 8.1],
    [-83.0, 8.5], [-84.8, 9.6], [-85.7, 10.3], [-85.9, 11.2], [-87.1, 12.4],
    [-87.7, 13.1], [-89.0, 13.4], [-90.6, 13.9], [-92.2, 14.5], [-93.9, 15.9],
    [-95.2, 16.1], [-97.8, 16.0], [-99.9, 16.8], [-102.2, 17.9], [-104.5, 19.1],
    [-105.6, 20.4], [-105.4, 21.8], [-106.4, 23.2], [-108.2, 25.4], [-110.0, 27.0],
    [-112.4, 29.3], [-114.6, 31.6], [-114.8, 30.0], [-113.6, 28.4], [-112.2, 26.8],
    [-111.0, 24.8], [-109.9, 22.9], [-110.2, 23.6], [-111.7, 24.6], [-112.5, 26.1],
    [-114.4, 27.9], [-115.8, 29.8], [-117.1, 32.5], [-118.4, 33.9], [-120.6, 34.5],
    [-121.9, 36.6], [-122.5, 37.8], [-124.2, 40.5], [-124.5, 43.2], [-124.0, 46.2],
    [-124.7, 48.3], [-127.8, 51.0], [-130.5, 54.5], [-135.2, 57.5], [-139.5, 59.8],
    [-146.5, 60.8], [-151.2, 59.5], [-155.5, 57.6], [-161.8, 55.2], [-158.0, 58.6],
    [-162.5, 59.8], [-166.0, 60.5], [-164.8, 63.0], [-166.5, 64.5],
  ]),
  // Major North American & Caribbean Islands
  makePoly('Cuba', 'North America', [
    [-84.95, 21.9], [-84.2, 22.6], [-83.0, 23.0], [-82.0, 23.18], [-80.6, 23.15],
    [-78.8, 22.3], [-77.1, 21.5], [-75.6, 20.9], [-74.15, 20.22], [-74.8, 19.95],
    [-76.0, 19.95], [-77.7, 19.85], [-77.5, 20.6], [-78.8, 21.3], [-80.4, 21.8],
    [-81.5, 22.1], [-82.5, 22.5], [-83.8, 22.1], [-84.5, 21.75],
  ]),
  makePoly('Hispaniola', 'North America', [
    [-74.45, 18.4], [-73.4, 18.6], [-72.6, 19.0], [-73.3, 19.8], [-71.8, 19.9],
    [-70.3, 19.75], [-69.1, 19.2], [-68.32, 18.55], [-68.9, 18.3], [-70.2, 18.25],
    [-71.55, 17.6], [-72.4, 18.2], [-73.6, 18.1],
  ]),
  makePoly('Jamaica', 'North America', [
    [-78.37, 18.25], [-77.7, 18.48], [-76.8, 18.35], [-76.18, 17.95],
    [-76.85, 17.88], [-77.2, 17.72], [-77.9, 17.95],
  ]),
  makePoly('Puerto Rico', 'North America', [
    [-67.25, 18.45], [-66.4, 18.48], [-65.62, 18.38], [-65.8, 17.95], [-67.18, 17.95],
  ]),
  makePoly('Bahamas (Andros)', 'North America', [
    [-78.25, 25.15], [-77.7, 24.8], [-77.5, 23.7], [-78.15, 23.85],
  ]),
  makePoly('Bahamas (Great Abaco & Grand Bahama)', 'North America', [
    [-78.95, 26.68], [-77.2, 26.8], [-76.95, 25.85], [-77.65, 26.2], [-78.8, 26.48],
  ]),
  makePoly('Trinidad', 'North America', [
    [-61.85, 10.1], [-61.65, 10.75], [-60.92, 10.82], [-60.95, 10.12],
  ]),
  makePoly('Ambergris Caye', 'North America', [
    [-87.98, 18.17], [-87.85, 18.14], [-87.92, 17.92], [-88.01, 17.88], [-88.03, 17.96],
  ]),
  makePoly('Caye Caulker', 'North America', [
    [-88.04, 17.79], [-88.015, 17.78], [-88.02, 17.725], [-88.042, 17.735],
  ]),
  makePoly('St. Georges Caye', 'North America', [
    [-88.082, 17.565], [-88.068, 17.562], [-88.072, 17.542], [-88.085, 17.548],
  ]),
  makePoly('Swallow Caye & Drowned Cayes', 'North America', [
    [-88.12, 17.52], [-88.075, 17.515], [-88.08, 17.445], [-88.125, 17.46],
  ]),
  makePoly('Turneffe Atoll', 'North America', [
    [-87.86, 17.62], [-87.76, 17.56], [-87.84, 17.18], [-87.94, 17.24],
  ]),
  makePoly('Lighthouse Reef', 'North America', [
    [-87.55, 17.48], [-87.46, 17.44], [-87.53, 17.19], [-87.61, 17.24],
  ]),
  makePoly('Newfoundland', 'North America', [
    [-59.3, 47.6], [-57.8, 49.5], [-55.4, 51.5], [-53.0, 48.8], [-52.7, 46.7], [-56.0, 46.9],
  ]),
  makePoly('Vancouver Island', 'North America', [
    [-128.4, 50.8], [-126.5, 50.4], [-124.2, 49.2], [-123.3, 48.4], [-125.6, 48.9], [-127.8, 50.1],
  ]),
  makePoly('Baffin Island', 'North America', [
    [-86.0, 73.2], [-76.0, 72.5], [-64.0, 66.5], [-65.5, 62.5], [-76.0, 64.5], [-82.5, 69.5],
  ]),
  makePoly('Greenland', 'North America', [
    [-72.0, 77.5], [-60.0, 81.2], [-42.0, 83.2], [-22.0, 82.0], [-14.0, 76.0],
    [-20.5, 70.0], [-29.0, 68.0], [-36.0, 65.5], [-43.5, 59.8], [-49.5, 61.5],
    [-53.5, 66.5], [-56.0, 72.0], [-65.0, 76.0],
  ]),
  // South America (high-fidelity Caribbean, Amazon delta, Brazilian bulge, Rio de la Plata, Patagonia & Andean Pacific coasts)
  makePoly('South America', 'South America', [
    [-78.1, 8.6], [-76.8, 8.8], [-75.5, 10.6], [-74.1, 11.2], [-71.6, 12.2],
    [-71.2, 11.4], [-71.8, 10.2], [-70.2, 11.8], [-68.0, 10.6], [-65.0, 10.1],
    [-62.0, 10.6], [-60.2, 8.6], [-58.0, 6.8], [-55.0, 5.9], [-52.0, 4.5],
    [-50.0, 1.8], [-49.0, 0.2], [-47.8, -0.8], [-44.5, -2.4], [-41.2, -2.9],
    [-38.5, -3.7], [-35.2, -5.8], [-34.8, -7.8], [-35.8, -9.8], [-37.5, -11.5],
    [-38.5, -13.0], [-39.0, -16.5], [-39.8, -19.8], [-41.0, -22.2], [-43.2, -23.0],
    [-46.2, -24.0], [-48.5, -26.5], [-49.5, -29.2], [-52.2, -32.2], [-53.5, -33.8],
    [-55.0, -34.9], [-57.8, -34.6], [-56.8, -36.5], [-58.0, -38.5], [-62.0, -39.0],
    [-64.5, -40.8], [-65.0, -43.5], [-66.0, -45.8], [-67.5, -47.2], [-68.5, -50.2],
    [-68.6, -52.5], [-67.0, -54.8], [-67.5, -55.8], [-70.5, -55.2], [-73.5, -53.2],
    [-75.2, -49.0], [-74.5, -45.5], [-73.6, -42.0], [-73.5, -38.5], [-72.5, -35.5],
    [-71.6, -32.8], [-71.5, -29.8], [-70.6, -25.0], [-70.4, -21.0], [-70.6, -18.4],
    [-72.8, -16.5], [-75.5, -14.8], [-77.2, -12.0], [-79.2, -8.2], [-81.3, -4.8],
    [-80.2, -2.6], [-80.9, -1.2], [-80.1, 0.8], [-78.8, 2.5], [-77.4, 4.8], [-77.9, 7.2],
  ]),
  // Europe (mainland)
  makePoly('Europe', 'Europe', [
    [-9.5, 37.0], [-9.0, 43.0], [-1.8, 43.4], [-4.5, 48.4], [1.8, 51.0],
    [5.0, 53.3], [8.5, 57.0], [10.8, 57.7], [11.5, 59.0], [5.2, 60.5],
    [10.5, 64.0], [18.5, 69.5], [28.0, 71.0], [42.0, 68.5], [60.0, 69.5],
    [60.0, 50.0], [47.0, 46.5], [40.0, 44.0], [36.5, 45.2], [29.0, 41.2],
    [24.0, 38.0], [22.5, 36.5], [19.5, 40.5], [16.5, 38.0], [12.5, 42.0],
    [13.8, 45.6], [9.0, 44.4], [5.0, 43.3], [3.2, 42.2], [-0.5, 38.0],
    [-5.5, 36.0],
  ]),
  makePoly('Great Britain', 'Europe', [
    [-5.6, 50.1], [-3.2, 53.5], [-5.4, 58.6], [-2.0, 57.6], [1.7, 52.6],
    [1.4, 51.1], [-2.0, 50.6],
  ]),
  makePoly('Ireland', 'Europe', [
    [-10.2, 51.8], [-9.5, 54.4], [-6.0, 55.2], [-6.1, 52.2],
  ]),
  makePoly('Iceland', 'Europe', [
    [-24.2, 65.5], [-19.0, 66.4], [-13.5, 65.2], [-17.5, 63.4], [-22.6, 64.0],
  ]),
  // Africa
  makePoly('Africa', 'Africa', [
    [-17.4, 14.7], [-16.0, 21.0], [-13.0, 28.0], [-9.5, 32.5], [-5.8, 35.8],
    [3.0, 36.8], [10.8, 37.0], [11.5, 33.2], [20.0, 32.5], [32.5, 31.3],
    [34.8, 28.0], [39.5, 18.0], [43.3, 12.6], [51.3, 11.8], [49.0, 5.5],
    [41.5, -1.5], [40.5, -11.0], [35.0, -19.5], [32.8, -26.5], [28.0, -33.0],
    [20.0, -34.8], [18.3, -33.8], [14.5, -22.5], [12.0, -15.5], [12.0, -6.0],
    [9.2, 0.5], [9.0, 4.2], [3.5, 6.4], [-4.0, 5.2], [-10.5, 6.2], [-15.5, 11.2],
  ]),
  makePoly('Madagascar', 'Africa', [
    [43.4, -25.1], [44.2, -19.5], [49.3, -12.1], [50.4, -15.5], [47.2, -25.0],
  ]),
  // Asia
  makePoly('Asia', 'Asia', [
    [26.2, 40.0], [35.5, 42.0], [41.5, 41.5], [48.5, 46.0], [58.0, 51.0],
    [60.0, 69.5], [75.0, 72.5], [104.0, 77.5], [135.0, 72.0], [170.0, 69.0],
    [179.0, 66.0], [165.0, 60.0], [161.0, 53.0], [156.5, 51.0], [141.0, 54.0],
    [135.5, 44.0], [129.0, 35.1], [126.5, 37.5], [124.0, 40.0], [118.0, 39.0],
    [122.0, 37.0], [121.8, 31.2], [120.5, 27.0], [114.2, 22.3], [108.0, 21.5],
    [109.2, 12.2], [105.0, 8.6], [100.5, 13.5], [103.8, 1.3], [100.0, 5.5],
    [98.0, 16.5], [92.2, 21.0], [88.5, 22.0], [85.0, 19.5], [80.2, 13.0],
    [77.5, 8.1], [73.0, 19.0], [68.5, 23.5], [66.8, 25.2], [56.5, 26.8],
    [50.0, 29.5], [56.0, 24.5], [59.8, 22.5], [54.0, 17.0], [43.5, 12.7],
    [35.0, 29.5], [35.5, 33.8], [36.0, 36.8], [27.0, 37.0],
  ]),
  makePoly('Japan (Honshu & Hokkaido)', 'Asia', [
    [130.5, 33.5], [135.5, 35.8], [140.5, 38.5], [145.0, 43.5], [141.5, 45.2],
    [140.0, 41.2], [139.8, 35.5], [136.0, 33.8], [131.0, 31.5],
  ]),
  makePoly('Sumatra', 'Asia', [
    [95.3, 5.5], [99.5, 3.2], [104.5, -1.5], [105.8, -5.8], [103.5, -5.0], [97.5, 1.5],
  ]),
  makePoly('Borneo', 'Asia', [
    [109.0, 1.5], [115.5, 5.8], [118.8, 5.2], [117.5, -3.5], [111.5, -3.2],
  ]),
  makePoly('Java', 'Asia', [
    [105.5, -6.4], [114.4, -7.8], [114.0, -8.7], [106.0, -7.3],
  ]),
  makePoly('Sri Lanka', 'Asia', [
    [79.7, 9.7], [81.8, 7.2], [80.6, 5.9], [79.8, 7.5],
  ]),
  // Australia & Oceania
  makePoly('Australia', 'Australia & Oceania', [
    [114.0, -22.0], [122.0, -17.5], [130.8, -12.4], [136.8, -12.4], [142.5, -10.8],
    [146.0, -18.5], [153.6, -28.2], [151.3, -33.9], [149.8, -37.5], [141.0, -38.2],
    [136.0, -35.0], [128.0, -31.8], [115.1, -34.3], [113.5, -26.0],
  ]),
  makePoly('New Guinea', 'Australia & Oceania', [
    [131.0, -1.5], [141.0, -2.5], [150.5, -10.2], [147.0, -9.8], [138.0, -7.5], [132.5, -4.0],
  ]),
  makePoly('New Zealand', 'Australia & Oceania', [
    [172.8, -34.5], [178.4, -37.7], [175.2, -41.5], [167.2, -46.4], [166.5, -45.5], [173.8, -39.2],
  ]),
  makePoly('Tasmania', 'Australia & Oceania', [
    [144.8, -40.8], [148.3, -41.0], [147.0, -43.5], [145.3, -42.6],
  ]),
  // Antarctica
  makePoly('Antarctica', 'Antarctica', [
    [-180, -73], [-150, -76], [-115, -73], [-75, -72], [-62, -64], [-56, -64],
    [-42, -77], [-15, -71], [15, -70], [45, -67.5], [75, -69], [105, -66.5],
    [138, -66.5], [168, -71.5], [180, -73], [180, -90], [-180, -90],
  ]),
];

/**
 * Calibrated real-world elevation & bathymetry anchors (SI metres).
 * Ensures Mount Everest rises ~8,849 m ASL, Mariana Trench drops ~-10,984 m,
 * and Andes, Rockies, Maya Mountains, Amazon, Tibetan Plateau, and Caribbean trenches
 * sit at authentic physical heights and depths.
 */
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

/**
 * Signed distance approximation (in degrees) to the nearest global landmass polygon.
 * Positive = inland, Negative = open ocean.
 * Uses bounding-box early rejection + ray-casting point-in-polygon + segment distance.
 */
export function evaluateLandMask(latDeg: number, lonDeg: number): {
  signedDistDeg: number;
  continent: string;
} {
  let inside = false;
  let minDistSq = Infinity;
  let matchedContinent = 'Ocean';

  for (let p = 0; p < LAND_POLYGONS.length; p++) {
    const poly = LAND_POLYGONS[p];
    // Fast bbox distance bound (pad by 18 deg for bathymetric shelf transition)
    const dxBox =
      lonDeg < poly.minLon
        ? poly.minLon - lonDeg
        : lonDeg > poly.maxLon
          ? lonDeg - poly.maxLon
          : 0;
    const dyBox =
      latDeg < poly.minLat
        ? poly.minLat - latDeg
        : latDeg > poly.maxLat
          ? latDeg - poly.maxLat
          : 0;
    const boxDistSq = dxBox * dxBox + dyBox * dyBox;
    if (boxDistSq > minDistSq && boxDistSq > 324) continue;

    const ring = poly.ring;
    const len = ring.length;
    let polyInside = false;
    let polyDistSq = Infinity;

    for (let i = 0, j = len - 1; i < len; j = i++) {
      const xi = ring[i][0];
      const yi = ring[i][1];
      const xj = ring[j][0];
      const yj = ring[j][1];

      if (
        dxBox === 0 &&
        dyBox === 0 &&
        yi > latDeg !== yj > latDeg &&
        lonDeg < ((xj - xi) * (latDeg - yi)) / (yj - yi + 1e-12) + xi
      ) {
        polyInside = !polyInside;
      }

      // Distance to edge segment (xi,yi) -> (xj,yj)
      const ex = xj - xi;
      const ey = yj - yi;
      const segLenSq = ex * ex + ey * ey;
      let t = 0;
      if (segLenSq > 1e-12) {
        t = Math.max(
          0,
          Math.min(1, ((lonDeg - xi) * ex + (latDeg - yi) * ey) / segLenSq),
        );
      }
      const px = xi + t * ex - lonDeg;
      const py = yi + t * ey - latDeg;
      const dSq = px * px + py * py;
      if (dSq < polyDistSq) polyDistSq = dSq;
    }

    if (polyInside) {
      inside = true;
      matchedContinent = poly.continent;
      if (polyDistSq < minDistSq) minDistSq = polyDistSq;
    } else if (!inside && polyDistSq < minDistSq) {
      minDistSq = polyDistSq;
    }
  }

  const dist = Math.sqrt(minDistSq);
  return {
    signedDistDeg: inside ? dist : -dist,
    continent: matchedContinent,
  };
}

/**
 * NARCO System B — Data-Driven Coastal & Civic Landmark Builder
 *
 * Purpose:
 *   Constructs recognizable real-world monuments, lighthouses, civic signs,
 *   and waterfront ferry piers directly from persistent Layer 2 OSM POI
 *   records (`chunk.pois`) at exact 1:1 WGS84 coordinates.
 * Responsibilities:
 *   - Reconstruct OSM `kind === 'lighthouse'` POIs (e.g., Baron Bliss
 *     Lighthouse) with tapered red lower plinth, white cylindrical tower,
 *     cantilevered steel gallery, glass lantern room, glowing beacon, red
 *     conical dome, and adjacent memorial obelisk.
 *   - Reconstruct OSM civic/sign monuments matching `/belize\s*sign/i`
 *     (e.g., The Belize Sign Monument) with stepped concrete plaza and
 *     six true-scale colorful 3D sculptural block letters (`B-E-L-I-Z-E`).
 *   - Reconstruct OSM `kind === 'ferry_terminal'` POIs with timber-and-concrete
 *     waterfront pier decks on pilings and shaded passenger shelters.
 * Dependencies:
 *   - `three`, `../constants.ts`, `../geospatial/geospatialPipeline.ts`,
 *     `../world/worldRegistryTypes.ts`, `./chunkGeometryUtils.ts`.
 * Invariants:
 *   - 100% data-driven from Layer 2 POIs; zero hardcoded demo scenes.
 *   - All geometry vertices are finite ENU local meters with verified winding.
 * Limitations:
 *   - Additional regional monument archetypes can be added cleanly by POI kind.
  * v0.1.33: structural ElevationSampler supports exact revision memo and dependency tracing;
 * tests/construction-elevation-dependencies.ts. No change to terrain coordinates or units.
 */

import * as THREE from 'three';

import {WGS84_MEAN_RADIUS} from '../constants.ts';
import type {ElevationSampler} from './constructionElevationMemo.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
import {
  createPosNormUvBuf,
  createPosNormUvColBuf,
  pushBox,
  pushColoredBox,
  pushColoredTaperedCylinder,
  pushCylinderPillar,
  toBufferGeometry,
  toColoredBufferGeometry,
  type PosNormUvBuf,
  type PosNormUvColBuf,
} from './chunkGeometryUtils.ts';

export interface ChunkLandmarkGeometries {
  painted: THREE.BufferGeometry | null;
  concrete: THREE.BufferGeometry | null;
  steel: THREE.BufferGeometry | null;
  glass: THREE.BufferGeometry | null;
  beacon: THREE.BufferGeometry | null;
  landmarkCount: number;
}

export function buildChunkLandmarks(
  chunk: NarcoChunkData,
  anchorLat: number,
  anchorLon: number,
  metersPerLat: number,
  metersPerLon: number,
  pipeline: ElevationSampler
): ChunkLandmarkGeometries {
  const painted = createPosNormUvColBuf();
  const concrete = createPosNormUvBuf();
  const steel = createPosNormUvBuf();
  const glass = createPosNormUvBuf();
  const beacon = createPosNormUvBuf();
  let landmarkCount = 0;

  const toLocal = (lat: number, lon: number) => {
    const east = (lon - anchorLon) * metersPerLon;
    const south = -(lat - anchorLat) * metersPerLat;
    const curveDrop = (east * east + south * south) / (2.0 * WGS84_MEAN_RADIUS);
    const elev = pipeline.sampleElevation(lat, lon) - curveDrop;
    return {east, south, elev};
  };

  for (const poi of chunk.pois) {
    const lowerName = (poi.name || '').toLowerCase();
    const loc = toLocal(poi.lat, poi.lon);
    const baseY = Math.max(1.25, loc.elev);

    if (poi.kind === 'lighthouse' || lowerName.includes('lighthouse')) {
      emitLighthouseMonument(
        painted,
        concrete,
        steel,
        glass,
        beacon,
        loc.east,
        baseY,
        loc.south
      );
      landmarkCount++;
    } else if (/belize\s*sign/i.test(poi.name || '')) {
      emitBelizeSignMonument(painted, concrete, loc.east, baseY, loc.south);
      landmarkCount++;
    } else if (poi.kind === 'ferry_terminal') {
      emitFerryTerminalPier(
        painted,
        concrete,
        steel,
        loc.east,
        Math.max(1.15, loc.elev),
        loc.south
      );
      landmarkCount++;
    }
  }

  return {
    painted: toColoredBufferGeometry(painted),
    concrete: toBufferGeometry(concrete),
    steel: toBufferGeometry(steel),
    glass: toBufferGeometry(glass),
    beacon: toBufferGeometry(beacon),
    landmarkCount,
  };
}

/**
 * Baron Bliss Lighthouse & Memorial Tomb archetype (1:1 human scale: ~15.8 m total height).
 */
function emitLighthouseMonument(
  painted: PosNormUvColBuf,
  concrete: PosNormUvBuf,
  steel: PosNormUvBuf,
  glass: PosNormUvBuf,
  beacon: PosNormUvBuf,
  x: number,
  baseY: number,
  z: number
): void {
  // Stepped circular granite/concrete waterfront pedestal
  pushCylinderPillar(concrete, x, baseY - 1.2, z, 4.4, 1.55, 20);
  pushCylinderPillar(concrete, x, baseY + 0.35, z, 3.65, 0.45, 20);
  const deckY = baseY + 0.8;

  // Iconic red-painted tapered lower plinth (4.5 m tall)
  pushColoredTaperedCylinder(
    painted,
    x,
    deckY,
    z,
    2.55,
    2.05,
    4.5,
    18,
    0.76,
    0.16,
    0.15
  );
  // Crisp white collar band between red plinth and white tower
  pushColoredTaperedCylinder(
    painted,
    x,
    deckY + 4.45,
    z,
    2.14,
    2.14,
    0.32,
    18,
    0.94,
    0.94,
    0.92
  );

  // White-painted tapered cylindrical tower shaft (8.0 m tall)
  pushColoredTaperedCylinder(
    painted,
    x,
    deckY + 4.75,
    z,
    1.98,
    1.36,
    8.0,
    18,
    0.93,
    0.93,
    0.91
  );

  // Dark framed entrance doorway at base of red plinth facing west/landward
  pushBox(steel, x - 2.38, deckY + 1.12, z, 0, 1, 0.24, 2.2, 1.15);
  pushBox(concrete, x - 2.95, deckY + 0.14, z, 0, 1, 1.1, 0.28, 1.8);

  // Cantilevered upper gallery deck + steel railing stanchions
  const galleryY = deckY + 12.75;
  pushCylinderPillar(concrete, x, galleryY - 0.24, z, 2.05, 0.3, 18);
  const stanchions = 14;
  for (let i = 0; i < stanchions; i++) {
    const a0 = (i / stanchions) * Math.PI * 2;
    const a1 = ((i + 1) / stanchions) * Math.PI * 2;
    const r = 1.94;
    const px = x + Math.cos(a0) * r;
    const pz = z + Math.sin(a0) * r;
    pushBox(steel, px, galleryY + 0.56, pz, 1, 0, 0.06, 1.05, 0.06);
    const nx = x + Math.cos(a1) * r;
    const nz = z + Math.sin(a1) * r;
    const dx = nx - px;
    const dz = nz - pz;
    const len = Math.hypot(dx, dz) || 1;
    pushBox(
      steel,
      (px + nx) * 0.5,
      galleryY + 1.04,
      (pz + nz) * 0.5,
      dx / len,
      dz / len,
      0.06,
      0.06,
      len + 0.04
    );
  }

  // Lantern room: dark steel base drum, glass glazing ring, glowing beacon core
  pushColoredTaperedCylinder(painted, x, galleryY + 0.06, z, 1.24, 1.24, 0.72, 14, 0.2, 0.22, 0.25);
  pushCylinderPillar(glass, x, galleryY + 0.78, z, 1.12, 1.48, 14);
  pushCylinderPillar(beacon, x, galleryY + 1.05, z, 0.52, 0.92, 10);

  // Iconic red conical roof dome + spire finial
  pushColoredTaperedCylinder(
    painted,
    x,
    galleryY + 2.26,
    z,
    1.38,
    0.16,
    1.45,
    16,
    0.78,
    0.15,
    0.14
  );
  pushCylinderPillar(steel, x, galleryY + 3.65, z, 0.05, 1.15, 6);

  // Adjacent Baron Bliss Granite Memorial Tomb & Obelisk (6.5 m west of tower)
  const tx = x - 6.8;
  const tz = z + 1.2;
  pushBox(concrete, tx, baseY + 0.24, tz, 1, 0, 2.8, 0.56, 3.6);
  pushBox(concrete, tx, baseY + 0.85, tz, 1, 0, 1.45, 0.95, 2.1);
  pushColoredTaperedCylinder(painted, tx, baseY + 1.32, tz, 0.42, 0.14, 2.4, 4, 0.84, 0.82, 0.78);
}

/**
 * The Belize Sign Monument (Fort George Waterfront): stepped concrete pad +
 * 6 true-scale 3D colorful block letters `B-E-L-I-Z-E` (~2.35 m tall).
 */
function emitBelizeSignMonument(
  painted: PosNormUvColBuf,
  concrete: PosNormUvBuf,
  x: number,
  baseY: number,
  z: number
): void {
  // Orient sign parallel to Fort George seafront promenade (angled slightly SE)
  const dirX = 0.82;
  const dirZ = 0.57;
  const normX = -dirZ;
  const normZ = dirX;

  // Stepped concrete monument plaza base (12.8 m long x 3.6 m deep)
  pushBox(concrete, x, baseY - 0.12, z, dirX, dirZ, 3.8, 0.56, 13.0);
  pushBox(concrete, x, baseY + 0.28, z, dirX, dirZ, 2.5, 0.28, 11.8);
  const topY = baseY + 0.42;

  const letters: ReadonlyArray<{
    ch: 'B' | 'E' | 'L' | 'I' | 'Z';
    rgb: [number, number, number];
  }> = [
    {ch: 'B', rgb: [0.88, 0.18, 0.20]}, // Caribbean red
    {ch: 'E', rgb: [0.95, 0.74, 0.12]}, // Sun yellow
    {ch: 'L', rgb: [0.14, 0.52, 0.86]}, // Belize blue
    {ch: 'I', rgb: [0.16, 0.68, 0.34]}, // Rainforest green
    {ch: 'Z', rgb: [0.93, 0.44, 0.14]}, // Tropical orange
    {ch: 'E', rgb: [0.76, 0.18, 0.56]}, // Hibiscus magenta
  ];

  const spacing = 1.82;
  const startOff = -((letters.length - 1) * spacing) * 0.5;
  const h = 2.35;
  const w = 1.38;
  const depth = 0.46;
  const stroke = 0.34;

  for (let i = 0; i < letters.length; i++) {
    const {ch, rgb} = letters[i];
    const along = startOff + i * spacing;
    const lx = x + dirX * along;
    const lz = z + dirZ * along;
    const [r, g, b] = rgb;

    // Emit clean 3D block letter strokes (aligned along `dir`, depth along `norm`)
    const bar = (localAlong: number, localY: number, segW: number, segH: number) => {
      pushColoredBox(
        painted,
        lx + dirX * localAlong,
        topY + localY,
        lz + dirZ * localAlong,
        normX,
        normZ,
        segW,
        segH,
        depth,
        r,
        g,
        b
      );
    };

    if (ch === 'B') {
      bar(-w * 0.36, h * 0.5, stroke, h);
      bar(0.05, h - stroke * 0.5, w * 0.88, stroke);
      bar(0.05, h * 0.52, w * 0.88, stroke * 0.9);
      bar(0.05, stroke * 0.5, w * 0.88, stroke);
      bar(w * 0.36, h * 0.74, stroke, h * 0.46);
      bar(w * 0.38, h * 0.26, stroke, h * 0.46);
    } else if (ch === 'E') {
      bar(-w * 0.36, h * 0.5, stroke, h);
      bar(0.06, h - stroke * 0.5, w * 0.92, stroke);
      bar(0.0, h * 0.52, w * 0.78, stroke * 0.9);
      bar(0.06, stroke * 0.5, w * 0.92, stroke);
    } else if (ch === 'L') {
      bar(-w * 0.36, h * 0.5, stroke, h);
      bar(0.06, stroke * 0.5, w * 0.92, stroke);
    } else if (ch === 'I') {
      bar(0, h * 0.5, stroke * 1.15, h);
      bar(0, h - stroke * 0.5, w * 0.68, stroke * 0.85);
      bar(0, stroke * 0.5, w * 0.68, stroke * 0.85);
    } else if (ch === 'Z') {
      bar(0, h - stroke * 0.5, w * 0.96, stroke);
      bar(0, stroke * 0.5, w * 0.96, stroke);
      // Stepped 3-block diagonal core for crisp silhouette without rotated UV skew
      bar(w * 0.22, h * 0.72, stroke * 1.05, h * 0.32);
      bar(0, h * 0.5, stroke * 1.1, h * 0.34);
      bar(-w * 0.22, h * 0.28, stroke * 1.05, h * 0.32);
    }
  }
}

/**
 * Waterfront Ferry Terminal Pier & Passenger Shelter Canopy (1:1 human scale).
 */
function emitFerryTerminalPier(
  painted: PosNormUvColBuf,
  concrete: PosNormUvBuf,
  steel: PosNormUvBuf,
  x: number,
  baseY: number,
  z: number
): void {
  const deckY = Math.max(1.25, baseY);
  // Concrete quay deck + pilings down to riverbed
  pushBox(concrete, x, deckY - 0.16, z, 1, 0, 8.5, 0.36, 14.0);
  for (const ox of [-3.4, 3.4]) {
    for (const oz of [-5.5, 0, 5.5]) {
      pushCylinderPillar(concrete, x + ox, -3.4, z + oz, 0.24, deckY + 3.25, 8);
    }
  }
  // Shaded passenger waiting shelter canopy (3.4 m clear headroom)
  for (const ox of [-2.4, 2.4]) {
    for (const oz of [-4.0, 0, 4.0]) {
      pushBox(steel, x + ox, deckY + 1.75, z + oz, 1, 0, 0.14, 3.5, 0.14);
    }
  }
  pushColoredBox(painted, x, deckY + 3.6, z, 1, 0, 5.8, 0.22, 9.6, 0.15, 0.42, 0.66);
}

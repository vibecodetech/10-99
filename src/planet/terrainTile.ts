/**
 * File: src/planet/terrainTile.ts — L3 cube-sphere mesh construction.
 * Purpose: emit local-origin terrain and distant water render attributes.
 * Responsibilities: sampling, vertices, normals, colors, skirts and bounds.
 * Non-responsibilities: selection, persistence, player collision.
 * Depends on: geodesy/wgs84.ts, geospatial/geospatialPipeline.ts, geospatial/urbanTerrainPolicy.ts, world/legacyTerrainSupport.ts, types.ts, three.
 * Depends also on terrainTileColor.ts (R180 neutral marine surface palette),
 * terrainGridTopology.ts (R183 sampled saddle connectivity).
 * Consumers: terrainQuadtree.ts; tests/urban-engine-continuity.ts.
 * Public: TerrainTileKey, BuiltTerrainTile, TILE_GRID_SEGMENTS, makeTileId, buildTerrainTile.
 * State/lifecycle: caller owns emitted buffers; deterministic for fixed sampler.
 * Units: geodetic degrees, ECEF metres, tile-grid indices.
 * Contracts: lift only classified wet terrain to its local stage; skirts inherit edge lift,
 * source elevations unchanged; record whether any grid vertex uses urban policy;
 * no external IO.
 * Limitations: coarse triangulation and sampler accuracy limit shore detail.
 * Tests: tests/urban-engine-continuity.ts, tests/inland-terrain-continuity.ts,
 * tests/terrain-stage-eligibility.ts; R90 register.
 * v0.1.39: persistentTerrainRefresh.ts records national DEM coverage and revision.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/planetary-continuity.md;
 * CHANGELOG.md (0.1.7-alpha).
 * R180 removes depth-derived orbital water coloring at every tile LOD; source
 * bed/stage, mapped inland water and local micro-terrain remain unchanged.
 * Tests terrain-screen-detail.ts; KB r180-terrain-audit.md.
 * R183 uses shared physical center samples for ambiguous wet/dry cells only;
 * normal buffer temporarily stores wet flags, overwritten before publication.
 * Tests terrain-grid-topology.ts, terrain-grid-topology-mesh.ts; KB r183-terrain-topology-audit.md.
 * Status: implemented; runtime acceptance pending.
 */
import * as THREE from 'three';

import {
  cubeFaceUvToUnitDir,
  geodeticToEcef,
  unitDirToLatLon,
} from '../geodesy/wgs84.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {inBelizeCityTerrainRegion} from '../geospatial/urbanTerrainPolicy.ts';
import {inPersistentNationalTerrain} from '../geospatial/persistentTerrainRefresh.ts';
import {EcefVec3} from '../types.ts';
import {terrainWaterStage} from '../world/legacyTerrainSupport.ts';
import {terrainTileColor} from './terrainTileColor.ts';
import {writeTerrainGridIndices} from './terrainGridTopology.ts';

export const TILE_GRID_SEGMENTS = 20;

export interface TerrainTileKey {
  face: number;
  level: number;
  x: number;
  y: number;
}

export interface BuiltTerrainTile {
  id: string;
  key: TerrainTileKey;
  centerEcef: EcefVec3;
  centerNormal: EcefVec3;
  boundingRadiusMeters: number;
  geometry: THREE.BufferGeometry;
  triangleCount: number;
  lastUsedFrame: number;
  elevationRevision:number;
  // Sampling membership, not the tile centre or an assumed LOD threshold.
  samplesUrbanTerrain:boolean;
  demRevision:number;
  samplesNationalTerrain:boolean;
}

const LOD_HEAT_COLORS: readonly [number, number, number][] = [
  [0.2, 0.45, 0.95],
  [0.15, 0.72, 0.95],
  [0.15, 0.85, 0.65],
  [0.32, 0.88, 0.32],
  [0.75, 0.88, 0.2],
  [0.96, 0.72, 0.16],
  [0.98, 0.48, 0.18],
  [0.95, 0.25, 0.28],
  [0.86, 0.28, 0.75],
  [0.64, 0.42, 0.98],
  [0.94, 0.94, 0.98],
];

export function makeTileId(key: TerrainTileKey): string {
  return `${key.face}:${key.level}:${key.x}:${key.y}`;
}

/**
 * Generates a single WGS84 Cube-Sphere terrain tile geometry with:
 * - Relative-to-center binary64 ECEF origin; Float32 local precision depends on tile span
 * - Per-vertex unit ECEF direction (`aUnitDir`) for the geodetic local-patch hemisphere gate
 * - Outward-wound downward perimeter skirts compatible with FrontSide culling (eliminating
 *   double-sided backface bleed-through and coastal z-fighting)
 * - Biome vertex colors + optional LOD heat tint
 */
export function buildTerrainTile(
  key: TerrainTileKey,
  pipeline: GeospatialPipeline,
  lodHeatMode: boolean,
): BuiltTerrainTile {
  const N = TILE_GRID_SEGMENTS;
  const vertsPerSide = N + 1;
  const gridVertCount = vertsPerSide * vertsPerSide;
  const skirtVertCount = vertsPerSide * 4;
  const totalVerts = gridVertCount + skirtVertCount;

  const span = 2.0 / (1 << key.level);
  const uMin = -1.0 + key.x * span;
  const vMin = -1.0 + key.y * span;

  const highDetail = key.level >= 7;

  // Tile center in 64-bit ECEF (Relative-To-Center anchor)
  const centerDir = cubeFaceUvToUnitDir(
    key.face,
    uMin + span * 0.5,
    vMin + span * 0.5,
  );
  const centerGeo = unitDirToLatLon(centerDir.x, centerDir.y, centerDir.z);
  const centerSample = pipeline.sampleTerrain(
    centerGeo.latDeg,
    centerGeo.lonDeg,
    highDetail,
  );
  // The coarse visual surface follows the local stage, not datum zero.
  const centerStage=terrainWaterStage(centerSample);
  const centerAlt=highDetail?centerSample.elevationMeters:centerStage??centerSample.elevationMeters;
  const centerEcef = geodeticToEcef(
    centerGeo.latDeg,
    centerGeo.lonDeg,
    centerAlt,
  );

  const positions = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const unitDirs = new Float32Array(totalVerts * 3);
  const seaLift = new Float32Array(totalVerts * 3);

  const heatRgb = LOD_HEAT_COLORS[key.level % LOD_HEAT_COLORS.length];
  let maxDistSq = 0;
  let samplesUrbanTerrain = false;
  let samplesNationalTerrain=inPersistentNationalTerrain(centerGeo.latDeg,centerGeo.lonDeg);

  // Skirt drop proportional to tile span; mitigates gaps, not exact LOD stitching.
  const approxTileSpanMeters = 10_000_000 / (1 << key.level);
  const skirtDepth = Math.max(8.0, Math.min(28_000.0, approxTileSpanMeters * 0.06));

  const tempDir: EcefVec3 = {x: 0, y: 0, z: 0};
  const tempEcef: EcefVec3 = {x: 0, y: 0, z: 0};

  for (let row = 0; row <= N; row++) {
    const v = vMin + (row / N) * span;
    for (let col = 0; col <= N; col++) {
      const u = uMin + (col / N) * span;
      cubeFaceUvToUnitDir(key.face, u, v, tempDir);
      const {latDeg, lonDeg} = unitDirToLatLon(
        tempDir.x,
        tempDir.y,
        tempDir.z,
      );
      // Every level uses city hydrology at these vertices; retain the exact
      // sampling membership so boundary/coarse tiles can refresh after hydration.
      if (inBelizeCityTerrainRegion(latDeg, lonDeg)) samplesUrbanTerrain = true;
      // Record the national DEM dependency even before the source hydrates.
      if(inPersistentNationalTerrain(latDeg,lonDeg))samplesNationalTerrain=true;
      const sample = pipeline.sampleTerrain(latDeg, lonDeg, highDetail);

      const stage=terrainWaterStage(sample);
      const vertexAlt=highDetail?sample.elevationMeters:stage??sample.elevationMeters;
      geodeticToEcef(latDeg, lonDeg, vertexAlt, tempEcef);

      const lx = tempEcef.x - centerEcef.x;
      const ly = tempEcef.y - centerEcef.y;
      const lz = tempEcef.z - centerEcef.z;

      const idx = row * vertsPerSide + col;
      const i3 = idx * 3;
      positions[i3] = lx;
      positions[i3 + 1] = ly;
      positions[i3 + 2] = lz;

      // Temporarily reuse the normal array for wet flags; computeVertexNormals
      // resets this attribute before any geometry is returned or rendered.
      normals[i3] = stage===null?0:1;

      unitDirs[i3] = tempDir.x;
      unitDirs[i3 + 1] = tempDir.y;
      unitDirs[i3 + 2] = tempDir.z;
      // The geodetic normal is the height axis. Detailed tiles retain bed
      // geometry until the existing render handoff; dry terrain never lifts.
      const lift=stage===null?0:stage-vertexAlt;
      seaLift[i3]=tempDir.x*lift;seaLift[i3+1]=tempDir.y*lift;seaLift[i3+2]=tempDir.z*lift;

      // No fabricated reef or continental-shelf rings from provisional bed depth.
      const [cr,cg,cb]=terrainTileColor(sample,stage);

      if (lodHeatMode) {
        colors[i3] = cr * 0.45 + heatRgb[0] * 0.55;
        colors[i3 + 1] = cg * 0.45 + heatRgb[1] * 0.55;
        colors[i3 + 2] = cb * 0.45 + heatRgb[2] * 0.55;
      } else {
        colors[i3] = cr;
        colors[i3 + 1] = cg;
        colors[i3 + 2] = cb;
      }

      // Include the full shader displacement in the conservative culling bound.
      const dSq=lx*lx+ly*ly+lz*lz;
      const liftedSq=(lx+seaLift[i3])**2+(ly+seaLift[i3+1])**2+(lz+seaLift[i3+2])**2;
      maxDistSq=Math.max(maxDistSq,dSq,liftedSq);
    }
  }

  // Build main grid indices first so vertex normals are computed strictly on the smooth terrain surface
  const gridIndicesCount = N * N * 6;
  const skirtIndicesCount = N * 4 * 6;
  const gridIndices = new Uint32Array(gridIndicesCount);
  // Resolve ambiguous checkerboard cells using the same physical bed/stage
  // sampler as grounding. No new vertices or scratch buffers are allocated.
  let ptr=writeTerrainGridIndices(gridIndices,N,normals,(row,col)=>{
    const u=uMin+((col+.5)/N)*span,v=vMin+((row+.5)/N)*span;
    cubeFaceUvToUnitDir(key.face,u,v,tempDir);
    const {latDeg,lonDeg}=unitDirToLatLon(tempDir.x,tempDir.y,tempDir.z);
    // Center queries participate in source hydration invalidation too.
    if(inBelizeCityTerrainRegion(latDeg,lonDeg))samplesUrbanTerrain=true;
    if(inPersistentNationalTerrain(latDeg,lonDeg))samplesNationalTerrain=true;
    return terrainWaterStage(pipeline.samplePhysicalTerrain(latDeg,lonDeg))!==null;
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('aUnitDir', new THREE.BufferAttribute(unitDirs, 3));
  geometry.setAttribute('aSeaLift',new THREE.BufferAttribute(seaLift,3));
  geometry.setIndex(new THREE.BufferAttribute(gridIndices, 1));
  geometry.computeVertexNormals();

  // Enforce outward-facing winding & smooth normals on every cube face BEFORE appending vertical skirts
  const centerIdx = Math.floor(N * 0.5) * vertsPerSide + Math.floor(N * 0.5);
  const computedNormals = geometry.getAttribute('normal') as THREE.BufferAttribute;
  const dotOutward =
    computedNormals.getX(centerIdx) * centerDir.x +
    computedNormals.getY(centerIdx) * centerDir.y +
    computedNormals.getZ(centerIdx) * centerDir.z;
  const flipped = dotOutward < 0;
  if (flipped) {
    for (let i = 0; i < gridIndices.length; i += 3) {
      const tmp = gridIndices[i + 1];
      gridIndices[i + 1] = gridIndices[i + 2];
      gridIndices[i + 2] = tmp;
    }
    geometry.setIndex(new THREE.BufferAttribute(gridIndices, 1));
    geometry.computeVertexNormals();
  }

  // Copy grid indices into full buffer and append 4 outward-facing anti-crack skirts
  const indices = new Uint32Array(gridIndicesCount + skirtIndicesCount);
  indices.set(gridIndices, 0);
  ptr = gridIndicesCount;

  let skirtCursor = gridVertCount;
  const addSkirtEdge = (
    getEdgeIdx: (step: number) => number,
    outwardFlip: boolean,
  ): void => {
    const startVert = skirtCursor;
    for (let s = 0; s <= N; s++) {
      const src = getEdgeIdx(s);
      const src3 = src * 3;
      const dst3 = skirtCursor * 3;
      const nx = computedNormals.getX(src);
      const ny = computedNormals.getY(src);
      const nz = computedNormals.getZ(src);
      positions[dst3] = positions[src3] - centerDir.x * skirtDepth;
      positions[dst3 + 1] = positions[src3 + 1] - centerDir.y * skirtDepth;
      positions[dst3 + 2] = positions[src3 + 2] - centerDir.z * skirtDepth;
      computedNormals.setXYZ(skirtCursor, nx, ny, nz);
      colors[dst3] = colors[src3];
      colors[dst3 + 1] = colors[src3 + 1];
      colors[dst3 + 2] = colors[src3 + 2];
      unitDirs[dst3] = unitDirs[src3];
      unitDirs[dst3 + 1] = unitDirs[src3 + 1];
      unitDirs[dst3 + 2] = unitDirs[src3 + 2];
      // Keep the water-side skirt joined to the lifted surface edge.
      seaLift[dst3]=seaLift[src3];seaLift[dst3+1]=seaLift[src3+1];seaLift[dst3+2]=seaLift[src3+2];
      skirtCursor += 1;
    }
    const useFlip = flipped ? !outwardFlip : outwardFlip;
    for (let s = 0; s < N; s++) {
      const top0 = getEdgeIdx(s);
      const top1 = getEdgeIdx(s + 1);
      const bot0 = startVert + s;
      const bot1 = startVert + s + 1;
      if (useFlip) {
        indices[ptr++] = top0;
        indices[ptr++] = bot0;
        indices[ptr++] = bot1;
        indices[ptr++] = top0;
        indices[ptr++] = bot1;
        indices[ptr++] = top1;
      } else {
        indices[ptr++] = top0;
        indices[ptr++] = bot1;
        indices[ptr++] = bot0;
        indices[ptr++] = top0;
        indices[ptr++] = top1;
        indices[ptr++] = bot1;
      }
    }
  };

  // Verified outward-facing winding for FrontSide rendering
  addSkirtEdge((s) => s, true); // Bottom edge (row = 0)
  addSkirtEdge((s) => N * vertsPerSide + s, false); // Top edge (row = N)
  addSkirtEdge((s) => s * vertsPerSide, false); // Left edge (col = 0)
  addSkirtEdge((s) => s * vertsPerSide + N, true); // Right edge (col = N)

  (geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  (geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  (geometry.getAttribute('aUnitDir') as THREE.BufferAttribute).needsUpdate = true;
  computedNormals.needsUpdate = true;
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));

  const boundRadius = Math.sqrt(maxDistSq) + skirtDepth;
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), boundRadius);

  return {
    id: makeTileId(key),
    key,
    centerEcef,
    centerNormal: centerDir,
    boundingRadiusMeters: boundRadius,
    geometry,
    triangleCount: indices.length / 3,
    lastUsedFrame: 0,
    elevationRevision:pipeline.getElevationRevision(),
    samplesUrbanTerrain,
    demRevision:pipeline.getDemRevision(),samplesNationalTerrain,
  };
}

/**
 * NARCO System B — Biome-Matched Instanced Foliage & Underwater Reef Layer
 *
 * Purpose:
 *   Manages GPU-instanced local environmental vegetation and geological props
 *   (coconut palms, broadleaf rainforest trees, highland conifers, coastal
 *   mangroves, boulders, and Caribbean coral reef colonies) around the player.
 * Responsibilities:
 *   - Place deterministic biome-matched instances aligned to the local WGS84
 *     curved surface elevation.
 *   - Skip placement whenever a coordinate is occupied by a persistent Layer 2
 *     road, building footprint, or settlement street.
 * Dependencies:
 *   - `three`, `../constants.ts`, `../geospatial/geospatialPipeline.ts`,
 *     `../geospatial/noise.ts`, `./biomeGeometryFactory.ts`.
 * Invariants:
 *   - Deterministic placement via `hash2D`; consistent across sessions.
 *   - Releases all geometries and materials cleanly in `dispose()`.
 * Limitations:
 *   - Covers a 260 m radius around the local terrain anchor; procedural placement.
 * File: src/planet/biomeFoliageLayer.ts; consumer: localEnvironment.ts.
 * Depends also on chunkGeodeticProjection.ts; state owns GPU instance buffers.
 * Contract: use allocation capacity (instanceMatrix.count), not last visible count.
 * Units: metres and WGS84 coordinates; deterministic placement per grid sample.
 * Tests: browser reconstruction/streaming; no exact species survey.
 * Knowledge: .aistudio/knowledge/project_engineering_reference/artifacts/planetary-continuity.md.
 * Status: implementation updated, visual validation pending.
 */

import * as THREE from 'three';

import {WGS84_MEAN_RADIUS} from '../constants.ts';
import {ChunkGeodeticProjection} from './chunkGeodeticProjection.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {hash2D} from '../geospatial/noise.ts';
import {
  createBroadleafCrownGeometry,
  createConiferCrownGeometry,
  createMangrovePropRootsGeometry,
  createPalmCrownGeometry,
  createPalmTrunkGeometry,
} from './biomeGeometryFactory.ts';

export class BiomeFoliageLayer extends THREE.Group {
  private readonly palmTrunkMesh: THREE.InstancedMesh;
  private readonly palmCrownMesh: THREE.InstancedMesh;
  private readonly broadleafTrunkMesh: THREE.InstancedMesh;
  private readonly broadleafCrownMesh: THREE.InstancedMesh;
  private readonly coniferTrunkMesh: THREE.InstancedMesh;
  private readonly coniferCrownMesh: THREE.InstancedMesh;
  private readonly mangroveRootsMesh: THREE.InstancedMesh;
  private readonly mangroveCrownMesh: THREE.InstancedMesh;
  private readonly rockMesh: THREE.InstancedMesh;
  private readonly coralMesh: THREE.InstancedMesh;

  private readonly dummy = new THREE.Object3D();
  private readonly tempColor = new THREE.Color();

  constructor() {
    super();
    this.name = 'BiomeFoliageLayer';

    this.palmTrunkMesh = this.makeInstanced(createPalmTrunkGeometry(), 0x866d54, 0.92, 360, true);
    this.palmCrownMesh = this.makeInstanced(
      createPalmCrownGeometry(),
      0x458b3c,
      0.66,
      360,
      true,
      THREE.DoubleSide
    );

    const treeTrunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 4.8, 7);
    treeTrunkGeo.translate(0, 2.4, 0);
    this.broadleafTrunkMesh = this.makeInstanced(treeTrunkGeo, 0x5c4330, 0.94, 420, true);
    this.broadleafCrownMesh = this.makeInstanced(createBroadleafCrownGeometry(), 0x346b34, 0.74, 420, true);

    const pineTrunkGeo = new THREE.CylinderGeometry(0.14, 0.28, 3.6, 6);
    pineTrunkGeo.translate(0, 1.8, 0);
    this.coniferTrunkMesh = this.makeInstanced(pineTrunkGeo, 0x4e3929, 0.94, 360, true);
    this.coniferCrownMesh = this.makeInstanced(createConiferCrownGeometry(), 0x24492d, 0.78, 360, true);

    this.mangroveRootsMesh = this.makeInstanced(createMangrovePropRootsGeometry(), 0x5f4e3c, 0.92, 200, true);
    const mangroveCrownGeo = new THREE.IcosahedronGeometry(2.15, 1);
    mangroveCrownGeo.scale(1.25, 0.72, 1.25);
    mangroveCrownGeo.translate(0, 3.25, 0);
    this.mangroveCrownMesh = this.makeInstanced(mangroveCrownGeo, 0x2f6835, 0.72, 200, true);

    const rockGeo = new THREE.DodecahedronGeometry(0.9, 1);
    rockGeo.scale(1.25, 0.65, 1.0);
    rockGeo.translate(0, 0.35, 0);
    this.rockMesh = this.makeInstanced(rockGeo, 0x6c6a63, 0.95, 220, false);

    const coralGeo = new THREE.IcosahedronGeometry(0.85, 1);
    coralGeo.scale(1.3, 0.7, 1.1);
    coralGeo.translate(0, 0.4, 0);
    this.coralMesh = this.makeInstanced(coralGeo, 0xc97b5d, 0.78, 260, false);

    this.add(
      this.palmTrunkMesh,
      this.palmCrownMesh,
      this.broadleafTrunkMesh,
      this.broadleafCrownMesh,
      this.coniferTrunkMesh,
      this.coniferCrownMesh,
      this.mangroveRootsMesh,
      this.mangroveCrownMesh,
      this.rockMesh,
      this.coralMesh
    );
  }

  private makeInstanced(
    geo: THREE.BufferGeometry,
    color: number,
    roughness: number,
    maxCount: number,
    castShadow: boolean,
    side: THREE.Side = THREE.FrontSide
  ): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(
      geo,
      new THREE.MeshStandardMaterial({color, roughness, metalness: 0.02, side}),
      maxCount
    );
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }

  populate(
    pipeline: GeospatialPipeline,
    centerLat: number,
    centerLon: number,
    metersPerLat: number,
    metersPerLon: number,
    isOccupied: (lat: number, lon: number) => boolean
  ): void {
    // Capacity is immutable GPU allocation, not last frame's visible count.
    const projection=new ChunkGeodeticProjection(centerLat,centerLon,metersPerLat,metersPerLon);
    let palmIdx = 0;
    let treeIdx = 0;
    let coniferIdx = 0;
    let mangroveIdx = 0;
    let rockIdx = 0;
    let coralIdx = 0;

    const cellSize = 14.0;
    const gridRadius = 18;
    const baseCellX = Math.floor((centerLon * metersPerLon) / cellSize);
    const baseCellZ = Math.floor((-centerLat * metersPerLat) / cellSize);

    for (let gz = -gridRadius; gz <= gridRadius; gz++) {
      for (let gx = -gridRadius; gx <= gridRadius; gx++) {
        const worldCellX = baseCellX + gx;
        const worldCellZ = baseCellZ + gz;
        const h1 = hash2D(worldCellX, worldCellZ, 11);
        const h2 = hash2D(worldCellX, worldCellZ, 37);
        const h3 = hash2D(worldCellX, worldCellZ, 73);

        const eastM = (worldCellX + 0.15 + h1 * 0.7) * cellSize - centerLon * metersPerLon;
        const southM = (worldCellZ + 0.15 + h2 * 0.7) * cellSize + centerLat * metersPerLat;
        if (Math.hypot(eastM, southM) > 260) continue;

        const lat = centerLat - southM / metersPerLat;
        const lon = centerLon + eastM / metersPerLon;
        if (isOccupied(lat, lon)) continue;

        const sample = pipeline.sampleTerrain(lat, lon, true);
        if (sample.biome === 'urban_coastal' && h3 > 0.64) continue;

        const scale = 0.8 + h3 * 0.48;
        const curveDrop = (eastM * eastM + southM * southM) / (2.0 * WGS84_MEAN_RADIUS);
        projection.point(eastM,sample.elevationMeters-curveDrop,southM,this.dummy.position);
        this.dummy.rotation.set((h1 - 0.5) * 0.12, h2 * Math.PI * 2, (h3 - 0.5) * 0.12);
        this.dummy.scale.setScalar(scale);
        this.dummy.updateMatrix();

        if (
          sample.biome === 'coral_reef' &&
          sample.elevationMeters < -0.9 &&
          sample.elevationMeters > -28.0 &&
          h1 < sample.vegetationDensity * 0.72 &&
          coralIdx < this.coralMesh.instanceMatrix.count
        ) {
          this.coralMesh.setMatrixAt(coralIdx, this.dummy.matrix);
          this.tempColor.setHSL(0.03 + h2 * 0.14, 0.48 + h3 * 0.22, 0.42 + h1 * 0.16);
          this.coralMesh.setColorAt(coralIdx++, this.tempColor);
          continue;
        }
        if (
          sample.biome === 'mangrove_wetland' &&
          sample.elevationMeters > -0.15 &&
          sample.elevationMeters < 2.2 &&
          h1 < 0.58 &&
          mangroveIdx < this.mangroveRootsMesh.instanceMatrix.count
        ) {
          this.mangroveRootsMesh.setMatrixAt(mangroveIdx, this.dummy.matrix);
          this.mangroveCrownMesh.setMatrixAt(mangroveIdx, this.dummy.matrix);
          this.tempColor.setRGB(0.14 + h2 * 0.06, 0.34 + h3 * 0.11, 0.14 + h1 * 0.05);
          this.mangroveCrownMesh.setColorAt(mangroveIdx++, this.tempColor);
          continue;
        }
        if (!sample.isLand || sample.elevationMeters < 0.45) continue;

        const isPalmZone =
          sample.biome === 'coastal_beach' ||
          (sample.biome === 'urban_coastal' && h2 < 0.62) ||
          sample.biome === 'mangrove_wetland' ||
          (sample.biome === 'tropical_rainforest' && h2 < 0.32);

        if (
          isPalmZone &&
          h1 < Math.max(0.42, sample.vegetationDensity * 0.82) &&
          palmIdx < this.palmTrunkMesh.instanceMatrix.count
        ) {
          this.palmTrunkMesh.setMatrixAt(palmIdx, this.dummy.matrix);
          this.palmCrownMesh.setMatrixAt(palmIdx, this.dummy.matrix);
          this.tempColor.setRGB(0.16 + h2 * 0.08, 0.38 + h3 * 0.14, 0.15 + h1 * 0.06);
          this.palmCrownMesh.setColorAt(palmIdx++, this.tempColor);
          continue;
        }

        const isConiferZone =
          sample.biome === 'boreal_forest' ||
          (sample.biome === 'temperate_forest' && (sample.elevationMeters > 750 || h2 < 0.38));

        if (
          isConiferZone &&
          sample.vegetationDensity > 0.22 &&
          h1 < sample.vegetationDensity * 0.85 &&
          coniferIdx < this.coniferTrunkMesh.instanceMatrix.count
        ) {
          this.coniferTrunkMesh.setMatrixAt(coniferIdx, this.dummy.matrix);
          this.coniferCrownMesh.setMatrixAt(coniferIdx, this.dummy.matrix);
          this.tempColor.setRGB(0.1 + h2 * 0.05, 0.24 + h3 * 0.09, 0.13 + h1 * 0.05);
          this.coniferCrownMesh.setColorAt(coniferIdx++, this.tempColor);
          continue;
        }
        if (
          sample.vegetationDensity > 0.25 &&
          h1 < sample.vegetationDensity * 0.85 &&
          treeIdx < this.broadleafTrunkMesh.instanceMatrix.count
        ) {
          this.broadleafTrunkMesh.setMatrixAt(treeIdx, this.dummy.matrix);
          this.broadleafCrownMesh.setMatrixAt(treeIdx, this.dummy.matrix);
          this.tempColor.setRGB(0.14 + h2 * 0.1, 0.31 + h3 * 0.14, 0.12 + h1 * 0.06);
          this.broadleafCrownMesh.setColorAt(treeIdx++, this.tempColor);
          continue;
        }
        if (h1 > 0.84 && rockIdx < this.rockMesh.instanceMatrix.count) {
          this.rockMesh.setMatrixAt(rockIdx, this.dummy.matrix);
          this.tempColor.setScalar(0.36 + h2 * 0.22);
          this.rockMesh.setColorAt(rockIdx++, this.tempColor);
        }
      }
    }

    const pairs: Array<[THREE.InstancedMesh, number]> = [
      [this.palmTrunkMesh, palmIdx],
      [this.palmCrownMesh, palmIdx],
      [this.broadleafTrunkMesh, treeIdx],
      [this.broadleafCrownMesh, treeIdx],
      [this.coniferTrunkMesh, coniferIdx],
      [this.coniferCrownMesh, coniferIdx],
      [this.mangroveRootsMesh, mangroveIdx],
      [this.mangroveCrownMesh, mangroveIdx],
      [this.rockMesh, rockIdx],
      [this.coralMesh, coralIdx],
    ];
    for (const [mesh, count] of pairs) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    const meshes = [
      this.palmTrunkMesh,
      this.palmCrownMesh,
      this.broadleafTrunkMesh,
      this.broadleafCrownMesh,
      this.coniferTrunkMesh,
      this.coniferCrownMesh,
      this.mangroveRootsMesh,
      this.mangroveCrownMesh,
      this.rockMesh,
      this.coralMesh,
    ];
    for (const m of meshes) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  }
}

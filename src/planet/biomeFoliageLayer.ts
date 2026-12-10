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
 * Depends also on localTerrainFrame.ts; state owns GPU instance buffers.
 * v0.1.36: sample and place foliage via physical terrain chart; fixed-degree
 * seed grid is retained only for procedural identity, not physical distances.
 * Tests: tests/local-terrain-scale.ts chart mapping; visual foliage acceptance pending.
 * Contract: use allocation capacity (instanceMatrix.count), not last visible count.
 * Units: metres and WGS84 coordinates; deterministic placement per grid sample.
 * Tests: browser reconstruction/streaming; no exact species survey.
 * Knowledge: .aistudio/knowledge/project_engineering_reference/artifacts/planetary-continuity.md.
 * R91: stage-aware habitat admission and detached instance transaction; depends
 * on legacyTerrainSupport.ts and foliageInstanceTransaction.ts. Wet depth is
 * local stage minus bed; terrestrial plants require dry classification, not
 * positive altitude. Coastal dry mangrove band and biome/density heuristics
 * remain estimates, not species surveys. Failed sampling leaves resident
 * CPU instance bytes/counts intact; whole patch/GPU rollback not claimed.
 * Tests: tests/foliage-stage-transaction.ts; R91 register, CHANGELOG.md.
 * Status: implementation updated, visual validation pending.
 */

import * as THREE from 'three';

import type {LocalTerrainFrame} from './localTerrainFrame.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {hash2D} from '../geospatial/noise.ts';
import {terrainWaterStage} from '../world/legacyTerrainSupport.ts';
import {FoliageInstanceTransaction} from './foliageInstanceTransaction.ts';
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

  private readonly ownedMeshes:readonly THREE.InstancedMesh[];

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

    this.ownedMeshes=[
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
    ];
    this.add(...this.ownedMeshes);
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
    frame: LocalTerrainFrame,
    isOccupied: (lat: number, lon: number) => boolean
  ): void {
    // Stage all ten owned instance buffers before touching resident data.
    const transaction=new FoliageInstanceTransaction(this.ownedMeshes);
    try{
      // Capacity is immutable GPU allocation, not last frame's visible count.
      const {latDeg:centerLat,lonDeg:centerLon}=frame;
      let palmIdx = 0;
      let treeIdx = 0;
      let coniferIdx = 0;
      let mangroveIdx = 0;
      let rockIdx = 0;
      let coralIdx = 0;

      const cellSize = 14.0;
      const gridRadius = 18;
      // Preserve the previous procedural seed coordinate convention only.
      // These approximate values no longer define geographic sample positions.
      const seedX=centerLon*Math.max(12000,111320*Math.cos(centerLat*Math.PI/180));
      const seedZ=-centerLat*111132;
      const baseCellX = Math.floor(seedX / cellSize);
      const baseCellZ = Math.floor(seedZ / cellSize);

      for (let gz = -gridRadius; gz <= gridRadius; gz++) {
        for (let gx = -gridRadius; gx <= gridRadius; gx++) {
          const worldCellX = baseCellX + gx;
          const worldCellZ = baseCellZ + gz;
          const h1 = hash2D(worldCellX, worldCellZ, 11);
          const h2 = hash2D(worldCellX, worldCellZ, 37);
          const h3 = hash2D(worldCellX, worldCellZ, 73);

          const eastM = (worldCellX + 0.15 + h1 * 0.7) * cellSize - seedX;
          const southM = (worldCellZ + 0.15 + h2 * 0.7) * cellSize - seedZ;
          if (Math.hypot(eastM, southM) > 260) continue;

          const {latDeg:lat,lonDeg:lon}=frame.coordinate(eastM,southM);
          if (isOccupied(lat, lon)) continue;

          const sample = pipeline.sampleTerrain(lat, lon, true);
          const stage=terrainWaterStage(sample);
          const depth=stage===null?null:stage-sample.elevationMeters;
          if (sample.biome === 'urban_coastal' && h3 > 0.64) continue;

          const scale = 0.8 + h3 * 0.48;
          frame.point(lat,lon,sample.elevationMeters,this.dummy.position);
          this.dummy.rotation.set((h1 - 0.5) * 0.12, h2 * Math.PI * 2, (h3 - 0.5) * 0.12);
          this.dummy.scale.setScalar(scale);
          this.dummy.updateMatrix();

          if (
            sample.biome === 'coral_reef' &&
            depth!==null && depth>0.9 && depth<28.0 &&
            !sample.isInlandWaterway &&
            h1 < sample.vegetationDensity * 0.72 &&
            coralIdx < this.coralMesh.instanceMatrix.count
          ) {
            transaction.setMatrixAt(this.coralMesh, coralIdx, this.dummy.matrix);
            this.tempColor.setHSL(0.03 + h2 * 0.14, 0.48 + h3 * 0.22, 0.42 + h1 * 0.16);
            transaction.setColorAt(this.coralMesh, coralIdx++, this.tempColor);
            continue;
          }
          if (
            sample.biome === 'mangrove_wetland' &&
            // Keep the existing dry coastal band; wet roots use depth below local stage.
            (depth===null ? sample.elevationMeters>-0.15 && sample.elevationMeters<2.2 : depth<0.15) &&
            h1 < 0.58 &&
            mangroveIdx < this.mangroveRootsMesh.instanceMatrix.count
          ) {
            transaction.setMatrixAt(this.mangroveRootsMesh, mangroveIdx, this.dummy.matrix);
            transaction.setMatrixAt(this.mangroveCrownMesh, mangroveIdx, this.dummy.matrix);
            this.tempColor.setRGB(0.14 + h2 * 0.06, 0.34 + h3 * 0.11, 0.14 + h1 * 0.05);
            transaction.setColorAt(this.mangroveCrownMesh, mangroveIdx++, this.tempColor);
            continue;
          }
          // Marine habitat is not terrestrial vegetation; dry elevation can be negative.
          if (stage!==null || sample.biome==='coral_reef') continue;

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
            transaction.setMatrixAt(this.palmTrunkMesh, palmIdx, this.dummy.matrix);
            transaction.setMatrixAt(this.palmCrownMesh, palmIdx, this.dummy.matrix);
            this.tempColor.setRGB(0.16 + h2 * 0.08, 0.38 + h3 * 0.14, 0.15 + h1 * 0.06);
            transaction.setColorAt(this.palmCrownMesh, palmIdx++, this.tempColor);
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
            transaction.setMatrixAt(this.coniferTrunkMesh, coniferIdx, this.dummy.matrix);
            transaction.setMatrixAt(this.coniferCrownMesh, coniferIdx, this.dummy.matrix);
            this.tempColor.setRGB(0.1 + h2 * 0.05, 0.24 + h3 * 0.09, 0.13 + h1 * 0.05);
            transaction.setColorAt(this.coniferCrownMesh, coniferIdx++, this.tempColor);
            continue;
          }
          if (
            sample.vegetationDensity > 0.25 &&
            h1 < sample.vegetationDensity * 0.85 &&
            treeIdx < this.broadleafTrunkMesh.instanceMatrix.count
          ) {
            transaction.setMatrixAt(this.broadleafTrunkMesh, treeIdx, this.dummy.matrix);
            transaction.setMatrixAt(this.broadleafCrownMesh, treeIdx, this.dummy.matrix);
            this.tempColor.setRGB(0.14 + h2 * 0.1, 0.31 + h3 * 0.14, 0.12 + h1 * 0.06);
            transaction.setColorAt(this.broadleafCrownMesh, treeIdx++, this.tempColor);
            continue;
          }
          if (h1 > 0.84 && rockIdx < this.rockMesh.instanceMatrix.count) {
            transaction.setMatrixAt(this.rockMesh, rockIdx, this.dummy.matrix);
            this.tempColor.setScalar(0.36 + h2 * 0.22);
            transaction.setColorAt(this.rockMesh, rockIdx++, this.tempColor);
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
      transaction.publish(pairs);
    }finally{transaction.close();}
  }

  dispose(): void {
    for (const m of this.ownedMeshes) {
      // Instance buffers are owned by this layer, not by shared geometry.
      m.dispose();
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  }
}

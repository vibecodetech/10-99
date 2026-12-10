/**
 * File: src/planet/settlementBuilder.ts — provisional settlement visualization.
 * Purpose: render legacy fallback layouts, local signs and distant aerial beacons.
 * Responsibilities: fallback road/plot/landmark meshes, occupancy queries,
 * resident resources, visibility, local chart lifecycle.
 * Non-responsibilities: surveyed reconstruction, permanent L2 persistence,
 * authoritative collision, universal interiors, actual atlas street topology.
 * Layer/state: L3; owns settlementGroup, beacon group, active chart and GPU assets.
 * Depends on: three, src/constants.ts, src/geodesy/floatingOrigin.ts,
 * src/geodesy/wgs84.ts, src/geospatial/americasAtlas.ts,
 * src/geospatial/geospatialPipeline.ts, src/types.ts, signageFactory.ts,
 * localTerrainFrame.ts, settlementGroundFrame.ts, ../world/legacyTerrainSupport.ts.
 * Consumer: localEnvironment.ts; public SettlementBuilder update, visibility,
 * active layout/landmark getters, occupancy and disposal.
 * Units: WGS84 degrees, ECEF and ENU metres; local Three axes east/up/south.
 * Determinism: existing procedural layouts/seed order retained; GPU resource
 * lifecycle depends on focus and detail ownership; no permanent source mutation.
 * Failures/limits: estimated fallback layout is not real-world evidence;
 * some structures retain legacy hardcoded heights and lack physical collision.
 * R94: update clearance is camera height above the local physical bed; preserves
 * original distance limits and fades; marker anchors use signed classified surfaces.
 * tests/ground-relative-detail.ts, tests/settlement-ground-scale.ts.
 * Oversized pre-existing module: ground coordinate concern isolated in sibling;
 * additional responsibility decomposition required in quality-register.md.
 * Tests: tests/settlement-ground-scale.ts; knowledge geodesy-physics.md,
 * unified-construction.md; CHANGELOG.md v0.1.38-alpha.
 * Status: candidate implementation; full CI and browser acceptance outstanding.
 */
import * as THREE from 'three';

import {terrainWaterStage} from '../world/legacyTerrainSupport.ts';
import {DEFAULT_SPAWN_BELIZE} from '../constants.ts';
import {LocalTerrainFrame} from './localTerrainFrame.ts';
import {sampleSettlementGroundY,settlementOccupancyPoint} from './settlementGroundFrame.ts';
import {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {
  geodesicDistanceMeters,
  geodeticToEcef} from '../geodesy/wgs84.ts';
// Renderer ENU orientation uses geodesy/enuQuaternion.ts; numerical WGS84 math stays in wgs84.ts.
import {setEnuQuaternion} from '../geodesy/enuQuaternion.ts';
import {
  BELIZE_CITY_LANDMARKS,
  BELIZE_CITY_STREETS,
  findNearestSettlement,
  getDeterministicStreetGridForSettlement,
  getSettlementsInRadius,
} from '../geospatial/americasAtlas.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {
  ArchitecturalStyle,
  EcefVec3,
  GeodeticCoord,
  LandmarkSpec,
  SettlementRecord,
  StreetSegmentSpec,
} from '../types.ts';
import {
  createAerialLandmarkSprite,
  createCornerStreetSign,
  createLandmarkPlaque,
  SignageResourceBag,
} from './signageFactory.ts';

interface PlotRect {
  eastMin: number;
  eastMax: number;
  northMin: number;
  northMax: number;
}

interface AerialBeaconEntry {
  sprite: THREE.Sprite;
  ecef: EcefVec3;
  baseScale: number;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/**
 * Dynamic Offline Americas Settlement & Real-World Landmark Builder.
 *
 * Replaces static Belize-only geometry with a planetary settlement streaming system:
 * - Builds Belize City's provisional legacy coastal district (named streets, bridge proxy,
 *   Baron Bliss Lighthouse, St. John's Cathedral, Supreme Court, Government House, Bliss Center,
 *   Battlefield Park, Fort George Tourism Village, piers, and physical 3D corner street signs).
 * - Dynamically generates realistic terrain-conforming street networks, regional buildings,
 *   physical 3D corner street signposts, and landmark plaques for EVERY capital, city, town,
 *   and village across the Americas in `AMERICAS_ATLAS` when the player approaches within 7.5 km.
 * - Uses subdivided terrain-conforming road ribbons with legacy tier clearances;
 *   intersection and ground physical/visual parity remain unverified.
 * - Displays subtle aerial 3D landmark beacons when camera clearance is between 150 m and 24 km above terrain.
 */
export class SettlementBuilder extends THREE.Group {
  private readonly settlementGroup = new THREE.Group();
  private readonly aerialBeaconsGroup = new THREE.Group();

  private activeSettlement: SettlementRecord | null = null;
  private activeOriginEcef: EcefVec3 = {x: 0, y: 0, z: 0};
  private readonly activeQuat = new THREE.Quaternion();
  private activeGroundFrame:LocalTerrainFrame|null=null;

  private activeStreets: StreetSegmentSpec[] = [];
  private activeLandmarks: LandmarkSpec[] = [];
  private activePlots: PlotRect[] = [];

  private settlementBag: SignageResourceBag = {
    geometries: [],
    materials: [],
    textures: [],
  };

  private beaconBag: SignageResourceBag = {
    geometries: [],
    materials: [],
    textures: [],
  };
  private aerialBeacons: AerialBeaconEntry[] = [];
  private lastBeaconCenterLat = NaN;
  private lastBeaconCenterLon = NaN;

  // Shared procedural textures (kept across settlement rebuilds for instant streaming)
  private readonly sharedTextures: THREE.Texture[] = [];
  private readonly asphaltMat: THREE.MeshStandardMaterial;
  private readonly sidewalkMat: THREE.MeshStandardMaterial;
  private readonly stripeMat: THREE.MeshStandardMaterial;
  private readonly crosswalkMat: THREE.MeshStandardMaterial;
  private readonly concreteMat: THREE.MeshStandardMaterial;
  private readonly woodMat: THREE.MeshStandardMaterial;
  private readonly steelMat: THREE.MeshStandardMaterial;
  private readonly glassMat: THREE.MeshStandardMaterial;
  private readonly poleMat: THREE.MeshStandardMaterial;
  private readonly stuccoTex: THREE.CanvasTexture;
  private readonly roofTex: THREE.CanvasTexture;

  constructor(private readonly pipeline: GeospatialPipeline) {
    super();
    this.name = 'AmericasSettlementBuilder';

    const asphaltTex = this.createTexture('asphalt', 4, 1);
    const concreteTex = this.createTexture('concrete', 4, 2);
    const timberTex = this.createTexture('timber', 4, 2);
    this.stuccoTex = this.createTexture('stucco', 3, 2);
    this.roofTex = this.createTexture('roof', 6, 4);

    this.asphaltMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: asphaltTex,
      roughness: 0.92,
      metalness: 0.04,
      side: THREE.FrontSide,
    });
    this.sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0xd0cec4,
      map: concreteTex,
      roughness: 0.88,
      metalness: 0.04,
      side: THREE.FrontSide,
    });
    this.stripeMat = new THREE.MeshStandardMaterial({
      color: 0xe0be52,
      roughness: 0.68,
      metalness: 0.04,
      side: THREE.FrontSide,
    });
    this.crosswalkMat = new THREE.MeshStandardMaterial({
      color: 0xe6e8ec,
      roughness: 0.72,
      metalness: 0.03,
      side: THREE.FrontSide,
    });
    this.concreteMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: concreteTex,
      roughness: 0.88,
      metalness: 0.05,
    });
    this.woodMat = new THREE.MeshStandardMaterial({
      color: 0xd4c3b2,
      map: timberTex,
      roughness: 0.86,
      metalness: 0.04,
    });
    this.steelMat = new THREE.MeshStandardMaterial({
      color: 0x4b5663,
      roughness: 0.42,
      metalness: 0.72,
    });
    this.glassMat = new THREE.MeshStandardMaterial({
      color: 0x1d3448,
      roughness: 0.14,
      metalness: 0.62,
    });
    this.poleMat = new THREE.MeshStandardMaterial({
      color: 0x353e48,
      roughness: 0.4,
      metalness: 0.78,
    });

    this.add(this.settlementGroup, this.aerialBeaconsGroup);
  }

  getActiveSettlement(): SettlementRecord | null {
    return this.activeSettlement;
  }

  getActiveStreets(): readonly StreetSegmentSpec[] {
    return this.activeStreets;
  }

  getActiveLandmarks(): readonly LandmarkSpec[] {
    return this.activeLandmarks;
  }

  /**
   * Returns true if a geodetic point falls inside an active road ribbon,
   * plaza, or building plot so LocalEnvironment avoids placing trees inside streets.
   */
  isPointOnRoadOrPlot(latDeg: number, lonDeg: number): boolean {
    if (!this.activeSettlement || !this.activeGroundFrame || !this.settlementGroup.visible) return false;
    // Occupancy uses the same metre chart as the emitted fallback layout.
    const point=settlementOccupancyPoint(this.activeGroundFrame,latDeg,lonDeg);
    if(!point)return false;
    const {eastM,northM}=point;

    for (let i = 0; i < this.activeStreets.length; i++) {
      const s = this.activeStreets[i];
      const dx = s.e2 - s.e1;
      const dy = s.n2 - s.n1;
      const lenSq = dx * dx + dy * dy;
      let t = 0;
      if (lenSq > 1e-4) {
        t = Math.max(0, Math.min(1, ((eastM - s.e1) * dx + (northM - s.n1) * dy) / lenSq));
      }
      const px = s.e1 + t * dx;
      const py = s.n1 + t * dy;
      const halfClear = s.width * 0.5 + 3.8;
      if ((eastM - px) * (eastM - px) + (northM - py) * (northM - py) <= halfClear * halfClear) {
        return true;
      }
    }

    for (let i = 0; i < this.activePlots.length; i++) {
      const p = this.activePlots[i];
      if (
        eastM >= p.eastMin - 2.5 &&
        eastM <= p.eastMax + 2.5 &&
        northM >= p.northMin - 2.5 &&
        northM <= p.northMax + 2.5
      ) {
        return true;
      }
    }
    return false;
  }

  private groundGeometryHidden = false;

  setGroundGeometryHidden(hidden: boolean): void {
    this.groundGeometryHidden = hidden;
    if (hidden) {
      this.settlementGroup.visible = false;
      if (this.activeSettlement) {
        this.clearSettlement();
      }
    }
  }

  update(
    focusGeo: GeodeticCoord,
    origin: FloatingOrigin,
    cameraClearanceM: number,
  ): void {
    if(!Number.isFinite(cameraClearanceM)||cameraClearanceM<0)throw new RangeError("Invalid settlement camera clearance");
    // 1. Stream nearest human settlement within 7.5 km when clearance is below 8.5 km
    const nearest = findNearestSettlement(focusGeo.latDeg, focusGeo.lonDeg, false);
    const shouldShowSettlement =
      !this.groundGeometryHidden &&
      nearest.distanceMeters < 7_500 &&
      cameraClearanceM < 8_500;

    if (shouldShowSettlement) {
      if (this.activeSettlement?.id !== nearest.settlement.id) {
        this.buildSettlement(nearest.settlement);
      }
      this.settlementGroup.visible = true;
      origin.ecefToLocal(this.activeOriginEcef, this.settlementGroup.position);
      this.settlementGroup.quaternion.copy(this.activeQuat);
    } else {
      this.settlementGroup.visible = false;
      if (
        this.activeSettlement &&
        (this.groundGeometryHidden || nearest.distanceMeters > 12_000)
      ) {
        this.clearSettlement();
      }
    }

    // 2. Aerial 3D landmark beacons (visible while flying between 150 m and 24 km above terrain)
    const showBeacons = cameraClearanceM >= 150 && cameraClearanceM <= 24_000;
    this.aerialBeaconsGroup.visible = showBeacons;
    if (showBeacons) {
      const moved = Number.isNaN(this.lastBeaconCenterLat)
        ? Infinity
        : geodesicDistanceMeters(focusGeo, {
            latDeg: this.lastBeaconCenterLat,
            lonDeg: this.lastBeaconCenterLon,
          });
      if (moved > 8_000 || this.aerialBeacons.length === 0) {
        this.rebuildAerialBeacons(focusGeo.latDeg, focusGeo.lonDeg);
      }

      const fadeIn = THREE.MathUtils.smoothstep(cameraClearanceM, 150, 320);
      const fadeOut = 1.0 - THREE.MathUtils.smoothstep(cameraClearanceM, 15_000, 24_000);
      const globalOpacity = fadeIn * fadeOut * 0.96;

      for (let i = 0; i < this.aerialBeacons.length; i++) {
        const entry = this.aerialBeacons[i];
        origin.ecefToLocal(entry.ecef, entry.sprite.position);
        const dist = entry.sprite.position.length();
        // Smoothly fade out a beacon when flying right over/into that settlement
        const nearFade = THREE.MathUtils.smoothstep(dist, 180, 420);
        const farFade = 1.0 - THREE.MathUtils.smoothstep(dist, 42_000, 62_000);
        const finalOpacity = globalOpacity * nearFade * farFade;
        entry.sprite.visible = finalOpacity > 0.03;
        if (!entry.sprite.visible) continue;

        const scaleW = THREE.MathUtils.clamp(dist * 0.095, 22, 2_200) * entry.baseScale;
        entry.sprite.scale.set(scaleW, scaleW * 0.28125, 1);
        (entry.sprite.material as THREE.SpriteMaterial).opacity = finalOpacity;
      }
    }
  }

  private rebuildAerialBeacons(centerLat: number, centerLon: number): void {
    // Validate all classified surface anchors before withdrawing resident markers.
    // The existing 38 m marker offset is measured above dry ground or local water stage.
    const nearby = getSettlementsInRadius(centerLat, centerLon, 65_000, 14).map(({settlement:s})=>{
      const sample=this.pipeline.samplePhysicalTerrain(s.latDeg,s.lonDeg);
      const elev=terrainWaterStage(sample)??sample.elevationMeters;
      return {s,ecef:geodeticToEcef(s.latDeg,s.lonDeg,elev+38)};
    });
    this.clearBeacons();
    this.lastBeaconCenterLat = centerLat;
    this.lastBeaconCenterLon = centerLon;
    for (const {s,ecef} of nearby) {
      const accent =
        s.kind === 'capital'
          ? '#e5a93c'
          : s.kind === 'natural_landmark'
            ? '#64d9eb'
            : s.kind === 'city'
              ? '#f3f5f8'
              : '#9ad4a8';
      const kindLabel = s.kind.replace('_', ' ');
      const sprite = createAerialLandmarkSprite(
        s.name,
        `${kindLabel} · ${s.country}`,
        accent,
        this.beaconBag,
      );
      const baseScale = s.kind === 'capital' || s.kind === 'city' ? 1.12 : 0.94;
      this.aerialBeaconsGroup.add(sprite);
      this.aerialBeacons.push({sprite, ecef, baseScale});
    }
  }

  private clearBeacons(): void {
    this.aerialBeaconsGroup.clear();
    this.aerialBeacons = [];
    for (const g of this.beaconBag.geometries) g.dispose();
    for (const m of this.beaconBag.materials) m.dispose();
    for (const t of this.beaconBag.textures) t.dispose();
    this.beaconBag = {geometries: [], materials: [], textures: []};
  }

  private clearSettlement(): void {
    this.settlementGroup.clear();
    for (const g of this.settlementBag.geometries) g.dispose();
    for (const m of this.settlementBag.materials) m.dispose();
    for (const t of this.settlementBag.textures) t.dispose();
    this.settlementBag = {geometries: [], materials: [], textures: []};
    this.activeSettlement = null;
    this.activeGroundFrame=null;
    this.activeStreets = [];
    this.activeLandmarks = [];
    this.activePlots = [];
  }

  private sampleLocalGroundY(eastM: number, northM: number): number {
    if(!this.activeGroundFrame)throw new Error('Settlement ground chart not initialized');
    // Match the actual ENU geometry and preserve the source elevation datum.
    return sampleSettlementGroundY(this.activeGroundFrame,eastM,northM,
      (lat,lon)=>this.pipeline.sampleElevation(lat,lon));
  }

  private buildSettlement(settlement: SettlementRecord): void {
    this.clearSettlement();
    this.activeSettlement = settlement;
    this.activeOriginEcef = geodeticToEcef(settlement.latDeg, settlement.lonDeg, 0);
    setEnuQuaternion(settlement.latDeg, settlement.lonDeg, this.activeQuat);
    // Use the same physical ellipsoid chart as local terrain, including
    // wrapped antimeridian coordinates and high-latitude metre offsets.
    this.activeGroundFrame=new LocalTerrainFrame(settlement.latDeg,settlement.lonDeg);

    if (settlement.id === 'belize-city') {
      this.buildBelizeCitySurveyedDistrict(settlement);
    } else {
      this.buildRegionalAmericasSettlement(settlement);
    }
  }

  /**
   * Builds a terrain-conforming subdivided road ribbon (sampled every ~8 m along length)
   * with strict vertical tier separation so intersections have ZERO z-fighting.
   */
  private addTerrainConformingRoad(seg: StreetSegmentSpec): void {
    // Bridges are constructed by dedicated structural bridge builders with proper ramps
    if (seg.isBridge) return;

    const dx = seg.e2 - seg.e1;
    const dn = seg.n2 - seg.n1;
    const len = Math.hypot(dx, dn);
    if (len < 2) return;

    const dirE = dx / len;
    const dirN = dn / len;
    // Right perpendicular in (East, North)
    const perpE = dirN;
    const perpN = -dirE;

    const steps = Math.max(4, Math.ceil(len / 8.0));
    const halfW = seg.width * 0.5;
    // Strict vertical elevation hierarchy (eliminates coplanar z-fighting at intersections)
    const tierClearance =
      seg.tier === 'highway'
        ? 0.075
        : seg.tier === 'primary'
          ? 0.095
          : seg.tier === 'waterfront'
            ? 0.115
            : 0.135;

    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const stepDry: boolean[] = [];

    // Dashed centerline ribbon geometry
    const stripePositions: number[] = [];
    const stripeNormals: number[] = [];
    const stripeIndices: number[] = [];
    let stripeVertBase = 0;

    // Raised sidewalk curbs for primary & waterfront streets
    const curbPositions: number[] = [];
    const curbNormals: number[] = [];
    const curbIndices: number[] = [];
    let curbVertBase = 0;

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ce = seg.e1 + dx * t;
      const cn = seg.n1 + dn * t;
      const le = ce - perpE * halfW;
      const ln = cn - perpN * halfW;
      const re = ce + perpE * halfW;
      const rn = cn + perpN * halfW;

      // Sample center & edges so road surface sits cleanly above terrain even on mild camber
      const hC = this.sampleLocalGroundY(ce, cn);
      const hL = this.sampleLocalGroundY(le, ln);
      const hR = this.sampleLocalGroundY(re, rn);
      const isDry = hC >= 0.28 && Math.min(hL, hR) >= 0.05;
      stepDry.push(isDry);
      const yBase = Math.max(hC, Math.max(hL, hR) - 0.14) + tierClearance;

      // Three.js ENU local coords: X = East, Y = Up, Z = -North
      positions.push(le, yBase, -ln);
      positions.push(re, yBase, -rn);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, (t * len) / 8.0);
      uvs.push(1, (t * len) / 8.0);

      // Dashed yellow centerline (every other segment, strictly on dry spans)
      if (isDry && i > 0 && i < steps - 1 && i % 2 === 1) {
        const tA = (i - 0.32) / steps;
        const tB = (i + 0.32) / steps;
        const ae = seg.e1 + dx * tA;
        const an = seg.n1 + dn * tA;
        const be = seg.e1 + dx * tB;
        const bn = seg.n1 + dn * tB;
        if (this.sampleLocalGroundY(ae, an) >= 0.28 && this.sampleLocalGroundY(be, bn) >= 0.28) {
          const yS = yBase + 0.025;
          const sw = seg.tier === 'highway' ? 0.14 : 0.11;
          stripePositions.push(
            ae - perpE * sw, yS, -(an - perpN * sw),
            ae + perpE * sw, yS, -(an + perpN * sw),
            be - perpE * sw, yS, -(bn - perpN * sw),
            be + perpE * sw, yS, -(bn + perpN * sw),
          );
          stripeNormals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
          stripeIndices.push(
            stripeVertBase, stripeVertBase + 1, stripeVertBase + 2,
            stripeVertBase + 1, stripeVertBase + 3, stripeVertBase + 2,
          );
          stripeVertBase += 4;
        }
      }

      // Sidewalk strips on primary & waterfront avenues (skip highways & water)
      if (seg.tier !== 'secondary' && seg.tier !== 'highway' && i < steps && isDry) {
        const tNext = (i + 1) / steps;
        const ce2 = seg.e1 + dx * tNext;
        const cn2 = seg.n1 + dn * tNext;
        const hC2 = this.sampleLocalGroundY(ce2, cn2);
        const yC1 = Math.max(hC, hL, hR) + 0.18;
        const yC2 = Math.max(hC2, yBase) + 0.18;

        for (const side of [-1, 1]) {
          const inner = halfW + 0.05;
          const outer = halfW + 1.55;
          const e0i = ce + perpE * (side * inner);
          const n0i = cn + perpN * (side * inner);
          const e0o = ce + perpE * (side * outer);
          const n0o = cn + perpN * (side * outer);
          const e1i = ce2 + perpE * (side * inner);
          const n1i = cn2 + perpN * (side * inner);
          const e1o = ce2 + perpE * (side * outer);
          const n1o = cn2 + perpN * (side * outer);

          if (hC < 0.35 || hC2 < 0.35) continue;

          if (side > 0) {
            curbPositions.push(
              e0i, yC1, -n0i,
              e0o, yC1, -n0o,
              e1i, yC2, -n1i,
              e1o, yC2, -n1o,
            );
          } else {
            curbPositions.push(
              e0o, yC1, -n0o,
              e0i, yC1, -n0i,
              e1o, yC2, -n1o,
              e1i, yC2, -n1i,
            );
          }
          curbNormals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
          curbIndices.push(
            curbVertBase, curbVertBase + 1, curbVertBase + 2,
            curbVertBase + 1, curbVertBase + 3, curbVertBase + 2,
          );
          curbVertBase += 4;
        }
      }
    }

    // Emit road quads ONLY where both endpoints are on dry land (prevents water/creek penetration!)
    for (let i = 0; i < steps; i++) {
      if (!stepDry[i] || !stepDry[i + 1]) continue;
      const v0 = i * 2;
      const v1 = v0 + 1;
      const v2 = v0 + 2;
      const v3 = v0 + 3;
      indices.push(v0, v1, v2, v1, v3, v2);
    }
    if (indices.length === 0) return;

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setIndex(indices);
    this.settlementBag.geometries.push(roadGeo);

    const roadMesh = new THREE.Mesh(roadGeo, this.asphaltMat);
    roadMesh.receiveShadow = true;
    this.settlementGroup.add(roadMesh);

    if (stripeIndices.length > 0) {
      const sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute('position', new THREE.Float32BufferAttribute(stripePositions, 3));
      sGeo.setAttribute('normal', new THREE.Float32BufferAttribute(stripeNormals, 3));
      sGeo.setIndex(stripeIndices);
      this.settlementBag.geometries.push(sGeo);
      const sMesh = new THREE.Mesh(sGeo, this.stripeMat);
      this.settlementGroup.add(sMesh);
    }

    if (curbIndices.length > 0) {
      const cGeo = new THREE.BufferGeometry();
      cGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
      cGeo.setAttribute('normal', new THREE.Float32BufferAttribute(curbNormals, 3));
      cGeo.setIndex(curbIndices);
      this.settlementBag.geometries.push(cGeo);
      const cMesh = new THREE.Mesh(cGeo, this.sidewalkMat);
      cMesh.receiveShadow = true;
      this.settlementGroup.add(cMesh);
    }
  }

  /**
   * Finds real street intersections and mounts physical 3D corner street signposts
   * (with both cross-street names) and crisp pedestrian crosswalk bars.
   */
  private placeIntersectionSigns(
    streets: readonly StreetSegmentSpec[],
    settlement: SettlementRecord,
  ): void {
    const placedCorners: Array<{e: number; n: number}> = [];

    for (let i = 0; i < streets.length; i++) {
      for (let j = i + 1; j < streets.length; j++) {
        const a = streets[i];
        const b = streets[j];
        if (a.name === b.name) continue;

        // 2D segment intersection check
        const x1 = a.e1, y1 = a.n1, x2 = a.e2, y2 = a.n2;
        const x3 = b.e1, y3 = b.n1, x4 = b.e2, y4 = b.n2;
        const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
        if (Math.abs(denom) < 1e-3) continue;

        const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
        const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;
        if (t < -0.02 || t > 1.02 || u < -0.02 || u > 1.02) continue;

        const ix = x1 + t * (x2 - x1);
        const iy = y1 + t * (y2 - y1);

        // Avoid duplicate posts within 18 m
        if (placedCorners.some((c) => Math.hypot(c.e - ix, c.n - iy) < 18)) continue;

        const cornerE = ix + Math.max(a.width, b.width) * 0.5 + 1.5;
        const cornerN = iy + Math.max(a.width, b.width) * 0.5 + 1.5;
        const groundY = this.sampleLocalGroundY(cornerE, cornerN);
        if (groundY < 0.25) continue;

        placedCorners.push({e: ix, n: iy});

        const sign = createCornerStreetSign(
          a.name,
          b.name,
          settlement.name,
          settlement.style,
          this.poleMat,
          this.settlementBag,
        );
        sign.position.set(cornerE, groundY, -cornerN);
        this.settlementGroup.add(sign);

        // Subtle crosswalk bar across intersection approach (+0.165 m clearance)
        const cwY = this.sampleLocalGroundY(ix, iy) + 0.165;
        if (cwY > 0.35) {
          const cwGeo = new THREE.PlaneGeometry(Math.min(a.width, b.width) * 0.72, 1.15);
          cwGeo.rotateX(-Math.PI * 0.5);
          this.settlementBag.geometries.push(cwGeo);
          const cwMesh = new THREE.Mesh(cwGeo, this.crosswalkMat);
          cwMesh.position.set(ix, cwY, -(iy - Math.max(a.width, b.width) * 0.55));
          this.settlementGroup.add(cwMesh);
        }
      }
    }
  }

  private placeLandmarkPlaques(landmarks: readonly LandmarkSpec[]): void {
    for (const lm of landmarks) {
      // Offset plaque slightly roadside so it never clips inside building cores
      const pe = lm.eastM + (lm.kind === 'bridge' ? 6.6 : 0);
      const pn = lm.northM + (lm.kind === 'bridge' ? -38 : 11.5);
      const groundY = this.sampleLocalGroundY(pe, pn);
      if (groundY < 0.25) continue;
      const plaque = createLandmarkPlaque(lm, this.poleMat, this.settlementBag);
      plaque.position.set(pe, groundY, -pn);
      this.settlementGroup.add(plaque);
    }
  }

  // =========================================================================
  // 1. BELIZE CITY — Surveyed Waterfront District + Real Landmarks
  // =========================================================================
  private buildBelizeCitySurveyedDistrict(settlement: SettlementRecord): void {
    this.activeStreets = [...BELIZE_CITY_STREETS];
    this.activeLandmarks = [...BELIZE_CITY_LANDMARKS];

    for (const seg of this.activeStreets) {
      this.addTerrainConformingRoad(seg);
    }
    this.placeIntersectionSigns(this.activeStreets, settlement);

    // Extra standalone sign right near spawn on Regent St so player immediately sees street identity!
    const spawnSignY = this.sampleLocalGroundY(-13.4, -2.5);
    if (spawnSignY > 0.25) {
      const spawnSign = createCornerStreetSign(
        'Regent St',
        'Southern Foreshore →',
        'Belize City · Southside',
        settlement.style,
        this.poleMat,
        this.settlementBag,
      );
      spawnSign.position.set(-13.4, spawnSignY, 2.5);
      this.settlementGroup.add(spawnSign);
    }

    this.buildBelizeSwingBridge();
    this.buildBelizeSeawallAndPiers();
    this.buildBelizeLighthouse();
    this.buildBelizeRealLandmarks();
    this.buildBelizeNeighborhoodBlocks();
    this.placeLandmarkPlaques(this.activeLandmarks);
  }

  private buildBelizeSwingBridge(): void {
    // Seamless Swing Bridge with sloped concrete approach ramps (n = 70..84 and n = 150..164)
    // and flat steel-truss swing span (n = 84..150, top deck Y = 3.55 m) over Haulover Creek.
    // Zero terrain clipping or deck z-fighting; matches CharacterController.getEffectiveGroundHeight 1:1.
    const group = new THREE.Group();
    const deckGeo = new THREE.BoxGeometry(10.6, 0.55, 66);
    const walkwayGeo = new THREE.BoxGeometry(1.4, 0.16, 66);
    const chordGeo = new THREE.BoxGeometry(0.45, 0.45, 66);
    const railGeo = new THREE.BoxGeometry(0.18, 0.18, 66);
    const postGeo = new THREE.BoxGeometry(0.32, 2.25, 0.32);
    const pierGeo = new THREE.CylinderGeometry(4.2, 4.8, 7.6, 16);
    const abutmentGeo = new THREE.BoxGeometry(11.6, 3.8, 14.5);
    this.settlementBag.geometries.push(
      deckGeo,
      walkwayGeo,
      chordGeo,
      railGeo,
      postGeo,
      pierGeo,
      abutmentGeo,
    );

    // Flat main steel swing span (n = 84..150 -> Three.js Z = -150..-84, center Z = -117)
    const deck = new THREE.Mesh(deckGeo, this.asphaltMat);
    deck.position.set(-20, 3.275, -117);
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);

    // Sidewalks + steel pony-truss chords + posts
    for (const side of [-4.6, 4.6]) {
      const walk = new THREE.Mesh(walkwayGeo, this.sidewalkMat);
      walk.position.set(-20 + side, 3.63, -117);
      walk.receiveShadow = true;
      group.add(walk);
    }
    for (const side of [-5.1, 5.1]) {
      const topChord = new THREE.Mesh(chordGeo, this.steelMat);
      topChord.position.set(-20 + side, 5.45, -117);
      const midRail = new THREE.Mesh(railGeo, this.steelMat);
      midRail.position.set(-20 + side, 4.45, -117);
      group.add(topChord, midRail);
      for (let i = 0; i <= 10; i++) {
        const post = new THREE.Mesh(postGeo, this.steelMat);
        post.position.set(-20 + side, 4.35, -150 + i * 6.6);
        group.add(post);
      }
    }

    // Center swing pivot pier in Haulover Creek
    const centerPier = new THREE.Mesh(pierGeo, this.concreteMat);
    centerPier.position.set(-20, -0.55, -117);
    group.add(centerPier);

    // Sloped South Approach Ramp (n = 70..84 -> Z = -70..-84, rising Y = 2.15 -> 3.55 m)
    const rampLen = Math.hypot(14, 1.4);
    const rampPitch = Math.atan2(1.4, 14);
    const rampDeckGeo = new THREE.BoxGeometry(10.6, 0.55, rampLen);
    const rampSideWallGeo = new THREE.BoxGeometry(0.65, 2.2, 14.2);
    this.settlementBag.geometries.push(rampDeckGeo, rampSideWallGeo);

    const southRamp = new THREE.Mesh(rampDeckGeo, this.asphaltMat);
    southRamp.position.set(-20, 2.575, -77);
    southRamp.rotation.x = rampPitch;
    southRamp.receiveShadow = true;
    group.add(southRamp);

    const southAbut = new THREE.Mesh(abutmentGeo, this.concreteMat);
    southAbut.position.set(-20, 0.65, -77);
    group.add(southAbut);

    // Sloped North Approach Ramp (n = 150..164 -> Z = -150..-164, descending Y = 3.55 -> 2.15 m)
    const northRamp = new THREE.Mesh(rampDeckGeo, this.asphaltMat);
    northRamp.position.set(-20, 2.575, -157);
    northRamp.rotation.x = -rampPitch;
    northRamp.receiveShadow = true;
    group.add(northRamp);

    const northAbut = new THREE.Mesh(abutmentGeo, this.concreteMat);
    northAbut.position.set(-20, 0.65, -157);
    group.add(northAbut);

    for (const side of [-5.25, 5.25]) {
      const swS = new THREE.Mesh(rampSideWallGeo, this.concreteMat);
      swS.position.set(-20 + side, 2.25, -77);
      const swN = new THREE.Mesh(rampSideWallGeo, this.concreteMat);
      swN.position.set(-20 + side, 2.25, -157);
      group.add(swS, swN);
    }

    this.settlementGroup.add(group);
  }

  private buildBelizeSeawallAndPiers(): void {
    const seawallGeo = new THREE.BoxGeometry(2.6, 3.4, 210);
    const deckGeo = new THREE.BoxGeometry(42, 0.32, 4.4);
    const pilingGeo = new THREE.CylinderGeometry(0.18, 0.2, 4.8, 8);
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 3.6, 8);
    const globeGeo = new THREE.SphereGeometry(0.2, 8, 8);
    this.settlementBag.geometries.push(seawallGeo, deckGeo, pilingGeo, poleGeo, globeGeo);

    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xffe6b3,
      emissive: 0xffc66d,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    });
    this.settlementBag.materials.push(lampMat);

    const seawall = new THREE.Mesh(seawallGeo, this.concreteMat);
    seawall.position.set(148, 0.9, 30);
    seawall.receiveShadow = true;
    this.settlementGroup.add(seawall);

    for (const pierZ of [-10, 58]) {
      const pier = new THREE.Group();
      const deck = new THREE.Mesh(deckGeo, this.woodMat);
      deck.position.set(170, 1.56, pierZ);
      deck.castShadow = true;
      deck.receiveShadow = true;
      pier.add(deck);
      for (let p = 0; p < 7; p++) {
        for (const sideZ of [-1.8, 1.8]) {
          const piling = new THREE.Mesh(pilingGeo, this.woodMat);
          piling.position.set(152 + p * 6.0, -0.6, pierZ + sideZ);
          pier.add(piling);
        }
      }
      this.settlementGroup.add(pier);
    }

    for (let z = -60; z <= 110; z += 24) {
      const y = Math.max(2.05, this.sampleLocalGroundY(143, -z));
      const pole = new THREE.Mesh(poleGeo, this.poleMat);
      pole.position.set(143, y + 1.8, z);
      pole.castShadow = true;
      const globe = new THREE.Mesh(globeGeo, lampMat);
      globe.position.set(143, y + 3.7, z);
      this.settlementGroup.add(pole, globe);
    }
  }

  private buildBelizeLighthouse(): void {
    const lhE = 245;
    const lhN = 215;
    const lhGround = Math.max(1.8, this.sampleLocalGroundY(lhE, lhN));
    const lighthouse = new THREE.Group();
    lighthouse.position.set(lhE, lhGround, -lhN);
    this.activePlots.push({eastMin: 237, eastMax: 253, northMin: 207, northMax: 223});

    const whiteMat = new THREE.MeshStandardMaterial({color: 0xf1f0ea, roughness: 0.72});
    const redMat = new THREE.MeshStandardMaterial({
      color: 0xb9382c,
      roughness: 0.42,
      metalness: 0.25,
    });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xfff0c4,
      emissive: 0xffc864,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    this.settlementBag.materials.push(whiteMat, redMat, beaconMat);

    const baseGeo = new THREE.CylinderGeometry(3.4, 4.2, 2.2, 12);
    const towerGeo = new THREE.CylinderGeometry(1.75, 2.75, 14.5, 16);
    const galleryGeo = new THREE.CylinderGeometry(2.35, 2.35, 0.45, 16);
    const lanternGeo = new THREE.CylinderGeometry(1.35, 1.35, 2.1, 12);
    const capGeo = new THREE.ConeGeometry(1.75, 1.8, 12);
    this.settlementBag.geometries.push(baseGeo, towerGeo, galleryGeo, lanternGeo, capGeo);

    const base = new THREE.Mesh(baseGeo, this.concreteMat);
    base.position.y = 1.1;
    const tower = new THREE.Mesh(towerGeo, whiteMat);
    tower.position.y = 9.4;
    tower.castShadow = true;
    const gallery = new THREE.Mesh(galleryGeo, redMat);
    gallery.position.y = 16.8;
    const lantern = new THREE.Mesh(lanternGeo, beaconMat);
    lantern.position.y = 18.0;
    const cap = new THREE.Mesh(capGeo, redMat);
    cap.position.y = 19.9;

    lighthouse.add(base, tower, gallery, lantern, cap);
    this.settlementGroup.add(lighthouse);
  }

  private buildBelizeRealLandmarks(): void {
    const brickMat = new THREE.MeshStandardMaterial({
      color: 0x8e4234,
      map: this.stuccoTex,
      roughness: 0.88,
    });
    const whiteColonialMat = new THREE.MeshStandardMaterial({
      color: 0xf0eee7,
      map: this.stuccoTex,
      roughness: 0.78,
    });
    const roofRedMat = new THREE.MeshStandardMaterial({
      color: 0x8a3428,
      map: this.roofTex,
      roughness: 0.45,
      metalness: 0.35,
    });
    const roofTealMat = new THREE.MeshStandardMaterial({
      color: 0x2f5a66,
      map: this.roofTex,
      roughness: 0.45,
      metalness: 0.38,
    });
    const plazaMat = new THREE.MeshStandardMaterial({
      color: 0xc8c2b2,
      roughness: 0.9,
    });
    this.settlementBag.materials.push(
      brickMat,
      whiteColonialMat,
      roofRedMat,
      roofTealMat,
      plazaMat,
    );

    // 1. St. John's Cathedral (red-brick nave + square bell tower at east -56, north -102)
    {
      const g = new THREE.Group();
      const y = Math.max(1.5, this.sampleLocalGroundY(-56, -102));
      g.position.set(-56, y, 102);
      this.activePlots.push({eastMin: -72, eastMax: -40, northMin: -116, northMax: -88});

      const naveGeo = new THREE.BoxGeometry(26, 9.2, 14.5);
      const naveRoofGeo = new THREE.ConeGeometry(16, 4.4, 4);
      const towerGeo = new THREE.BoxGeometry(6.8, 17.5, 6.8);
      const spireGeo = new THREE.ConeGeometry(4.2, 4.8, 4);
      this.settlementBag.geometries.push(naveGeo, naveRoofGeo, towerGeo, spireGeo);

      const nave = new THREE.Mesh(naveGeo, brickMat);
      nave.position.y = 4.6;
      nave.castShadow = true;
      nave.receiveShadow = true;
      const roof = new THREE.Mesh(naveRoofGeo, roofRedMat);
      roof.position.y = 11.4;
      roof.rotation.y = Math.PI * 0.25;
      roof.scale.set(1.2, 1.0, 0.72);
      const tower = new THREE.Mesh(towerGeo, brickMat);
      tower.position.set(-10.5, 8.75, 0);
      tower.castShadow = true;
      const spire = new THREE.Mesh(spireGeo, roofRedMat);
      spire.position.set(-10.5, 19.9, 0);
      spire.rotation.y = Math.PI * 0.25;

      g.add(nave, roof, tower, spire);
      this.settlementGroup.add(g);
    }

    // 2. Supreme Court of Belize (white neoclassical colonnade courthouse at east 26, north 48)
    {
      const g = new THREE.Group();
      const y = Math.max(1.6, this.sampleLocalGroundY(26, 48));
      g.position.set(26, y, -48);
      this.activePlots.push({eastMin: 11, eastMax: 41, northMin: 36, northMax: 60});

      const mainGeo = new THREE.BoxGeometry(24, 10.5, 14);
      const roofGeo = new THREE.ConeGeometry(14.5, 3.2, 4);
      const colGeo = new THREE.CylinderGeometry(0.32, 0.36, 9.5, 8);
      const clockGeo = new THREE.BoxGeometry(4.6, 4.2, 4.6);
      this.settlementBag.geometries.push(mainGeo, roofGeo, colGeo, clockGeo);

      const main = new THREE.Mesh(mainGeo, whiteColonialMat);
      main.position.y = 5.25;
      main.castShadow = true;
      main.receiveShadow = true;
      const roof = new THREE.Mesh(roofGeo, roofRedMat);
      roof.position.y = 12.1;
      roof.rotation.y = Math.PI * 0.25;
      roof.scale.set(1.2, 1, 0.74);
      const clock = new THREE.Mesh(clockGeo, whiteColonialMat);
      clock.position.y = 14.5;
      g.add(main, roof, clock);

      for (let i = -3; i <= 3; i++) {
        const col = new THREE.Mesh(colGeo, whiteColonialMat);
        col.position.set(i * 3.2, 4.75, 7.6);
        g.add(col);
      }
      this.settlementGroup.add(g);
    }

    // 3. Battlefield Park (paved square + white octagonal bandstand gazebo at east -55, north 48)
    {
      const g = new THREE.Group();
      const y = Math.max(1.6, this.sampleLocalGroundY(-55, 48));
      g.position.set(-55, y, -48);
      this.activePlots.push({eastMin: -72, eastMax: -38, northMin: 34, northMax: 62});

      const padGeo = new THREE.BoxGeometry(28, 0.24, 22);
      const gazBaseGeo = new THREE.CylinderGeometry(4.2, 4.5, 0.75, 8);
      const gazRoofGeo = new THREE.ConeGeometry(4.8, 2.5, 8);
      const postGeo = new THREE.CylinderGeometry(0.11, 0.12, 3.2, 6);
      this.settlementBag.geometries.push(padGeo, gazBaseGeo, gazRoofGeo, postGeo);

      const pad = new THREE.Mesh(padGeo, plazaMat);
      pad.position.y = 0.12;
      pad.receiveShadow = true;
      const gazBase = new THREE.Mesh(gazBaseGeo, this.concreteMat);
      gazBase.position.y = 0.55;
      const gazRoof = new THREE.Mesh(gazRoofGeo, roofTealMat);
      gazRoof.position.y = 5.1;
      gazRoof.castShadow = true;
      g.add(pad, gazBase, gazRoof);

      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        const p = new THREE.Mesh(postGeo, whiteColonialMat);
        p.position.set(Math.cos(ang) * 3.6, 2.4, Math.sin(ang) * 3.6);
        g.add(p);
      }
      this.settlementGroup.add(g);
    }

    // 4. Government House / House of Culture (grand waterfront veranda mansion at east 105, north -76)
    {
      const g = new THREE.Group();
      const y = Math.max(1.5, this.sampleLocalGroundY(105, -76));
      g.position.set(105, y, 76);
      this.activePlots.push({eastMin: 91, eastMax: 119, northMin: -88, northMax: -64});

      const bodyGeo = new THREE.BoxGeometry(22, 8.2, 15);
      const verandaGeo = new THREE.BoxGeometry(26, 0.35, 19);
      const roofGeo = new THREE.ConeGeometry(16, 3.8, 4);
      this.settlementBag.geometries.push(bodyGeo, verandaGeo, roofGeo);

      const body = new THREE.Mesh(bodyGeo, whiteColonialMat);
      body.position.y = 4.5;
      body.castShadow = true;
      const veranda = new THREE.Mesh(verandaGeo, this.woodMat);
      veranda.position.y = 0.55;
      const roof = new THREE.Mesh(roofGeo, roofRedMat);
      roof.position.y = 10.5;
      roof.rotation.y = Math.PI * 0.25;
      g.add(body, veranda, roof);
      this.settlementGroup.add(g);
    }

    // 5. Bliss Center for Performing Arts (coastal glass & stone pavilion at east 106, north 48)
    {
      const g = new THREE.Group();
      const y = Math.max(1.5, this.sampleLocalGroundY(106, 48));
      g.position.set(106, y, -48);
      this.activePlots.push({eastMin: 92, eastMax: 120, northMin: 36, northMax: 60});

      const hallGeo = new THREE.BoxGeometry(22, 9.0, 14);
      const glassGeo = new THREE.BoxGeometry(18, 6.2, 14.3);
      const canopyGeo = new THREE.BoxGeometry(24, 0.7, 16);
      this.settlementBag.geometries.push(hallGeo, glassGeo, canopyGeo);

      const hall = new THREE.Mesh(hallGeo, whiteColonialMat);
      hall.position.y = 4.5;
      hall.castShadow = true;
      const glass = new THREE.Mesh(glassGeo, this.glassMat);
      glass.position.y = 4.8;
      const canopy = new THREE.Mesh(canopyGeo, roofTealMat);
      canopy.position.y = 9.35;
      g.add(hall, glass, canopy);
      this.settlementGroup.add(g);
    }
  }

  private buildBelizeNeighborhoodBlocks(): void {
    // Dense historic Southside, Regent/Albert commercial shophouses, Southern Foreshore townhouses,
    // and Northside / Fort George colonial blocks (strictly dry plots, never encroaching streets/creek)
    const plots: ReadonlyArray<[number, number, number, number, number]> = [
      // Regent St & Southern Foreshore blocks
      [22, 4, 15, 11, 2],
      [22, -28, 16, 11, 2],
      [22, -74, 16, 12, 2],
      [22, -130, 15, 11, 2],
      [105, 4, 17, 12, 2],
      [105, -28, 16, 11, 3],
      [105, -130, 16, 11, 2],
      // Regent St & Albert St commercial core
      [-56, 6, 16, 11, 2],
      [-56, -28, 17, 12, 3],
      [-56, -74, 15, 11, 2],
      [-56, -132, 14, 11, 2],
      // Albert St & Orange St downtown storefronts
      [-126, 48, 16, 12, 2],
      [-126, 6, 17, 12, 3],
      [-126, -28, 16, 11, 2],
      [-126, -78, 17, 13, 3],
      [-126, -132, 16, 12, 2],
      // West of Orange St & Cemetery Rd residential neighborhood
      [-192, 44, 15, 12, 2],
      [-192, 6, 16, 12, 2],
      [-192, -30, 15, 11, 2],
      [-192, -78, 16, 12, 2],
      [-192, -132, 15, 11, 2],
      [-236, -18, 16, 12, 2],
      [-236, -64, 15, 11, 2],
      [-236, -118, 16, 12, 2],
      [-282, -52, 16, 12, 2],
      [-282, -98, 15, 11, 2],
      // Northside: North Front St, Queen St, Cork St, Fort George & New Rd
      [28, 194, 18, 13, 3],
      [28, 238, 17, 12, 2],
      [28, 280, 16, 12, 2],
      [118, 194, 18, 13, 3],
      [152, 246, 17, 12, 2],
      [196, 244, 15, 11, 2],
      [-56, 196, 16, 12, 2],
      [-56, 256, 15, 12, 2],
      [-56, 304, 16, 11, 2],
      [-115, 196, 18, 13, 2],
      [-115, 254, 16, 12, 2],
      [-168, 196, 16, 12, 2],
      [-168, 252, 15, 12, 2],
      [-224, 210, 17, 12, 2],
      [-224, 268, 16, 12, 2],
    ];
    this.buildStyledBuildings(plots, 'caribbean_colonial');
  }

  // =========================================================================
  // 2. UNIVERSAL OFFLINE AMERICAS SETTLEMENT GENERATOR (All Cities, Towns, Villages)
  // =========================================================================
  private buildRegionalAmericasSettlement(settlement: SettlementRecord): void {
    const seed = hashString(settlement.id);
    const streets = getDeterministicStreetGridForSettlement(settlement);
    const landmarks: LandmarkSpec[] = [];

    const isMetro = settlement.kind === 'capital' || settlement.kind === 'city';
    const isTown = settlement.kind === 'town';

    this.activeStreets = streets;
    for (const seg of streets) {
      this.addTerrainConformingRoad(seg);
    }
    this.placeIntersectionSigns(streets, settlement);

    // Central Landmark & Civic Plaza using real settlement.landmarks names
    const lmNames =
      settlement.landmarks.length > 0
        ? settlement.landmarks
        : [`${settlement.name} Central Square`];

    const lmOffsets: ReadonlyArray<[number, number, LandmarkSpec['kind']]> = [
      [38, 38, 'plaza'],
      [-38, 38, 'civic'],
      [38, -38, 'cathedral'],
      [-38, -38, 'monument'],
    ];

    for (let k = 0; k < Math.min(lmNames.length, lmOffsets.length); k++) {
      const [le, ln, kind] = lmOffsets[k];
      landmarks.push({
        name: lmNames[k],
        subtitle: `${settlement.name} · ${settlement.country}`,
        kind,
        eastM: le,
        northM: ln,
        description: settlement.summary,
      });
    }
    this.activeLandmarks = landmarks;

    // Build centerpiece civic / plaza monument at (38, 38)
    const plazaY = this.sampleLocalGroundY(38, 38);
    if (plazaY > 0.35) {
      this.activePlots.push({eastMin: 22, eastMax: 54, northMin: 22, northMax: 54});
      const plazaGeo = new THREE.BoxGeometry(28, 0.32, 28);
      const obeliskGeo = new THREE.CylinderGeometry(0.75, 1.45, isMetro ? 16 : 9.5, 4);
      const plinthGeo = new THREE.BoxGeometry(4.6, 1.8, 4.6);
      this.settlementBag.geometries.push(plazaGeo, obeliskGeo, plinthGeo);

      const plaza = new THREE.Mesh(plazaGeo, this.sidewalkMat);
      plaza.position.set(38, plazaY + 0.16, -38);
      plaza.receiveShadow = true;

      const plinth = new THREE.Mesh(plinthGeo, this.concreteMat);
      plinth.position.set(38, plazaY + 1.1, -38);
      const obelisk = new THREE.Mesh(obeliskGeo, this.concreteMat);
      obelisk.position.set(38, plazaY + 1.8 + (isMetro ? 8.0 : 4.75), -38);
      obelisk.rotation.y = Math.PI * 0.25;
      obelisk.castShadow = true;
      this.settlementGroup.add(plaza, plinth, obelisk);
    }

    // Generate dense deterministic surrounding architectural blocks matched to the grid cells
    const plots: Array<[number, number, number, number, number]> = [];
    const blockCoords = isMetro
      ? [-190, -114, -38, 38, 114, 190]
      : isTown
        ? [-128, -64, 0, 64, 128]
        : [-72, 0, 72];

    let idx = 0;
    const maxPlots = isMetro ? 42 : isTown ? 28 : 14;
    for (const bx of blockCoords) {
      for (const bn of blockCoords) {
        if (Math.abs(bx - 38) < 22 && Math.abs(bn - 38) < 22) continue;
        const h = hashString(`${settlement.id}:${bx}:${bn}`);
        if (!isMetro && h > 0.84) continue;

        const w = isMetro ? 20 + h * 14 : isTown ? 14 + h * 7 : 10 + h * 5;
        const d = isMetro ? 16 + ((seed + h) % 1) * 12 : 11 + h * 5;
        const distCenter = Math.hypot(bx, bn);
        const coreBoost = distCenter < 100 ? 1.35 : 0.85;
        const floors =
          settlement.style === 'north_american_metro' && isMetro
            ? Math.max(3, Math.round((4 + h * 12) * coreBoost))
            : isMetro
              ? Math.max(2, Math.round((2 + h * 6) * coreBoost))
              : isTown
                ? 1 + Math.floor(h * 3.0)
                : 1 + Math.floor(h * 1.6);

        plots.push([bx, bn, w, d, floors]);
        idx++;
        if (idx >= maxPlots) break;
      }
      if (idx >= maxPlots) break;
    }

    this.buildStyledBuildings(plots, settlement.style);
    this.placeLandmarkPlaques(this.activeLandmarks);
  }

  private buildStyledBuildings(
    plots: ReadonlyArray<[number, number, number, number, number]>,
    style: ArchitecturalStyle,
  ): void {
    const palettes: Record<ArchitecturalStyle, {walls: number[]; roofs: number[]; flatRoof: boolean}> = {
      caribbean_colonial: {
        walls: [0xe8dfd1, 0xdce6e2, 0xe7d2a8, 0xd8d3c8, 0xcfd9df, 0xe2c7b8],
        roofs: [0x8c3a2b, 0x3b5868, 0x6b7278, 0x3a5b48, 0x7c4a33],
        flatRoof: false,
      },
      latin_colonial: {
        walls: [0xeadbc4, 0xe5c4a1, 0xd9a882, 0xebe4d6, 0xd4b698],
        roofs: [0x9e4b30, 0x8d4129, 0x7a3a26],
        flatRoof: false,
      },
      north_american_metro: {
        walls: [0x7e8a98, 0x5c6a7a, 0x9fa6ae, 0x4b5868, 0xb8b2a6],
        roofs: [0x3d444d, 0x4d545e],
        flatRoof: true,
      },
      andean_highland: {
        walls: [0xddcbb8, 0xc98a6b, 0xe4dcd1, 0xb76f52],
        roofs: [0x8d4029, 0x6d3b2b, 0x585e66],
        flatRoof: false,
      },
      amazon_riverfront: {
        walls: [0xdccdb3, 0xb59c7c, 0xcfd8cc, 0xd8b996],
        roofs: [0x7d4c31, 0x4d624c, 0x6c665c],
        flatRoof: false,
      },
      coastal_village: {
        walls: [0xefeae0, 0xd4e6e4, 0xe8d9b8, 0xdccab6],
        roofs: [0x3a646e, 0x8c4734, 0x75644a],
        flatRoof: false,
      },
    };

    const pal = palettes[style];
    const wallMats = pal.walls.map((color) => {
      const m = new THREE.MeshStandardMaterial({
        color,
        map: this.stuccoTex,
        roughness: style === 'north_american_metro' ? 0.56 : 0.84,
        metalness: style === 'north_american_metro' ? 0.24 : 0.04,
      });
      this.settlementBag.materials.push(m);
      return m;
    });
    const roofMats = pal.roofs.map((color) => {
      const m = new THREE.MeshStandardMaterial({
        color,
        map: this.roofTex,
        roughness: 0.46,
        metalness: 0.36,
      });
      this.settlementBag.materials.push(m);
      return m;
    });

    const verandaPostGeo = new THREE.CylinderGeometry(0.09, 0.1, 3.1, 6);
    this.settlementBag.geometries.push(verandaPostGeo);

    plots.forEach(([be, bn, w, d, floors], idx) => {
      const groundY = this.sampleLocalGroundY(be, bn);
      if (groundY < 0.55) return;

      this.activePlots.push({
        eastMin: be - w * 0.55,
        eastMax: be + w * 0.55,
        northMin: bn - d * 0.55,
        northMax: bn + d * 0.55,
      });

      const bGroup = new THREE.Group();
      bGroup.position.set(be, groundY, -bn);

      const storyH = style === 'north_american_metro' ? 3.8 : 3.35;
      const totalH = floors * storyH;
      const wallMat = wallMats[idx % wallMats.length];
      const roofMat = roofMats[(idx * 3) % roofMats.length];

      // Deep foundation plinth extending -1.4 m into sloped ground so hillsides never expose floating corners
      const plinthGeo = new THREE.BoxGeometry(w + 0.6, 2.0, d + 0.6);
      const bodyGeo = new THREE.BoxGeometry(w, totalH, d);
      const winGeo = new THREE.BoxGeometry(w * 0.78, 1.45, d + 0.14);
      this.settlementBag.geometries.push(plinthGeo, bodyGeo, winGeo);

      const plinth = new THREE.Mesh(plinthGeo, this.concreteMat);
      plinth.position.y = -0.35;
      plinth.receiveShadow = true;
      bGroup.add(plinth);

      const body = new THREE.Mesh(bodyGeo, wallMat);
      body.position.y = 0.65 + totalH * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      bGroup.add(body);

      if (pal.flatRoof) {
        const parapetGeo = new THREE.BoxGeometry(w + 0.4, 0.9, d + 0.4);
        const mechGeo = new THREE.BoxGeometry(w * 0.36, 2.1, d * 0.36);
        this.settlementBag.geometries.push(parapetGeo, mechGeo);
        const parapet = new THREE.Mesh(parapetGeo, roofMat);
        parapet.position.y = 0.65 + totalH + 0.45;
        const mech = new THREE.Mesh(mechGeo, this.concreteMat);
        mech.position.y = 0.65 + totalH + 1.5;
        bGroup.add(parapet, mech);
      } else {
        const roofGeo = new THREE.ConeGeometry(Math.hypot(w, d) * 0.56, 2.6, 4);
        this.settlementBag.geometries.push(roofGeo);
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.position.y = 0.65 + totalH + 1.25;
        roof.rotation.y = Math.PI * 0.25;
        roof.castShadow = true;
        bGroup.add(roof);

        // Regional wooden veranda porch on Caribbean/Coastal/Amazon buildings
        if (
          style === 'caribbean_colonial' ||
          style === 'coastal_village' ||
          style === 'amazon_riverfront'
        ) {
          const verandaGeo = new THREE.BoxGeometry(w + 0.4, 0.22, 2.2);
          const awningGeo = new THREE.BoxGeometry(w + 0.5, 0.16, 2.4);
          this.settlementBag.geometries.push(verandaGeo, awningGeo);
          const veranda = new THREE.Mesh(verandaGeo, this.woodMat);
          veranda.position.set(0, 0.72, d * 0.5 + 1.0);
          const awning = new THREE.Mesh(awningGeo, roofMat);
          awning.position.set(0, 0.65 + storyH - 0.1, d * 0.5 + 1.05);
          awning.rotation.x = 0.18;
          bGroup.add(veranda, awning);

          const postSpan = w * 0.44;
          for (const px of [-postSpan, 0, postSpan]) {
            const post = new THREE.Mesh(verandaPostGeo, this.woodMat);
            post.position.set(px, 0.72 + 1.55, d * 0.5 + 1.85);
            bGroup.add(post);
          }
        }
      }

      const maxWinBands = Math.min(floors, 8);
      for (let f = 0; f < maxWinBands; f++) {
        const winBand = new THREE.Mesh(winGeo, this.glassMat);
        winBand.position.y = 0.65 + f * storyH + 1.85;
        bGroup.add(winBand);
      }
      this.settlementGroup.add(bGroup);
    });
  }

  private createTexture(
    kind: 'asphalt' | 'concrete' | 'stucco' | 'roof' | 'timber',
    repeatX: number,
    repeatY: number,
  ): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      if (kind === 'asphalt') {
        ctx.fillStyle = '#383c42';
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 1600; i++) {
          const x = (i * 53) % size;
          const y = ((i * 97) + Math.floor(i / 2)) % size;
          const v = 42 + ((i * 29) % 34);
          ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
          ctx.fillRect(x, y, 2, 2);
        }
      } else if (kind === 'concrete') {
        ctx.fillStyle = '#a4a298';
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 900; i++) {
          const x = (i * 41) % size;
          const y = (i * 83) % size;
          const v = 142 + ((i * 19) % 32);
          ctx.fillStyle = `rgba(${v},${v - 2},${v - 8},0.45)`;
          ctx.fillRect(x, y, 3, 3);
        }
        ctx.strokeStyle = 'rgba(72,70,64,0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(0.5, 0.5, size - 1, size * 0.5 - 1);
      } else if (kind === 'stucco') {
        ctx.fillStyle = '#f2f0ec';
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 700; i++) {
          const x = (i * 37) % size;
          const y = (i * 71) % size;
          const v = 224 + ((i * 13) % 24);
          ctx.fillStyle = `rgb(${v},${v - 1},${v - 3})`;
          ctx.fillRect(x, y, 3, 2);
        }
      } else if (kind === 'roof') {
        ctx.fillStyle = '#dadada';
        ctx.fillRect(0, 0, size, size);
        for (let x = 0; x < size; x += 8) {
          ctx.fillStyle = 'rgba(0,0,0,0.16)';
          ctx.fillRect(x, 0, 3, size);
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(x + 3, 0, 2, size);
        }
      } else {
        ctx.fillStyle = '#8b6a4d';
        ctx.fillRect(0, 0, size, size);
        for (let y = 0; y < size; y += 16) {
          ctx.fillStyle = 'rgba(40,26,14,0.35)';
          ctx.fillRect(0, y, size, 2);
          ctx.fillStyle = 'rgba(255,236,210,0.08)';
          ctx.fillRect(0, y + 3, size, 5);
        }
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    this.sharedTextures.push(tex);
    return tex;
  }

  dispose(): void {
    this.clearSettlement();
    this.clearBeacons();
    for (const t of this.sharedTextures) t.dispose();
    this.asphaltMat.dispose();
    this.sidewalkMat.dispose();
    this.stripeMat.dispose();
    this.crosswalkMat.dispose();
    this.concreteMat.dispose();
    this.woodMat.dispose();
    this.steelMat.dispose();
    this.glassMat.dispose();
    this.poleMat.dispose();
  }
}

export {DEFAULT_SPAWN_BELIZE};

/**
 * NARCO System B — Architectural 3D Building Mesh Builder (1:1 Semantic PBR)
 *
 * Purpose:
 *   Converts persistent Layer 2 building footprints into grounded, 1:1
 *   provisional human-scale architecture with physical doors, checked entry
 *   steps, fixed glazing, connected roofs, room dividers and semantic
 *   building identity metadata for the Developer 1:1 Scale Inspector.
 * Responsibilities:
 *   - Project WGS84 building footprints into local ENU meters on curved WGS84.
 *   - Select each building's street-facing primary facade edge using Layer 2
 *     road vertices so physical entrances and steps face real streets.
 *   - Differentiate banks, schools, churches, civic halls, hotels, retail,
 *     warehouses, and residential Caribbean houses via `chunkBuildingDetails`.
 *   - Export `BuildingInspectRecord[]` with exact metric dimensions and
 *     provenance for live in-engine 1:1 scale inspection.
 * Dependencies:
 *   - `three`, `../constants.ts`, `../geospatial/geospatialPipeline.ts`,
 *     `../geospatial/noise.ts`, `../world/worldRegistryTypes.ts`,
 *     `./chunkGeometryUtils.ts`, `./chunkBuildingDetails.ts`.
 * Invariants:
 *   - Zero external runtime calls; deterministic per building ID.
 *   - Entrance projections limited by estimated road and identified sidewalk clearance via buildingRoadClearance.ts.
 *   - Source-guarded Albert provisional ground envelope is shared by mesh and collider.
 *   - Original footprint provenance and unresolved survey uncertainty are exposed.
 * File: src/planet/chunkBuildingBuilder.ts. Layer L3; owns emitted buffers and collider/inspection records.
 * Consumer: src/planet/narcoChunk3dManager.ts. Public: buildChunkBuildingsGeometry, ChunkBuildingGeometries, BuildingInspectRecord.
 * Non-responsibilities: source acquisition, surveyed wall location, permanent data mutation.
 * Units: WGS84 degrees, east/up/south metres, ASL approximation; deterministic batch, no external IO.
 * Additional dependencies: src/world/albertStreetEvidence.ts, src/world/albertFrontageOverlay.ts,
 * src/planet/albertStorefront.ts, chunkBuildingSurfaces.ts, buildingRoadClearance.ts, buildingEnvelope.ts, worldCollisionSystem.ts.
 * Tests: tests/albert-frontage-repair.ts, tests/albert-street-evidence.ts.
 * Knowledge: .aistudio/knowledge/belize_city_reference_reconstruction/artifacts/research.md; CHANGELOG.md (0.1.13-alpha).
 * Dependencies: src/world/princessHotelEvidence.ts, buildingInteriorShell.ts; tests/hotel-crossings.ts.
 * Global ground shell eligibility via buildingEntryPolicy.ts; unsafe approaches remain unresolved solid proxies.
 * Tests: tests/reality-first.ts; CHANGELOG.md (0.1.14-alpha). No surveyed layout or elevator.
 * buildingInteriorGrade.ts reconciles modest sampled dry-terrain penetration only when
 * threshold/headroom remain valid. Larger conflicts are exposed in inspector provenance.
 * Tests: tests/coastal-building-ground.ts; CHANGELOG.md v0.1.16-alpha.
 * buildingDoorGeometry.ts and buildingGroundWindows.ts own physical inferred ground openings;
 * entryDoors and interiorGlass are consumed by narcoChunk3dManager.ts.
 * buildingEntryApproach.ts emits checked dry threshold treads and exact support;
 * buildingRoadClearance/propBuildingClearance protect mapped corridors and other rings.
 * Tests: tests/building-openings.ts; CHANGELOG.md v0.1.17-alpha.
 * New consumers/dependencies: buildingNameSigns.ts, buildingFacadeDetail.ts, src/world/buildingIdentity.ts.
 * Named wall sign records are consumed by narcoChunk3dManager.ts; tests/urban-detail-repair.ts.
 * buildingRoofGeometry.ts emits constrained geometry and matching roof triangles;
 * inspector extents are WGS84 geodesic, not surveyed building dimensions.
 * Tests: tests/building-roof-parity.ts; CHANGELOG.md v0.1.19-alpha.
 * Issue #1: buildingStairPlan.ts and buildingTwoStoreys.ts implement evidence-gated
 * two-storey shell, actual slab hole/stairs and upper apertures. Inspector distinguishes
 * constructed vs represented levels. Tests building-two-storeys.ts, CHANGELOG.md v0.1.22-alpha.
 * princessHotelMassing.ts and raisedBuildingMass.ts reconcile exact archived compound
 * into provisional podium and supported upper volumes; tests compound-building-massing.ts.
 * buildingFoundationSkirt.ts closes dry exterior gaps below physical ground walls,
 * preserves entry clearance and source terrain. Tests building-foundation-skirt.ts.
 * v0.1.24: buildingInteriorGrade.ts receives existing physical approach check;
 * all constructed shell ceilings register upward collision in existing cap index.
 * Tests reality-first.ts and building-two-storeys.ts; CHANGELOG.md.
 * v0.1.25: buildingMultiStoreyPlan.ts supplies complete inferred stacks (2–12 levels),
 * adjacent stair reservations and real glazing; compound hotel/overlays excluded.
 * Roof fallback side closure by buildingRoofGeometry.ts. Tests building-multi-storeys.ts,
 * building-two-storeys.ts, building-roof-parity.ts. Status: provisional, owner acceptance pending.
 * v0.1.26: buildingRoomPartitions.ts plans real dividers/doors; suppress generic
 * decorative-only doors/windows/steps (including legacy shutter proxy); exact
 * roof eaves share wall ring; physical ground slab per buildingInteriorShell.ts.
 * Tests building-room-partitions.ts; source-specific facade detail reconstruction remains open.
 * Door heights inferred; constrained entries retain unresolved envelopes.
 * v0.1.49 leoBradleyFrontageEvidence.ts overrides service-road preference on exact archived library;
 * tests library-concrete-frontage.ts. Actual architecture/entrance survey remains unresolved.
 * v0.1.47 buildingStreetFrontage.ts ranks finite outward-facing street edges;
 * ordinary alternate entrances respect available frontage ranking. Tests street-frontage-median.ts.
 * v0.1.46 buildingGroundDatum.ts shares compound datum; buildingAlternateEntry.ts retries
 * failed ordinary entries; buildingGradeSampling.ts bounds denser floor probes.
 * Tests building-ground-access.ts; reviewed compound interiors remain unresolved.
 * v0.1.43 independent storeys, horizontal footprint area and coastal ASL before curvature.
 * Tests dimensional-inspection.ts. No cadastral or survey claims.
 * v0.1.27: buildingFootprintConflictIndex.ts preprojects and indexes source rings;
 * nameplate tangent uses existing normalized edge vector. Tests building-footprint-index.ts,
 * urban-detail-repair.ts; CHANGELOG.md. CI/owner acceptance pending.
 * v0.1.30: buildingConstructionPolicy.ts centralizes storey/room decisions and
 * records explicit incomplete reasons; minimum occupied wall height reserved for
 * inferred buildings when existing envelope permits. tests/building-construction-policy.ts.
 * v0.1.122 corrective: count-estimator consistency gate preserves measured and
 * ambiguous legacy totals; tests/building-envelope-source-contract.ts. No XY rescaling.
 * v0.1.28: buildingRoofGeometry.ts consumes explicit or provisional ridge profile;
 * gable infill uses wall buffer and same wall/roof datum. tests/building-ridge-roofs.ts.
 *   - Tests: urban-engine-continuity.ts; parcel/architecture accuracy remains unverified.
 * Native mappedBuildingEntrance.ts selects shared source positions; buildingEntryClearance.ts
 * checks access, and typed grade status blocks unsafe occupied shells.
 * Tests building-native-entry-mesh.ts. Uncommitted; actual Belize source not regenerated.
 * Limitations:
 *   - Procedurally approximates facades from OSM footprints, levels, and tags.
  * v0.1.33: structural ElevationSampler supports exact revision memo and dependency tracing;
 * tests/construction-elevation-dependencies.ts. No change to terrain coordinates or units.
 */

import * as THREE from 'three';

import {leoBradleyPublicFrontage} from '../world/leoBradleyFrontageEvidence.ts';
import {buildStreetFrontageRanker} from './buildingStreetFrontage.ts';
import {buildingGroundDatum} from './buildingGroundDatum.ts';
import {normalizeMappedWallRing,selectMappedBuildingEntrance} from './mappedBuildingEntrance.ts';
import {checkedBuildingEntryClearance} from './buildingEntryClearance.ts';
import {resolveAlternateBuildingEntry} from './buildingAlternateEntry.ts';
import {reportedBuildingLevels} from '../world/reportedBuildingLevels.ts';
import {resolvePrincessHotelEvidence} from '../world/princessHotelEvidence.ts';
import {resolvePrincessHotelMassing} from '../world/princessHotelMassing.ts';
import {emitRaisedBuildingMass} from './raisedBuildingMass.ts';
import {createInteriorShell,emitInteriorWallEdge,emitInteriorFloorAndCeiling} from './buildingInteriorShell.ts';
import {buildFootprintConflictIndex} from './buildingFootprintConflictIndex.ts';
import {planBuildingConstruction} from './buildingConstructionPolicy.ts';
import {emitTwoStoreys} from './buildingTwoStoreys.ts';
import {emitRoomPartition} from './buildingRoomPartitions.ts';
import {resolveGroundInterior} from './buildingEntryPolicy.ts';
import {resolveInteriorGrade} from './buildingInteriorGrade.ts';
import {emitDryFoundationSkirt} from './buildingFoundationSkirt.ts';
import {createEntryDoor,type DoorDefinition} from './buildingDoorGeometry.ts';
import {planGroundWindows,emitWindowAssembly} from './buildingGroundWindows.ts';
import {planEntryApproach,emitEntryApproach} from './buildingEntryApproach.ts';
import {buildPropBuildingClearance,pointInLocalRing} from './propBuildingClearance.ts';
import {fitBuildingEnvelope,fitLevelEstimatedBuildingEnvelope,isCanonicalLevelHeightEstimate} from './buildingEnvelope.ts';
import {buildFacadeClearance} from './buildingRoadClearance.ts';
import {albertSourceConflictNote} from '../world/albertStreetEvidence.ts';
import {resolveAlbertFrontage} from '../world/albertFrontageOverlay.ts';
import {resolveBuildingIdentities} from '../world/buildingIdentity.ts';
import {createBuildingNameSign,type BuildingNameSign} from './buildingNameSigns.ts';
import {emitFacadeFloorBand} from './buildingFacadeDetail.ts';
import {applyAlbertStorefrontSpec,findAlbertFrontageEdge,isAlbertRetail} from './albertStorefront.ts';
import {pushWallQuad} from './chunkBuildingSurfaces.ts';
import {emitBuildingRoof} from './buildingRoofGeometry.ts';
import {geodesicDistanceMeters} from '../geodesy/wgs84.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import type {ElevationSampler} from './constructionElevationMemo.ts';
import {hash2D} from '../geospatial/noise.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
import {
  getArchitecturalSpec,
  type BuildingInspectRecord,
} from './chunkBuildingDetails.ts';
import {
  createPosNormUvBuf,
  createPosNormUvColBuf,
  pushColoredBox,
  toBufferGeometry,
  toColoredBufferGeometry,
} from './chunkGeometryUtils.ts';

import type {BuildingCollider,BarrierSegmentCollider,SurfaceStripCollider} from './worldCollisionSystem.ts';

export type {BuildingInspectRecord};

export interface ChunkBuildingGeometries {
  walls: THREE.BufferGeometry | null;
  roofs: THREE.BufferGeometry | null;
  windows: THREE.BufferGeometry | null;
  doorsTrim: THREE.BufferGeometry | null;
  accentPainted: THREE.BufferGeometry | null;
  concreteSteps: THREE.BufferGeometry | null;
  interiorFloors: THREE.BufferGeometry|null;
  interiorGlass:THREE.BufferGeometry|null;
  entryDoors:DoorDefinition[];
  interiorBarriers:BarrierSegmentCollider[];
  interiorStrips:SurfaceStripCollider[];
  inspectRecords: BuildingInspectRecord[];
  nameSigns:BuildingNameSign[];
  colliders: BuildingCollider[];
}

function computeSignedArea(pts: Array<{e: number; s: number}>): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.e * b.s - b.e * a.s;
  }
  return area * 0.5;
}

export function buildChunkBuildingsGeometry(
  chunk: NarcoChunkData,
  anchorLat: number,
  anchorLon: number,
  metersPerLat: number,
  metersPerLon: number,
  pipeline: ElevationSampler
): ChunkBuildingGeometries {
  const walls = createPosNormUvColBuf();
  const roofs = createPosNormUvColBuf();
  const windows = createPosNormUvBuf();
  const doorsTrim = createPosNormUvColBuf();
  const accentPainted = createPosNormUvColBuf();
  const concreteSteps = createPosNormUvBuf();
  const interiorFloors=createPosNormUvColBuf();
  const interiorGlass=createPosNormUvBuf(),entryDoors:DoorDefinition[]=[];
  const interiorBarriers:BarrierSegmentCollider[]=[];
  const interiorStrips:SurfaceStripCollider[]=[];
  const inspectRecords: BuildingInspectRecord[] = [];
  const nameSigns:BuildingNameSign[]=[];
  const identities=resolveBuildingIdentities(chunk.buildings,chunk.pois);
  const colliders: BuildingCollider[] = [];
  // Only the complete, exact archived compound may use inferred vertical
  // ownership. Use the same parent datum as its ordinary building pass.
  const compound=resolvePrincessHotelMassing(chunk.buildings);
  // Compound parts and parent use the same ASL-first datum.
  const compoundDatum=compound?buildingGroundDatum(compound.parent,anchorLat,anchorLon,metersPerLat,metersPerLon,pipeline)?.localY??null:null;
  const activeCompound=compoundDatum===null?null:compound;
  const raisedParts=new Map(activeCompound?.parts.map(p=>[p.id,p])??[]);
  const entryClearance=buildFacadeClearance(chunk.roads,anchorLat,anchorLon,metersPerLat,metersPerLon,true);
  const buildingClearance=buildPropBuildingClearance(chunk.buildings,anchorLat,anchorLon,metersPerLat,metersPerLon);
  // Project raw overlap candidates once per chunk, not once per eligible building.
  const footprintConflict=buildFootprintConflictIndex(chunk.buildings,anchorLat,anchorLon,metersPerLat,metersPerLon);

  const rankStreetFrontage=buildStreetFrontageRanker(chunk.roads,anchorLat,anchorLon,metersPerLat,metersPerLon);
  // Spatial-hash local street midpoints (40 m cells) so primary-facade lookup is O(1)
  const ROAD_CELL = 40.0;
  const roadGrid = new Map<string, Array<{e: number; s: number}>>();
  for (const road of chunk.roads) {
    if (road.highway === 'footway' || road.highway === 'path') continue;
    for (let i = 0; i < road.coords.length; i += 2) {
      const [lat, lon] = road.coords[i];
      const e = (lon - anchorLon) * metersPerLon;
      const s = -(lat - anchorLat) * metersPerLat;
      const key = `${Math.floor(e / ROAD_CELL)}_${Math.floor(s / ROAD_CELL)}`;
      let arr = roadGrid.get(key);
      if (!arr) {
        arr = [];
        roadGrid.set(key, arr);
      }
      arr.push({e, s});
    }
  }

  for (let bIdx = 0; bIdx < chunk.buildings.length; bIdx++) {
    // Resolve only exact legacy source rings; both geometry and collision use
    // the same derived copy. No mutation of the persistent chunk or raw record.
    const source=chunk.buildings[bIdx];
    // Preserve every original source record. Suppress only duplicate
    // ground-level construction for exact reviewed contained upper masses.
    if(activeCompound&&compoundDatum!==null&&raisedParts.has(source.id)){
      const part=emitRaisedBuildingMass(walls,roofs,{building:source,lat:anchorLat,lon:anchorLon,my:metersPerLat,mx:metersPerLon,
        datumY:compoundDatum,baseY:compoundDatum+activeCompound.podiumHeightM,note:activeCompound.note,name:source.id==='b_553113444'?'Princess hotel upper wing (inferred)':'Princess hotel higher mass (inferred)'});
      colliders.push(part.collider);inspectRecords.push(part.inspect);continue;
    }
    const resolved=resolveAlbertFrontage(source);
    const identity=identities.get(source.id),corrected=resolved.status==='corrected';
    // Preserve geometry and source names; use only a uniquely contained facility
    // to enrich an otherwise unnamed building's architectural identity.
    const b=identity?{...resolved.building,name:identity.name,kind:identity.kind}:resolved.building;
    if (b.footprint.length < 3) continue;

    let ring: Array<{e: number; s: number; lat: number; lon: number}> = [];
    let minE = Infinity;
    let maxE = -Infinity;
    let minS = Infinity;
    let maxS = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLon = Infinity;
    let maxLon = -Infinity;
    let sumE = 0;
    let sumS = 0;

    for (const [lat, lon] of b.footprint) {
      const east = (lon - anchorLon) * metersPerLon;
      const south = -(lat - anchorLat) * metersPerLat;
      if (east < minE) minE = east;
      if (east > maxE) maxE = east;
      if (south < minS) minS = south;
      if (south > maxS) maxS = south;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      sumE += east;
      sumS += south;
      ring.push({e: east, s: south, lat, lon});
    }

    if (
      ring.length > 3 &&
      Math.hypot(ring[0].e - ring[ring.length - 1].e, ring[0].s - ring[ring.length - 1].s) < (source.mappedEntrances!==undefined?1e-6:0.2)
    ) {
      ring.pop();
    }
    // Native entrance nodes may subdivide a straight wall. Coalesce only
    // redundant collinear wall vertices while retaining immutable source data.
    if(source.mappedEntrances?.length&&!corrected)ring=normalizeMappedWallRing(ring);
    // Use the same source ASL datum as the compound construction pass.
    const datum=buildingGroundDatum(b,anchorLat,anchorLon,metersPerLat,metersPerLon,pipeline);
    if(ring.length<3||!datum)continue;

    const area = computeSignedArea(ring);
    const absArea = Math.abs(area);
    if (absArea < 6.0) continue;
    if (area > 0) ring = ring.reverse();

    const cx = sumE / b.footprint.length;
    const cz = sumS / b.footprint.length;
    const h1 = hash2D(bIdx * 17 + Math.round(cx), Math.round(cz), 29);
    const h2 = hash2D(bIdx * 31 + Math.round(cz), Math.round(cx), 53);

    const spec = getArchitecturalSpec(corrected&&isAlbertRetail(b.id)?{...b,kind:'retail'}:b, absArea, ring.length, h1, h2);
    if(corrected)applyAlbertStorefrontSpec(b,spec);
    const hotel=resolvePrincessHotelEvidence(source);
    // Six reported floors are distinct from the estimated total height.
    const podium=activeCompound?.parent.id===source.id?activeCompound:null;
    if(hotel){spec.heightM=podium?podium.podiumHeightM:hotel.heightM;spec.levels=podium?2:hotel.levels;spec.plinthHeightM=.12;spec.isFlatParapet=true;spec.wallRgb=[.81,.75,.59];spec.roofRgb=[.66,.65,.61];spec.hasPilasters=false;spec.hasAcUnits=false;}
    // PAHO/WHO 2024 and earlier exterior references: this named polyclinic
    // is a low-rise green-roofed facility, not an eleven-metre generic hospital.
    const clinic=b.id==='b_375998604'&&b.heightEvidence?.source!=='osm_height'&&b.heightEvidence?.source!=='osm_levels_estimate';
    if(clinic){spec.heightM=6.8;spec.levels=2;spec.isFlatParapet=false;spec.wallRgb=[.70,.80,.62];spec.roofRgb=[.19,.39,.27];spec.hasAcUnits=true;spec.hasPilasters=false;spec.awningRgb=[.18,.38,.26];}
    const [baseR, baseG, baseB] = spec.wallRgb;
    const [rr, rg, rb] = spec.roofRgb;

    // Apply existing coastal floor in ASL, then convert to local Y.
    const groundY = datum.localY;
    const foundationY = groundY - 0.6;
    const reportedHeight = b.heightEvidence?.source === 'osm_height' && Number.isFinite(b.height) && b.height > 0 ? b.height : null;
    const desiredRoofRise = spec.isFlatParapet ? 0.58 : Math.min(
      spec.semantic === 'church' ? 4.6 : 3.4,
      Math.max(1.3, Math.sqrt(absArea) * (spec.semantic === 'church' ? 0.30 : 0.22)),
    );
    // OSM height is total above-ground height, not wall height plus a roof.
    // Source and category estimates are total envelopes, never wall height plus extra roof.
    const totalHeight = reportedHeight ?? spec.heightM;
    const knownLevels=Boolean(hotel||clinic||reportedBuildingLevels(b)!==null);
    // A level tag alone does not prove the archived total came from the current
    // estimator. Require agreement between the raw tag, reported integer count
    // and numeric value before expanding the provisional wall/roof budget.
    // Measured, reviewed and ambiguous legacy totals retain the fixed envelope.
    const ordinaryLevelEstimate=reportedHeight===null&&!hotel&&!clinic&&!corrected&&
      b.heightEvidence?.source==='osm_levels_estimate';
    const inferredIntegerLevels=ordinaryLevelEstimate&&
      isCanonicalLevelHeightEstimate(totalHeight,reportedBuildingLevels(b),b.heightEvidence!.value);
    const envelope = inferredIntegerLevels
      ? fitLevelEstimatedBuildingEnvelope(totalHeight,spec.levels,spec.floorHeightM,spec.plinthHeightM,desiredRoofRise)
      : fitBuildingEnvelope(totalHeight, spec.heightM, spec.plinthHeightM, desiredRoofRise,knownLevels?spec.levels*2.65:2.65);
    spec.plinthHeightM = envelope.plinthM;
    spec.heightM = envelope.wallM;
    if (!knownLevels) spec.levels = Math.max(1, Math.min(Math.round(spec.heightM / spec.floorHeightM),Math.floor(spec.heightM/2.65)));
    spec.floorHeightM = spec.heightM / spec.levels;
    const plinthTopY = groundY + spec.plinthHeightM;
    const wallTopY = plinthTopY + spec.heightM;
    const roofPeakY = wallTopY + envelope.roofM;
    // Inferred eaves share the exact wall contour. Unsurveyed, independently
    // offset corners caused seams/unsupported overhangs; measured eaves need
    // a separate connected soffit construction, not arbitrary displacement.

    // Select street-facing primary entrance edge via O(1) spatial hash lookup
    let primaryEdgeIdx = 0;
    let bestEdgeScore = Infinity;
    const bGx = Math.floor(cx / ROAD_CELL);
    const bGz = Math.floor(cz / ROAD_CELL);
    const nearbyRoads: Array<{e: number; s: number}> = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const cell = roadGrid.get(`${bGx + dx}_${bGz + dz}`);
        if (cell) {
          for (let r = 0; r < cell.length; r++) nearbyRoads.push(cell[r]);
        }
      }
    }
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const bPt = ring[(i + 1) % ring.length];
      const edgeLen = Math.hypot(bPt.e - a.e, bPt.s - a.s);
      if (edgeLen < (hotel?3.2:2.6)) continue;
      const midE = (a.e + bPt.e) * 0.5;
      const midS = (a.s + bPt.s) * 0.5;
      let roadDistSq = 1_000_000;
      for (let r = 0; r < nearbyRoads.length; r++) {
        const dSq =
          (nearbyRoads[r].e - midE) * (nearbyRoads[r].e - midE) +
          (nearbyRoads[r].s - midS) * (nearbyRoads[r].s - midS);
        if (dSq < roadDistSq) roadDistSq = dSq;
      }
      const score = Math.sqrt(roadDistSq) - Math.min(edgeLen, 14) * 0.35;
      if (score < bestEdgeScore) {
        bestEdgeScore = score;
        primaryEdgeIdx = i;
      }
    }

    // Ordinary facades use actual finite road segments and outward-facing normals.
    // Preserve reviewed special-location heuristics until their source survey.
    // A reviewed public facade must outrank a nearby service road. Do not
    // invent a rear entrance when this exact frontage cannot be constructed.
    const libraryEdge=leoBradleyPublicFrontage(source,ring);
    const rankedEdges=libraryEdge!==null?[libraryEdge]:!hotel&&!corrected?rankStreetFrontage(ring,Math.max(2.6,spec.doorWidthM+1.2)):[];
    if(rankedEdges.length)primaryEdgeIdx=rankedEdges[0];
    // Exact Albert frontage chooses a wall facing the finite street segments.
    if(corrected)primaryEdgeIdx=findAlbertFrontageEdge(ring,chunk.roads,anchorLat,anchorLon,metersPerLat,metersPerLon)??primaryEdgeIdx;

    // Prefer an exact shared source node to any inferred facade midpoint.
    // A source restriction or ambiguous placement never authorizes an invented door.
    const mapped=selectMappedBuildingEntrance(source.mappedEntrances,ring,
      ([la,lo])=>({e:(lo-anchorLon)*metersPerLon,s:-(la-anchorLat)*metersPerLat}),hotel?2:spec.doorWidthM,hotel?2.35:spec.doorHeightM);
    if(mapped.status==='mapped')primaryEdgeIdx=mapped.edge;
    const sampleElevation=(la:number,lo:number)=>pipeline.sampleElevation(la,lo);
    const doorWidth=mapped.status==='mapped'?mapped.widthM:hotel?2:spec.doorWidthM;
    const doorHeight=mapped.status==='mapped'?mapped.heightM:hotel?2.35:spec.doorHeightM;
    const doorCenterM=mapped.status==='mapped'?mapped.centerM:undefined;
    const proposed=mapped.status==='unresolved'?null:createInteriorShell(ring,primaryEdgeIdx,plinthTopY,plinthTopY+spec.floorHeightM,anchorLat,anchorLon,metersPerLat,metersPerLon,b.name,doorWidth,doorHeight,doorCenterM);
    const doorClear=(door:DoorDefinition)=>checkedBuildingEntryClearance(door,ring,
      entryClearance(door.hinge.e+door.ux*door.width/2,door.hinge.s+door.uz*door.width/2,door.ux,door.uz,door.width/2),
      sampleElevation,(e,z)=>buildingClearance(e,z,.025,b.id));
    // Explicit source positions must pass both finite clearance and terrain access.
    const opening=proposed&&(mapped.status!=='mapped'||doorClear(createEntryDoor(b.id,ring,proposed)))?proposed:null;
    const entry=!opening?{shell:null,note:mapped.status==='absent'?'opening/headroom unresolved; solid proxy retained':mapped.note+'; physical opening/clearance unresolved'}:
      hotel&&mapped.status==='absent'?{shell:opening,note:'hotel pilot; approach unverified'}:
      resolveGroundInterior({ring,edge:primaryEdgeIdx,floorY:plinthTopY,ceilingY:plinthTopY+spec.floorHeightM,lat:anchorLat,lon:anchorLon,my:metersPerLat,mx:metersPerLon,name:b.name,doorWidth,doorHeight,doorCenterM,sampleElevation});
    // Admit an otherwise unreachable opening only with a complete dry physical
    // threshold plan, never through an overlapping building or mapped corridor.
    const approachFor=(door:DoorDefinition)=>{
      const cx=door.hinge.e+door.ux*door.width/2,cz=door.hinge.s+door.uz*door.width/2;
      const own=ring.map(p=>({x:p.e,z:p.s}));
      return planEntryApproach(door,entryClearance(cx,cz,door.ux,door.uz,door.width/2),sampleElevation,
        (e,z)=>!pointInLocalRing(e,z,own)&&buildingClearance(e,z,.025,b.id));
    };
    if(!entry.shell&&opening&&approachFor(createEntryDoor(b.id,ring,opening))){
      entry.shell=opening;entry.note='provisional physical threshold steps; surveyed access/layout unresolved';
    }
    // Retry only failed ordinary inferred entrances; reviewed frontage retains its policy.
    if(!entry.shell&&!hotel&&!corrected&&mapped.status==='absent'){
      const fallback=resolveAlternateBuildingEntry({id:b.id,ring,preferred:primaryEdgeIdx,
        floorY:plinthTopY,ceilingY:plinthTopY+spec.floorHeightM,lat:anchorLat,lon:anchorLon,my:metersPerLat,mx:metersPerLon,
        name:b.name,doorWidth:spec.doorWidthM,doorHeight:spec.doorHeightM,sampleElevation,
        clear:(e,z)=>buildingClearance(e,z,.025,b.id),
        externalClearance:d=>entryClearance(d.hinge.e+d.ux*d.width/2,d.hinge.s+d.uz*d.width/2,d.ux,d.uz,d.width/2),
        approachFor,rankedEdges});
      if(fallback){entry.shell=fallback.shell;entry.note=fallback.note;primaryEdgeIdx=fallback.shell.entryEdge;}
    }
    // Keep explicit source provenance even after checked threshold or step construction.
    if(mapped.status==='mapped')entry.note=mapped.note+' · '+entry.note;
    // Check actual terrain inside eligible shells, not only the entrance/center.
    // Never bury or fill real water or compromise the current access to hide a conflict.
    const grade=entry.shell?resolveInteriorGrade(ring,entry.shell,sampleElevation,
      raised=>approachFor(createEntryDoor(b.id,ring,raised))!==null,
      // Only the inferred hotel pilot has an unbuilt upper mass available for
      // a ceiling adjustment. Never relocate a mapped or corrected entrance.
      hotel&&mapped.status==='absent'&&!corrected?{ceilingLimitY:wallTopY-.15,resolve:(floorY,ceilingY)=>{
        const ranked=rankStreetFrontage(ring,Math.max(2.6,doorWidth+1.2));
        if(!ranked.length)return null;
        return resolveAlternateBuildingEntry({id:b.id,ring,preferred:primaryEdgeIdx,floorY,ceilingY,
          lat:anchorLat,lon:anchorLon,my:metersPerLat,mx:metersPerLon,name:b.name,doorWidth,doorHeight,sampleElevation,
          clear:(e,z)=>buildingClearance(e,z,.025,b.id),
          externalClearance:d=>entryClearance(d.hinge.e+d.ux*d.width/2,d.hinge.s+d.uz*d.width/2,d.ux,d.uz,d.width/2),
          approachFor,rankedEdges:ranked})?.shell??null;
      }}:undefined):null;
    if(grade?.status==='raised')primaryEdgeIdx=grade.shell.entryEdge;
    const candidate=grade?.shell??entry.shell;
    // All ordinary buildings share one occupied-space decision. Named
    // compound evidence supplies an explicit unresolved constraint, never
    // a claim of finished upper spaces. Corrected Albert rings use the same gate.
    const reportedLevels=reportedBuildingLevels(source);
    const plan=planBuildingConstruction({id:b.id,ring,candidate,wallTopY,levels:spec.levels,reportedLevels,
      semantic:spec.semantic,gradeClear:grade?.status==='clear'||grade?.status==='raised',
      compoundUnresolved:Boolean(hotel),footprintConflict:()=>footprintConflict(ring,b.id),clear:p=>buildingClearance(p.e,p.s,.10,b.id)});
    const {interior,stack:storeyStack,outcome}=plan;
    let approachNote='',foundationNote='';
    const partitionedLevels=outcome.partitionedLevels;
    if(interior){
      emitInteriorFloorAndCeiling(interiorFloors,walls,interiorStrips,ring,interior,!storeyStack);
      if(storeyStack)for(const [index,flight] of storeyStack.flights.entries())
        emitTwoStoreys(interiorFloors,walls,interiorStrips,interiorBarriers,ring,flight,index===storeyStack.flights.length-1);
      const foundation=emitDryFoundationSkirt(walls,interiorBarriers,ring,interior,sampleElevation);
      foundationNote=' · dry foundation gap segments '+foundation.emitted+'; unresolved/grounded segments '+foundation.unresolved;
      const door=createEntryDoor(b.id,ring,interior);entryDoors.push(door);
      const approach=approachFor(door);
      if(approach){emitEntryApproach(interiorFloors,interiorStrips,interiorBarriers,door,approach);approachNote=' · physical provisional entry steps '+approach.count;}
      // Emit only the physical partitions approved by the shared plan.
      for(const partition of plan.partitions)entryDoors.push(emitRoomPartition(walls,interiorBarriers,partition));
    }

    // 1. Foundation Plinth + Walls + Primary Door/Steps/Awning + Windows + Shutters + Pilasters
    let perimCursor = 0;

    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const bPt = ring[(i + 1) % ring.length];
      const dx = bPt.e - a.e;
      const dz = bPt.s - a.s;
      const edgeLen = Math.hypot(dx, dz);
      if (edgeLen < 0.25) continue;

      const u0 = perimCursor / 4.2;
      const u1 = (perimCursor + edgeLen) / 4.2;
      perimCursor += edgeLen;

      // Pilot ground shell uses finite walls and a genuine opening. Preserve
      // the original solid upper envelope instead of making all floors permeable.
      if(interior){
        // Real windows are planned only where an actual room shell exists. Do
        // not punch holes into the unfinished solid upper volume or a shutter.
        const wide=['bank','retail','hotel'].includes(spec.semantic);
        const openings=planGroundWindows(edgeLen,interior,i,wide,hotel?64:12);
        emitInteriorWallEdge(walls,interiorBarriers,interior,a,bPt,i,spec.wallRgb,openings);
        for(const opening of openings)emitWindowAssembly(interiorGlass,doorsTrim,interiorBarriers,interior,a,dx/edgeLen,dz/edgeLen,opening);
        if(storeyStack){
          // Every connected upper storey has finite walls and fixed glazing.
          for(const upper of storeyStack.upper){
          const upperOpenings=planGroundWindows(edgeLen,upper,i,wide,12);
          emitInteriorWallEdge(walls,interiorBarriers,upper,a,bPt,i,spec.wallRgb,upperOpenings);
          for(const opening of upperOpenings)emitWindowAssembly(interiorGlass,doorsTrim,interiorBarriers,upper,a,dx/edgeLen,dz/edgeLen,opening);
          }
        }else pushWallQuad(walls,a.e,a.s,bPt.e,bPt.s,interior.ceilingY,wallTopY,u0,u1,0,spec.heightM/4.2,baseR,baseG,baseB,.84,.96);
      }else{
      // Grounded concrete foundation skirt
      pushWallQuad(
        walls, a.e, a.s, bPt.e, bPt.s, foundationY, plinthTopY,
        u0, u1, 0, 0.35, 0.49, 0.47, 0.44, 0.78, 0.92
      );

      // Main exterior stucco/masonry wall with vertical ambient occlusion
      pushWallQuad(
        walls, a.e, a.s, bPt.e, bPt.s, plinthTopY, wallTopY,
        u0, u1, 0, spec.heightM / 4.2, baseR, baseG, baseB, 0.84, 0.96
      );

      }

      // Parapet / cornice band
      if (spec.isFlatParapet) {
        pushWallQuad(
          walls, a.e, a.s, bPt.e, bPt.s, wallTopY, wallTopY + envelope.roofM,
          u0, u1, 0, 0.22, baseR * 0.84, baseG * 0.84, baseB * 0.84, 0.95, 1.0
        );
      }

      const outX = -dz / edgeLen;
      const outZ = dx / edgeLen;

      // Source-backed nameplate uses the actual normalized wall tangent.
      const isPrimaryEdge = i === primaryEdgeIdx && edgeLen >= 2.6;
      // One readable, source-backed wall nameplate per named building. Keep
      // unknown occupants unnamed; never draw the inspector's generic fallback.
      if(isPrimaryEdge&&identity){
        const sign=createBuildingNameSign(b.id,identity.name,(a.e+bPt.e)/2,(a.s+bPt.s)/2,dx/edgeLen,dz/edgeLen,edgeLen,plinthTopY,spec.heightM,spec.doorHeightM);
        if(sign){nameSigns.push(sign);spec.hasSignboard=false;}
      }
      // Represent only constructed storey boundaries. A solid unresolved
      // proxy deliberately has no fake door, stairs, glazing or storey bands.
      if(isPrimaryEdge&&storeyStack&&spec.semantic!=='residential'){
        for(const upper of storeyStack.upper)emitFacadeFloorBand(doorsTrim,(a.e+bPt.e)/2,(a.s+bPt.s)/2,upper.floorY,edgeLen,outX,outZ,spec.wallRgb);
      }

      // Corner / facade pilasters on banks, civic halls, and cathedrals
      if (!corrected && spec.hasPilasters && edgeLen >= 4.0) {
        pushColoredBox(
          doorsTrim,
          a.e + outX * 0.08,
          plinthTopY + spec.heightM * 0.5,
          a.s + outZ * 0.08,
          outX,
          outZ,
          0.32,
          spec.heightM,
          0.22,
          baseR * 1.06,
          baseG * 1.06,
          baseB * 1.06
        );
      }

    }

    // Every roof support triangle comes from the actual emitted roof geometry.
    // Do not fan across a concave footprint or give it a fictional level roof
    // collider at the apex. Unknown profiles remain provisional.
    // Use the known source form before category inference. For untagged
    // residential roofs try a provisional gable; incompatible rings retain
    // explicit fallback provenance. Exact surveyed ridge/pitch remains open.
    const profile=!spec.isFlatParapet&&(source.roofShape==='gabled'||source.roofShape==='hipped')?source.roofShape:
      !spec.isFlatParapet&&!source.roofShape&&spec.semantic==='residential'?'gabled':undefined;
    const roof=emitBuildingRoof(roofs,{ring,eaves:ring,center:{e:cx,s:cz},
      profile,profileEvidence:source.roofShape===profile&&profile?'source-tag':'inferred',wallRgb:spec.wallRgb,endBuffer:walls,
      flat:spec.isFlatParapet,baseY:wallTopY-Math.min(.06,spec.heightM*.1),peakY:roofPeakY,
      lat:anchorLat,lon:anchorLon,my:metersPerLat,mx:metersPerLon,rgb:[rr,rg,rb]});

    const centerCurveDrop = (cx * cx + cz * cz) / (2.0 * WGS84_MEAN_RADIUS);
    const bName = b.name || `${spec.semantic[0].toUpperCase()}${spec.semantic.slice(1)} Structure`;

    colliders.push({
      id: b.id,
      name: bName,
      ring: ring.map((pt) => [pt.lat, pt.lon] as [number, number]),
      minLat,
      maxLat,
      minLon,
      maxLon,
      baseElevM: (storeyStack?storeyStack.upper.at(-1)!.ceilingY:interior?interior.ceilingY:groundY) + centerCurveDrop,
      // Register the actual enclosed ceiling for every constructed shell,
      // including one-storey buildings. No invented upper-floor support.
      interiorCeilingM:storeyStack?storeyStack.upper.at(-1)!.ceilingY+centerCurveDrop:interior?interior.ceilingY+centerCurveDrop:undefined,
      roofElevM: Math.max(...roof.triangles.flatMap(t=>t.map(v=>v[2]))),
      roofTriangles:roof.triangles,
    });

    inspectRecords.push({
      id: b.id,
      name: bName,
      semanticKind: spec.semantic,
      osmKind: source.kind || 'yes',
      provenance: `OSM source footprint · ${clinic ? '6.8 m estimated from low-rise photo reference; not surveyed' : b.heightEvidence
        ? b.heightEvidence.source === 'osm_height'
          ? `OSM height tag: ${b.heightEvidence.value}`
          : b.heightEvidence.source === 'osm_levels_estimate'
            ? `Estimated from ${b.heightEvidence.value} OSM levels${ordinaryLevelEstimate?(inferredIntegerLevels?' · count-estimator-consistent provisional wall/roof budget; not surveyed':' · retained legacy total; estimator/count agreement unresolved'):''}`
            : `Estimated from OSM building type: ${b.heightEvidence.value}`
        : 'height provenance unavailable'} · WGS84 source-derived extents (not surveyed) · ${roof.note} · procedural facade${identity?' · name from '+identity.source+' '+identity.sourceId:''}${albertSourceConflictNote(b.id)}${resolved.note}${libraryEdge!==null?' · public east frontage inferred from May 2024 Street View and archived ring; actual architecture unresolved':''}${podium?' · '+podium.note+' · six levels reported for hotel overall, not podium':hotel?.note??''}${' · '+entry.note}${approachNote}${foundationNote}${' · '+partitionedLevels+' levels with provisional physical room divider; detailed layout unverified'}${storeyStack?' · '+(storeyStack.upper.length+1)+' connected provisional storeys; '+(reportedLevels===null?'inferred count':'OSM reported count')+'; stairs/glazing, layout not surveyed':interior?' · physical ground entry/door and fixed glazing; unconstructed upper volumes have no simulated openings':' · unresolved solid envelope; no simulated doors/windows/steps'}${grade?' · '+grade.note:''} · construction outcome: ${outcome.reason}${spec.floorHeightM<2.65?' · incompatible headroom; needs reconstruction':''}`,
      lat: b.center[0],
      lon: b.center[1],
      // Measure source-coordinate extents on the WGS84 ellipsoid, not the
      // legacy construction-plane scale. These are bounding extents, not survey.
      widthM: geodesicDistanceMeters({latDeg:b.center[0],lonDeg:minLon},{latDeg:b.center[0],lonDeg:maxLon}),
      depthM: geodesicDistanceMeters({latDeg:minLat,lonDeg:b.center[1]},{latDeg:maxLat,lonDeg:b.center[1]}),
      heightM: envelope.plinthM + envelope.wallM + envelope.roofM,
      footprintAreaM2:absArea,
      levels: spec.levels,
      constructedLevels:outcome.constructedLevels,
      construction:outcome,
      floorHeightM: spec.floorHeightM,
      doorHeightM: interior?interior.doorHeight:0,
      baseElevM: groundY + centerCurveDrop,
      roofElevM: roofPeakY + centerCurveDrop,
    });
  }

  return {
    walls: toColoredBufferGeometry(walls),
    roofs: toColoredBufferGeometry(roofs),
    windows: toBufferGeometry(windows),
    doorsTrim: toColoredBufferGeometry(doorsTrim),
    accentPainted: toColoredBufferGeometry(accentPainted),
    concreteSteps: toBufferGeometry(concreteSteps),
    interiorFloors:toColoredBufferGeometry(interiorFloors),interiorGlass:toBufferGeometry(interiorGlass),entryDoors,interiorBarriers,interiorStrips,
    inspectRecords,
    nameSigns,
    colliders,
  };
}

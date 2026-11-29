/**
 * NARCO System B — 1:1 Semantic Architectural Classification & Entrance Detailer
 *
 * Purpose:
 *   Translates Layer 2 OSM building tags & real-world names into regionally
 *   authentic Belizean/Caribbean 1:1 human-scale architectural presets and
 *   emits physical entrance doors, concrete entry steps, covered awnings,
 *   veranda columns, louvered window shutters, AC units, pilasters, fascia
 *   signboards, and cathedral bell steeples.
 * Responsibilities:
 *   - Classify buildings semantically (`bank`, `school`, `retail`, `church`,
 *     `civic`, `hotel`, `industrial`, `residential`) using both `kind` and `name`.
 *   - Enforce strict 1:1 human-scale floor heights (3.15–3.55 m) and physical
 *     entrance doors (2.15–2.25 m tall) scaled against the 1.80 m player.
 *   - Emit grounded steps, entrance canopies, and facade detail geometry.
 * Dependencies:
 *   - `../world/worldRegistryTypes.ts`, `./chunkGeometryUtils.ts`.
 * Invariants:
 *   - Entrance steps and canopy columns respect the caller's estimated clearance; constrained entries omit obstructive projections.
 *   - Consumer chunkBuildingBuilder.ts; tests urban-engine-continuity.ts. Not surveyed accessibility.
 *   - Zero external network calls; 100% deterministic from Layer 2 metadata.
 * Limitations:
 *   - Procedural architectural approximations derived from OSM footprints & tags.
 * File: src/planet/chunkBuildingDetails.ts; L3, owns spec and emitted detail buffers.
 * Public: architectural spec, classifier, facade emitters and inspector types.
 * v0.1.30 inspector construction outcome from buildingConstructionPolicy.ts.
 * v0.1.43 independent reportedBuildingLevels.ts and optional footprint area.
 * Inspector constructedLevels distinguishes actual interior geometry from facade levels;
 * consumer devDiagnosticsTab.ts. Issue #1; tests building-two-storeys.ts.
 * Units: local metres; no source mutation; source-backed facility classes included.
 * Tests: urban-detail-repair.ts, urban-engine-continuity.ts; CHANGELOG.md (0.1.11-alpha).
 */

import {reportedBuildingLevels} from '../world/reportedBuildingLevels.ts';
import type {NarcoBuilding} from '../world/worldRegistryTypes.ts';
import type {ConstructionOutcome} from './buildingConstructionPolicy.ts';
import {
  pushBox,
  pushColoredBox,
  pushColoredQuadUV,
  pushQuadUV,
  type PosNormUvBuf,
  type PosNormUvColBuf,
} from './chunkGeometryUtils.ts';

export type SemanticBuildingClass =
  | 'bank'
  | 'school'
  | 'retail'
  | 'church'
  | 'civic'
  | 'hotel'
  | 'industrial'
  | 'residential';

export interface BuildingInspectRecord {
  id: string;
  name: string;
  semanticKind: SemanticBuildingClass;
  osmKind: string;
  provenance: string;
  lat: number;
  lon: number;
  widthM: number;
  depthM: number;
  heightM: number;
  /** Horizontal footprint area, never cadastral parcel area. */
  footprintAreaM2?:number;
  levels: number;
  /** Actual emitted interior levels, distinct from represented facade bands. */
  constructedLevels?:number;
  /** Shared decision and explicit reason; does not claim furnished interiors. */
  construction?:ConstructionOutcome;
  floorHeightM: number;
  doorHeightM: number;
  baseElevM: number;
  roofElevM: number;
  distanceM?: number;
}

export interface ArchitecturalSpec {
  semantic: SemanticBuildingClass;
  floorHeightM: number;
  levels: number;
  heightM: number;
  plinthHeightM: number;
  doorWidthM: number;
  doorHeightM: number;
  wallRgb: [number, number, number];
  roofRgb: [number, number, number];
  doorRgb: [number, number, number];
  awningRgb: [number, number, number];
  shutterRgb: [number, number, number];
  isFlatParapet: boolean;
  hasSignboard: boolean;
  hasShutters: boolean;
  hasPilasters: boolean;
  hasAcUnits: boolean;
}

const RESIDENTIAL_WALLS: ReadonlyArray<[number, number, number]> = [
  [0.78, 0.72, 0.60], // Warm limestone cream
  [0.80, 0.67, 0.54], // Sun-baked coral peach
  [0.62, 0.73, 0.67], // Caribbean mint-sage
  [0.82, 0.76, 0.56], // Colonial yellow-cream
  [0.58, 0.69, 0.78], // Belizean coastal sky-blue
  [0.76, 0.60, 0.52], // Terracotta coral
  [0.73, 0.70, 0.64], // Weathered colonial clapboard
  [0.67, 0.75, 0.62], // Tropical palm green
];

const ROOF_PALETTE: ReadonlyArray<[number, number, number]> = [
  [0.58, 0.24, 0.19], // Colonial oxide-red zinc
  [0.21, 0.38, 0.30], // Tropical forest-green zinc
  [0.48, 0.51, 0.55], // Weathered galvanized zinc
  [0.30, 0.40, 0.50], // Coastal slate-blue zinc
  [0.52, 0.44, 0.36], // Sun-aged bronze zinc
];

const AWNING_PALETTE: ReadonlyArray<[number, number, number]> = [
  [0.14, 0.36, 0.58], // Belize blue
  [0.68, 0.18, 0.18], // Crimson retail
  [0.16, 0.46, 0.30], // Forest awning
  [0.78, 0.52, 0.14], // Amber ochre
  [0.24, 0.28, 0.36], // Charcoal slate
];

export function classifySemanticBuilding(b: NarcoBuilding): SemanticBuildingClass {
  const name = (b.name || '').toLowerCase();
  const kind = (b.kind || '').toLowerCase();

  if (kind.includes('bank') || /\bbank\b|credit union|financial/.test(name)) return 'bank';
  if (
    kind.includes('church') ||
    kind.includes('cathedral') ||
    kind.includes('chapel') ||
    /church|cathedral|chapel|parish|methodist|anglican|baptist|catholic|adventist|temple/.test(name)
  ) {
    return 'church';
  }
  if (
    kind.includes('school') ||
    kind.includes('university') ||
    kind.includes('college') ||
    /school|college|university|academy|elementary|primary|institute|campus|kindergarten/.test(name)
  ) {
    return 'school';
  }
  if (
    kind.includes('hotel') ||
    kind.includes('motel') ||
    /hotel|resort|inn|ramada|radisson|lodge|hostel|suites|marina towers/.test(name)
  ) {
    return 'hotel';
  }
  if (
    kind.includes('public') ||
    kind.includes('civic') ||
    kind.includes('government') ||
    kind.includes('hospital') || /^(clinic|doctors|dentist|police|fire_station|townhall|library|post_office|community_centre)$/.test(kind) ||
    /court|city hall|ministry|police|fire station|fire department|post office|museum|library|embassy|customs|hospital|clinic|civic/.test(name)
  ) {
    return 'civic';
  }
  if (
    kind.includes('warehouse') ||
    kind.includes('industrial') ||
    kind.includes('hangar') ||
    /warehouse|depot|factory|plant|storage|terminal/.test(name)
  ) {
    return 'industrial';
  }
  if (
    kind.includes('commercial') ||
    kind.includes('retail') ||
    kind.includes('supermarket') ||
    kind.includes('shop') ||
    kind.includes('office') || /^(restaurant|cafe|pharmacy|fuel|marketplace)$/.test(kind) ||
    /brodies|supermarket|store|shop|market|digi|pharmacy|restaurant|cafe|bakery|plaza|mall|hardware|auto|bar|grill/.test(name)
  ) {
    return 'retail';
  }
  if (b.height >= 10.0) return 'retail';
  return 'residential';
}

export function getArchitecturalSpec(
  b: NarcoBuilding,
  areaSqM: number,
  ringLen: number,
  h1: number,
  h2: number
): ArchitecturalSpec {
  const semantic = classifySemanticBuilding(b);
  const shade = 0.93 + h2 * 0.13;

  const floorHeightM =
    semantic === 'church'
      ? 4.4
      : semantic === 'industrial'
        ? 4.2
        : semantic === 'residential'
          ? 3.15
          : 3.55;

  const rawHeight = b.height && b.height > 2.5 ? b.height : semantic === 'residential' ? 3.8 : 6.8;
  const minHeight =
    semantic === 'church'
      ? 8.5
      : semantic === 'bank' || semantic === 'civic'
        ? 7.0
        : semantic === 'hotel'
          ? 8.2
          : semantic === 'residential'
            ? 3.35
            : 3.85;
  // Source dimensions and source floor-count estimates must not be capped by an archetype.
  const sourceHeight = (b.heightEvidence?.source === 'osm_height' || b.heightEvidence?.source === 'osm_levels_estimate') && Number.isFinite(b.height) && b.height > 0;
  const heightM = sourceHeight ? b.height : Math.max(minHeight, rawHeight);
  const reportedLevels = reportedBuildingLevels(b) ?? NaN;
  const levels = Math.max(1, Math.round(Number.isFinite(reportedLevels) && reportedLevels > 0 ? reportedLevels : heightM / floorHeightM));
  const plinthHeightM =
    semantic === 'residential'
      ? 0.58 + h1 * 0.24
      : semantic === 'church' || semantic === 'civic'
        ? 0.52
        : 0.36;

  let wallRgb: [number, number, number];
  let roofRgb: [number, number, number];
  let doorRgb: [number, number, number];
  let awningRgb: [number, number, number];

  switch (semantic) {
    case 'bank':
      wallRgb = [0.82 * shade, 0.80 * shade, 0.74 * shade]; // Limestone institutional stone
      roofRgb = [0.36, 0.39, 0.44];
      doorRgb = [0.16, 0.22, 0.30];
      awningRgb = [0.11, 0.24, 0.44]; // Navy financial fascia
      break;
    case 'school':
      wallRgb = [0.80 * shade, 0.78 * shade, 0.68 * shade]; // Institutional cream/sand
      roofRgb = [0.18, 0.42, 0.28]; // Iconic green Belize school zinc roof
      doorRgb = [0.22, 0.34, 0.26];
      awningRgb = [0.16, 0.44, 0.28];
      break;
    case 'church':
      wallRgb = [0.84 * shade, 0.81 * shade, 0.75 * shade]; // Historic cathedral plaster/brick
      roofRgb = [0.54, 0.22, 0.18];
      doorRgb = [0.32, 0.19, 0.12]; // Heavy mahogany church doors
      awningRgb = [0.46, 0.20, 0.16];
      break;
    case 'civic':
      wallRgb = [0.83 * shade, 0.82 * shade, 0.78 * shade]; // Whitewashed colonial civic facade
      roofRgb = [0.56, 0.22, 0.18]; // Red Belize colonial roof
      doorRgb = [0.26, 0.18, 0.13];
      awningRgb = [0.14, 0.30, 0.50];
      break;
    case 'hotel':
      wallRgb = [0.82 * shade, 0.77 * shade, 0.69 * shade];
      roofRgb = [0.40, 0.44, 0.49];
      doorRgb = [0.18, 0.24, 0.32];
      awningRgb = [0.14, 0.40, 0.54];
      break;
    case 'retail':
      wallRgb = [0.74 * shade, 0.71 * shade, 0.65 * shade];
      roofRgb = [0.42, 0.44, 0.47];
      doorRgb = [0.20, 0.24, 0.28];
      awningRgb = AWNING_PALETTE[Math.floor(h1 * AWNING_PALETTE.length) % AWNING_PALETTE.length];
      break;
    case 'industrial':
      wallRgb = [0.64 * shade, 0.66 * shade, 0.64 * shade];
      roofRgb = [0.48, 0.50, 0.54];
      doorRgb = [0.34, 0.38, 0.42];
      awningRgb = [0.38, 0.42, 0.46];
      break;
    default: {
      const p = RESIDENTIAL_WALLS[Math.floor(h1 * RESIDENTIAL_WALLS.length) % RESIDENTIAL_WALLS.length];
      wallRgb = [p[0] * shade, p[1] * shade, p[2] * shade];
      roofRgb = ROOF_PALETTE[Math.floor(h2 * ROOF_PALETTE.length) % ROOF_PALETTE.length];
      doorRgb = [0.34, 0.22, 0.14]; // Tropical mahogany/cedar timber door
      awningRgb = AWNING_PALETTE[Math.floor(h2 * AWNING_PALETTE.length) % AWNING_PALETTE.length];
      break;
    }
  }

  const isCommercialDoor =
    semantic === 'bank' ||
    semantic === 'retail' ||
    semantic === 'hotel' ||
    semantic === 'civic' ||
    semantic === 'school';

  // Supported source roof-shape tags take precedence over semantic defaults.
  // The tag specifies form, not a surveyed ridge, pitch or parapet detail.
  const isFlatParapet = b.roofShape==='flat'?true:
    b.roofShape==='gabled'||b.roofShape==='hipped'?false:
    semantic !== 'church' &&
    (semantic === 'bank' ||
      semantic === 'hotel' ||
      (semantic === 'retail' && levels >= 2) ||
      levels >= 3 ||
      areaSqM > 620 ||
      ringLen > 10);

  return {
    semantic,
    floorHeightM,
    levels,
    heightM,
    plinthHeightM,
    doorWidthM: isCommercialDoor ? 2.05 : 1.06,
    doorHeightM: isCommercialDoor ? 2.25 : 2.15,
    wallRgb,
    roofRgb,
    doorRgb,
    awningRgb,
    shutterRgb:
      semantic === 'residential'
        ? [0.92, 0.91, 0.87] // Crisp white Belizean hurricane louver shutters
        : [0.22, 0.30, 0.38],
    isFlatParapet,
    hasSignboard: semantic === 'bank' || semantic === 'retail' || semantic === 'school' || semantic === 'civic' || semantic === 'hotel',
    hasShutters: semantic === 'residential' || semantic === 'civic' || semantic === 'school',
    hasPilasters: semantic === 'bank' || semantic === 'civic' || semantic === 'church',
    hasAcUnits: semantic === 'retail' || semantic === 'bank' || semantic === 'hotel' || semantic === 'school',
  };
}

/**
 * Emits a true 1:1 human-scale street-facing entrance (framed door, concrete
 * steps down to ground, covered canopy/awning, portico columns, and fascia
 * signboard) so every structure reads naturally beside the 1.80 m player.
 */
export function emitPrimaryEntrance(
  doorBuf: PosNormUvColBuf, accentBuf: PosNormUvColBuf, stepBuf: PosNormUvBuf, winBuf: PosNormUvBuf,
  ax: number, az: number, dirX: number, dirZ: number, outX: number, outZ: number,
  edgeLen: number, groundY: number, plinthTopY: number, spec: ArchitecturalSpec,
  clearanceM=2
): void {
  const cx = ax + dirX * (edgeLen * 0.5);
  const cz = az + dirZ * (edgeLen * 0.5);
  const dw = Math.min(spec.doorWidthM, edgeLen * 0.52);
  const dh = spec.doorHeightM;
  const [dr, dg, db] = spec.doorRgb;
  const [ar, ag, ab] = spec.awningRgb;

  // 1. Exterior door casing frame & lintel seated flush on plinthTopY
  pushColoredBox(doorBuf, cx + outX * 0.08, plinthTopY + dh * 0.5, cz + outZ * 0.08, outX, outZ, dw + 0.24, dh + 0.16, 0.16, 0.92, 0.91, 0.88);

  // 2. Physical door leaf (double glass storefront for commercial/bank/civic; mahogany timber for residential)
  if (dw >= 1.6) {
    const lx = cx - dirX * (dw * 0.47) + outX * 0.17;
    const lz = cz - dirZ * (dw * 0.47) + outZ * 0.17;
    const rx = cx + dirX * (dw * 0.47) + outX * 0.17;
    const rz = cz + dirZ * (dw * 0.47) + outZ * 0.17;
    pushQuadUV(winBuf, lx, plinthTopY + 0.06, lz, rx, plinthTopY + 0.06, rz, rx, plinthTopY + dh - 0.06, rz, lx, plinthTopY + dh - 0.06, lz, 0, 0, 1, 1);
    pushColoredBox(doorBuf, cx + outX * 0.18, plinthTopY + dh * 0.5, cz + outZ * 0.18, outX, outZ, 0.09, dh, 0.06, dr, dg, db);
    pushColoredBox(doorBuf, cx + outX * 0.20, plinthTopY + 1.02, cz + outZ * 0.20, outX, outZ, dw * 0.85, 0.07, 0.05, 0.82, 0.84, 0.86);
  } else {
    pushColoredBox(doorBuf, cx + outX * 0.12, plinthTopY + dh * 0.5, cz + outZ * 0.12, outX, outZ, dw, dh, 0.12, dr, dg, db);
    pushColoredBox(accentBuf, cx + dirX * (dw * 0.34) + outX * 0.20, plinthTopY + 1.0, cz + dirZ * (dw * 0.34) + outZ * 0.20, outX, outZ, 0.08, 0.14, 0.06, 0.86, 0.72, 0.28);
  }

  // 3. Concrete entry landing + 2-3 stepped risers down to groundY
  const rise = Math.max(0.24, plinthTopY - groundY);
  const stepW = Math.min(edgeLen * 0.72, dw + 1.15);
  const steps = rise > 0.45 ? 3 : 2;
  // No invented steps in a carriageway; constrained door remains provisional.
  for (let s = 0; s < steps && clearanceM>=.58+(steps-1)*.36+.22; s++) {
    const stepH = rise * (1 - s / steps);
    const depthOut = 0.58 + s * 0.36;
    pushBox(stepBuf, cx + outX * depthOut, groundY + stepH * 0.5 - 0.04, cz + outZ * depthOut, outX, outZ, stepW, stepH + 0.08, 0.44);
  }

  // 4. Covered entrance canopy / storefront awning + portico columns
  const canopyW = Math.min(edgeLen * 0.84, dw + 1.65);
  const canopyDepth=Math.min(clearanceM/1.02,spec.semantic==='bank'||spec.semantic==='civic'?1.65:1.25);
  const canopyY = plinthTopY + dh + 0.24;
  if(canopyDepth>=.35)pushColoredBox(accentBuf, cx + outX * (canopyDepth * 0.52), canopyY, cz + outZ * (canopyDepth * 0.52), outX, outZ, canopyW, 0.22, canopyDepth, ar, ag, ab);

  if (canopyDepth>=.8&&clearanceM>=canopyDepth*.88+.09&&(spec.semantic === 'residential' || spec.semantic === 'bank' || spec.semantic === 'school' || spec.semantic === 'civic' || spec.semantic === 'church')) {
    const colH = canopyY - groundY;
    for (const side of [-0.44, 0.44]) {
      pushColoredBox(
        doorBuf,
        cx + dirX * (canopyW * side) + outX * (canopyDepth * 0.88),
        groundY + colH * 0.5,
        cz + dirZ * (canopyW * side) + outZ * (canopyDepth * 0.88),
        outX, outZ, 0.18, colH, 0.18, 0.92, 0.91, 0.88
      );
    }
  }

  // 5. Commercial / institutional fascia signboard above entrance canopy
  if (spec.hasSignboard && edgeLen >= 5.0) {
    const signW = Math.min(edgeLen * 0.72, Math.max(3.2, dw + 2.2));
    pushColoredBox(accentBuf, cx + outX * 0.22, canopyY + 0.52, cz + outZ * 0.22, outX, outZ, signW, 0.62, 0.18, ar * 0.92, ag * 0.92, ab * 0.92);
  }
}

/**
 * Emits hurricane shutters beside windows, wall-mounted AC condensers,
 * institutional pilasters, and church bell towers/crosses.
 */
export function emitWindowShuttersAndAc(
  doorBuf: PosNormUvColBuf, accentBuf: PosNormUvColBuf,
  wxCenter: number, wzCenter: number, yMid: number, curW: number, curH: number,
  dirX: number, dirZ: number, outX: number, outZ: number,
  spec: ArchitecturalSpec, includeAc: boolean
): void {
  if (spec.hasShutters && curW <= 1.65) {
    const [sr, sg, sb] = spec.shutterRgb;
    const shutW = 0.34;
    const halfH = curH * 0.51;
    const offOut = 0.095;
    for (const side of [-1, 1]) {
      const cOff = side * (curW * 0.5 + shutW * 0.52);
      const x0 = wxCenter + dirX * (cOff - shutW * 0.5) + outX * offOut;
      const z0 = wzCenter + dirZ * (cOff - shutW * 0.5) + outZ * offOut;
      const x1 = wxCenter + dirX * (cOff + shutW * 0.5) + outX * offOut;
      const z1 = wzCenter + dirZ * (cOff + shutW * 0.5) + outZ * offOut;
      pushColoredQuadUV(
        doorBuf,
        x0, yMid - halfH, z0,
        x1, yMid - halfH, z1,
        x1, yMid + halfH, z1,
        x0, yMid + halfH, z0,
        // RGB precedes UV bounds in pushColoredQuadUV; reversed arguments
        // previously forced all shutters to saturated blue.
        sr, sg, sb,
        0, 0, 1, 1
      );
    }
  }
  if (includeAc && spec.hasAcUnits) {
    pushColoredBox(accentBuf, wxCenter + outX * 0.28, yMid - curH * 0.5 - 0.36, wzCenter + outZ * 0.28, outX, outZ, 0.72, 0.48, 0.34, 0.84, 0.85, 0.84);
  }
}

export function emitChurchSteeple(
  doorBuf: PosNormUvColBuf, accentBuf: PosNormUvColBuf,
  cx: number, roofPeakY: number, cz: number, wallRgb: [number, number, number]
): void {
  const towerH = 4.6;
  pushColoredBox(doorBuf, cx, roofPeakY + towerH * 0.4, cz, 1, 0, 2.4, towerH, 2.4, wallRgb[0], wallRgb[1], wallRgb[2]);
  pushColoredBox(accentBuf, cx, roofPeakY + towerH + 0.55, cz, 1, 0, 1.5, 1.3, 1.5, 0.54, 0.22, 0.18);
  pushColoredBox(accentBuf, cx, roofPeakY + towerH + 2.0, cz, 1, 0, 0.16, 1.9, 0.16, 0.90, 0.78, 0.34);
  pushColoredBox(accentBuf, cx, roofPeakY + towerH + 2.35, cz, 1, 0, 1.05, 0.16, 0.16, 0.90, 0.78, 0.34);
}

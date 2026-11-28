/**
 * File: src/planet/swingBridgeAssembly.ts — historical bridge identity and cross-section.
 * Responsibilities: identify two integral mapped footways and define provisional section.
 * Non-responsibilities: edit persisted OSM ways, move coordinates, emit geometry or grade roads.
 * Layer: L2-derived reconstruction policy; immutable; no IO or runtime state.
 * Depends on: ../world/worldRegistryTypes.ts (type). Consumers: chunkBridgeBuilder.ts,
 * chunkCorridorTopology.ts, swingBridgeSideStructure.ts; tests/swing-bridge-assembly.ts.
 * Contract: only the exact mapped footways of w_29371236 are integrated; other footbridges unchanged.
 * Units: metres; deterministic. Failure: unknown IDs use generic existing bridge policy.
 * Evidence: JICA report 12394235 Fig 2-2-2 extracted 5.60 m road, 1.54 m walks;
 * original drawing not visually verified, side clearances/rail offsets provisional.
 * Knowledge: artifacts/recording-audit-register.md, CHANGELOG.md.
 * Status: partially implemented reconstruction; real approach joins and owner smoke open.
 */
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
export const SWING_BRIDGE_ID='w_29371236';
export const SWING_SECTION={carriagewayM:5.6,walkwayM:1.54,innerGapM:.17} as const;
// These exact parallel footways belong to the same physical deck; preserve raw source records.
export function isIntegratedSwingWalkway(road:NarcoRoad):boolean{
  return road.bridge===true && road.highway==='footway' &&
    (road.id==='w_1075806123'||road.id==='w_1249368644');
}

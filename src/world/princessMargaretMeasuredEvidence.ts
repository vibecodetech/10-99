/**
 * File: src/world/princessMargaretMeasuredEvidence.ts — owner imagery measurements.
 * L2 immutable evidence; no runtime IO, survey certification, or raw pack mutation.
 * Depends on reconciledCivilWayEvidence.ts; consumer src/planet/measuredCorridorPavements.ts, roadDimensionPolicy.ts,
 * tests/measured-princess-margaret.ts. WGS84 degrees, metres, square metres.
 * Sources: owner screenshots 20261129-213757 (SSB access), -213844 (22.80m),
 * -213948 (9.08m Saint Joseph), -214122 (library grounds), -214256 (outline).
 * Screenshot pixel trace is approximate, area-calibrated, north-up. Placement
 * anchor inferred from mapped service connection, not surveyed coordinates.
 * Road width is the measured local total cross-section, NOT per carriageway.
 * No automatic extension of the measure to unrelated streets. Candidate.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.52-alpha.
 */
import type {NarcoRoad} from './worldRegistryTypes.ts';
import {matchesReconciledCivilWay} from './reconciledCivilWayEvidence.ts';
export const PM_MEASURED={
 totalWidthM:22.8,saintJosephWidthM:9.08,apronAreaM2:751.66,apronPerimeterM:164.71,
 libraryGroundAreaM2:2367.8,libraryGroundPerimeterM:195.45,
 libraryOutlineAreaM2:483.17,libraryOutlinePerimeterM:102.14,
 sectionLat:17.505991,
 // Dry portions between reconciled source canal ends; retain actual channels
 // and a short clearance for terminal coping. No claim of surveyed end shape.
 dryIntervals:[[17.505849,17.506318],[17.506423,17.506760]] as const,
 // Trace from owner screenshot at displayed 1703x896 resolution.
 // South corner (832,596) is anchored near mapped lower service entrance.
 apronPixels:[[738,253],[863,171],[975,224],[990,275],[832,596],[802,448],[893,273],[869,263],[769,333]] as const,
 apronPixelScaleM:0.12979722395844737,
 apronAnchor:[17.506246,-88.196211] as const,
} as const;
export const PM_PAIR=new Set(['w_25977641','w_376125506']);
/** Only the exact short intersection connector is widened here. The main
 * Saint Joseph way receives a local approach patch instead of an entire-way
 * width override based on a single measured section. */
export function measuredSaintJosephConnectorWidth(r:NarcoRoad):number|null{
 // A lane-derived estimate is not a direct width measurement. Preserve
 // the existing imagery estimate only for the exact reconciled connector.
 if(r.id!=='w_1157344984'||!matchesReconciledCivilWay(r)||r.widthEvidence?.source==='osm_width'||
  (r.lanes!==undefined&&r.lanes!==2)||
  (r.oneway!==undefined&&!['no','false','0'].includes(r.oneway)))return null;
 return PM_MEASURED.saintJosephWidthM;
}

/**
 * File: src/world/princessMargaretCorridorEvidence.ts — exact corridor evidence.
 * L2 read-only historical/recording overlay, not a survey or source mutation.
 * Depends on worldRegistryTypes.ts and reconciledCivilWayEvidence.ts. Consumers roadMarkingPolicy.ts and
 * canalTerminalGeometry.ts. Public princessMargaretDividedCarriageway,
 * observedPrincessMargaretTerminal. WGS84 degrees, deterministic, no IO.
 * Cisco Construction Main Street Works 9A (1996–98) identifies four lanes;
 * archived paired ways + 2024 Street View recording support two carriageways.
 * Explicit contradictory current lane/direction metadata wins.
 * Only the observed main canal north terminal is eligible, on its exact
 * reconciled endpoint. No hydraulic closure of an unsurveyed culvert.
 * Tests princess-margaret-terminal.ts; knowledge recording-audit-register.md;
 * CHANGELOG v0.1.51-alpha. Candidate; dimensions and present-day paint open.
 */
import type {NarcoRoad} from './worldRegistryTypes.ts';
import {matchesReconciledCivilWay} from './reconciledCivilWayEvidence.ts';
const pairedWays=new Set(['w_25977641','w_376125506']);
/** Historical lane inference is bound to the complete reconciled pair. */
export function princessMargaretDividedCarriageway(r:NarcoRoad):boolean{
 if(!pairedWays.has(r.id)||!matchesReconciledCivilWay(r)||r.junction!==undefined)return false;
 if(r.lanes!==undefined&&r.lanes!==2)return false;
 if(r.oneway!==undefined&&!['yes','true','1','-1'].includes(r.oneway.toLowerCase()))return false;
 return true;
}
/** The observed transverse protection at the main canal's north end.
 * Match the existing derived endpoint, never create a new canal extent. */
export function observedPrincessMargaretTerminal(id:string,lat:number,lon:number):boolean{
 return id==='rw_553113466'&&Math.abs(lat-17.505839)<1e-8&&Math.abs(lon-(-88.19621699))<1e-8;
}

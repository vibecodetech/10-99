/**
 * R230 consumer chunkBridgeBuilder.ts. Tests tests/deck-grade-clip.ts and r230-audit.md.
 * File: src/planet/roadMarkingPolicy.ts — conservative provisional centreline choice.
 * Purpose: avoid invented opposing lanes and edge paint on evidence-limited streets;
 * preserve existing marking choices elsewhere, including known single-lane/one-way streets
 * and estimated narrow downtown roads. No change to traffic rules or source geometry.
 * Depends on worldRegistryTypes.ts, belcanCarriagewayEvidence.ts and
 * princessMargaretCorridorEvidence.ts; consumer chunkRoadBuilder.ts.
 * v0.1.82 exact archived Belcan approach paint remains unverified; remove
 * unsupported opposing and generic edge paint rather than inventing it.
 * v0.1.51 historical four-lane Princess Margaret evidence prevents opposing
 * yellow centerlines on the exact paired carriageways, even at median gaps.
 * v0.1.96 intersect opposing-line windows with the complement of finite
 * source-paired intervals from chunkCorridorTypes.ts; roadCrossingIntervals.ts.
 * Units metres and source lane metadata; deterministic, no IO.
 * Tests paired-carriageway-paint.ts.
 * v0.1.97 incomplete explicitly named roundabout arcs do not imply opposing
 * traffic paint; roundaboutCurvePlan.ts and split-roundabout-ownership.ts.
 * v0.1.111 removes location-ID narrow-road paint exception in favor of source evidence.
 * v0.1.100 divided-lane paint requires explicit multiple lanes or a
 * sufficiently wide inferred carriageway; tests civil-finish-paint.ts.
 * Limits: absence of painted line is provisional, not surveyed road paint.
 * Responsibilities: marking policy only; no dimensions, geometry or traffic-rule ownership.
 * Layer: L3 presentation; pure, no mutation. Public: shouldDrawOpposingCenterline,
 * shouldDrawProvisionalEdgeLines. Tests: tests/urban-engine-continuity.ts, tests/downtown-scale.ts.
 * Knowledge: 10-99/knowledge/belize_city_reference_reconstruction/artifacts/research.md;
 * CHANGELOG.md (0.1.8-alpha).
 * Status: implemented, visual verification pending.
 */
import {hasRoundaboutIdentity} from './roundaboutCurvePlan.ts';
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';
import {archivedBelcanCarriageway} from '../world/belcanCarriagewayEvidence.ts';
import {princessMargaretDividedCarriageway} from '../world/princessMargaretCorridorEvidence.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
export function shouldDrawOpposingCenterline(road:NarcoRoad):boolean{
  // An unresolved named ring arc is not proof of opposing traffic lanes.
  if(hasRoundaboutIdentity(road)||princessMargaretDividedCarriageway(road)||archivedBelcanCarriageway(road))return false;
  if(road.lanes===1||['yes','1','true','-1'].includes(String(road.oneway).toLowerCase()))return false;
  // A narrow, unclassified legacy width does not establish opposing lanes.
  // Remove the nine-road allowlist: this uncertainty rule applies globally.
  // Explicit multiple lanes or two-way evidence retain their precedence.
  if(road.width>0&&road.width<=4&&!road.widthEvidence&&road.lanes===undefined&&
   !['no','false','0'].includes((road.oneway??'').trim().toLowerCase()))return false;
  return true;
}

/** Street photographs show unpainted edges on this downtown commercial
 * corridor. Suppress synthetic longitudinal edge lines on these exact legacy
 * ways; crosswalks and other roads are unchanged, paint is not surveyed. */
export function shouldDrawProvisionalEdgeLines(road:NarcoRoad):boolean{
  return !archivedBelcanCarriageway(road)&&!((road.id==='w_30669714'||road.id==='w_29371237')&&!road.widthEvidence);
}

/** Keep provisional opposing paint only where the segment is not known to
 * be one of a finite opposing pair. Ordinary junction trim remains the
 * caller's responsibility; no change to white paint or lane count. */
export function opposingCenterlineSpans(segLen:number,startM:number,endM:number,paired:readonly (readonly [number,number])[]=[]):[number,number][]{
 if(![segLen,startM,endM].every(Number.isFinite)||segLen<=0||startM<0||endM>segLen||endM<startM)throw RangeError('Invalid opposing paint span');
 if(paired.some(([a,b])=>!Number.isFinite(a)||!Number.isFinite(b)||a<0||b>1||b<=a))throw RangeError('Invalid paired carriageway paint interval');
 // Convert the complement of provenanced pairing back to metres, retaining
 // the original whole-way dash phase in the downstream emitter.
 return pedestrianOpenSpans(paired).map(([a,b]):[number,number]=>[Math.max(startM,a*segLen),Math.min(endM,b*segLen)]).filter(([a,b])=>b-a>1e-6);
}

/** A separate narrow carriageway is not evidence for two same-direction lanes. */
export function shouldDrawDividedLaneLine(road:NarcoRoad,widthM:number):boolean{
 if(!Number.isFinite(widthM)||widthM<=0)throw RangeError('Invalid marking road width');
 if(road.lanes!==undefined)return road.lanes>1;
 return !archivedBelcanCarriageway(road)&&widthM>=5.8;
}

/**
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
 * Units metres and source lane metadata; deterministic, no IO.
 * Limits: absence of painted line is provisional, not surveyed road paint.
 * Responsibilities: marking policy only; no dimensions, geometry or traffic-rule ownership.
 * Layer: L3 presentation; pure, no mutation. Public: shouldDrawOpposingCenterline,
 * shouldDrawProvisionalEdgeLines. Tests: tests/urban-engine-continuity.ts, tests/downtown-scale.ts.
 * Knowledge: .aistudio/knowledge/belize_city_reference_reconstruction/artifacts/research.md;
 * CHANGELOG.md (0.1.8-alpha).
 * Status: implemented, visual verification pending.
 */
import {archivedBelcanCarriageway} from '../world/belcanCarriagewayEvidence.ts';
import {princessMargaretDividedCarriageway} from '../world/princessMargaretCorridorEvidence.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
const narrowDowntown=new Set(['w_30669714','w_30777523','w_1115106592','w_1228301667','w_1228301668','w_25977070','w_25977324','w_1228299274','w_30669511']);
export function shouldDrawOpposingCenterline(road:NarcoRoad):boolean{
  if(princessMargaretDividedCarriageway(road)||archivedBelcanCarriageway(road))return false;
  if(road.lanes===1||['yes','1','true','-1'].includes(String(road.oneway).toLowerCase()))return false;
  // Exact legacy ways whose unmeasured source width is four metres. Do not
  // infer two opposing lanes from the generic class-minimum widening.
  if(narrowDowntown.has(road.id)&&road.width<=4&&!road.widthEvidence)return false;
  return true;
}

/** Street photographs show unpainted edges on this downtown commercial
 * corridor. Suppress synthetic longitudinal edge lines on these exact legacy
 * ways; crosswalks and other roads are unchanged, paint is not surveyed. */
export function shouldDrawProvisionalEdgeLines(road:NarcoRoad):boolean{
  return !archivedBelcanCarriageway(road)&&!((road.id==='w_30669714'||road.id==='w_29371237')&&!road.widthEvidence);
}

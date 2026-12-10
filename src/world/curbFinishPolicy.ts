/**
 * File: src/world/curbFinishPolicy.ts — evidence-scoped curb finish resolution.
 * L2 read-only evidence; L3 consumers chunkRoadBuilder.ts and
 * chunkRoundaboutBuilder.ts. Depends on worldRegistryTypes.ts,
 * belcanCarriagewayEvidence.ts, belcanMedianFinishEvidence.ts,
 * albertStreetEvidence.ts and type-only chunkCorridorTypes.ts.
 * Public resolveCurbFinish, resolveMedianFinish. WGS84 degrees for local
 * historical bounds; side relative to source coordinate order. Deterministic.
 * Explicit whole-way evidence wins, including concrete; unknown is distinct
 * from observed concrete. Invalid provided evidence throws. Legacy Albert
 * red and Belcan red/yellow are provisional historical interpretations.
 * No geographic paint inference from road class, country or traffic rules.
 * No source edits, IO, geometry, color survey or runtime external requests.
 * Red/yellow/concrete only; no alternating, other colors, dated intervals,
 * corner/bridge paint or per-face median coating yet.
 * Tests curb-finish-policy.ts; recording-audit-register.md; v0.1.86 candidate.
 */
import type {NarcoRoad,CurbFinish,CurbFinishTarget} from './worldRegistryTypes.ts';
import type {MedianStripSpec} from '../planet/chunkCorridorTypes.ts';
import {archivedBelcanCarriageway} from './belcanCarriagewayEvidence.ts';
import {belcanYellowMedian} from './belcanMedianFinishEvidence.ts';
import {isAlbertContinuousApron} from './albertStreetEvidence.ts';

type Position={lat:number;lon:number};
export type CurbFinishDecision={finish:CurbFinish|'unknown';basis:'explicit'|'provisional'|'unknown';source?:string};
const unknown=():CurbFinishDecision=>({finish:'unknown',basis:'unknown'});
const provisional=(finish:CurbFinish,source:string):CurbFinishDecision=>({finish,basis:'provisional',source});

/** Resolve a specific curb role; never infer paint from a feature class. */
export function resolveCurbFinish(road:NarcoRoad|undefined,target:CurbFinishTarget,span?:readonly [Position,Position]):CurbFinishDecision{
 if(!road)return unknown();
 const evidence=road.curbFinishes?.[target];
 if(evidence!==undefined){
  if(!evidence||!['red','yellow','concrete'].includes(evidence.finish)||typeof evidence.source!=='string'||!evidence.source.trim())
   throw Error('Invalid curb finish evidence: '+road.id+' '+target);
  return {finish:evidence.finish,basis:'explicit',source:evidence.source};
 }
 if(target==='left'||target==='right'){
  if(isAlbertContinuousApron(road))return provisional('red','legacy Albert frontage interpretation');
  // Owner May 2024 reference shows a red outer curb. Placement on the
  // right (outer) side of the guarded northern west approach is provisional;
  // do not extend to the opposite carriageway or outside the local window.
  const inside=(p:Position)=>p.lat>=17.5040&&p.lat<=17.5046&&p.lon>=-88.19765&&p.lon<=-88.19665;
  if(target==='right'&&road.id==='w_1157114445'&&archivedBelcanCarriageway(road)&&span?.every(inside))
   return provisional('red','owner May 2024 Street View; approximate west approach bounds');
 }
 return unknown();
}

/** Existing median geometry stays unchanged; explicit owner evidence wins. */
export function resolveMedianFinish(m:MedianStripSpec,road:NarcoRoad|undefined):CurbFinishDecision{
 const decision=resolveCurbFinish(road,'median');
 if(decision.basis!=='unknown')return decision;
 return belcanYellowMedian(m,road)?provisional('yellow','owner May 2024 Street View; approximate west median bounds'):decision;
}

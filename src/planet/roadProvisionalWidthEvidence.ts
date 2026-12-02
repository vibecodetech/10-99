/**
 * File: src/planet/roadProvisionalWidthEvidence.ts — eligibility for provisional road widths.
 * L2/L3 pure source policy; owns no data or mesh. Depends on worldRegistryTypes.ts
 * and roundaboutCurvePlan.ts. Consumers roadBuildingWidthFit.ts,
 * pairedCarriagewayDimensions.ts, roadDimensionPolicy.ts, dividerRoadEdges.ts. Public surface:
 * permitsGroundCorridorEvidence, permitsProvisionalGroundFit, hasRawDirectionalLaneEvidence, legacyCarriagewayClassMinimumM,
 * broadPairedWidthCandidate, broadSourceDirection. SI metres; deterministic.
 * Never changes explicit/raw dimensions, known structure/grade, incomplete
 * geometry or contradictory direction evidence. Historical class floors are
 * fallback policy, not survey. Broad paired context restores the unchanged
 * raw estimate only, not single-lane semantics or an invented narrower width.
 * No IO, coordinate relocation, persistence, collision or survey. Invalid or
 * unsupported source is ineligible, not proof of ground ownership.
 * Tests straight-corridor-clearance.ts, broad-paired-widths.ts;
 * knowledge consolidated-repair-working.md/core-dependencies.md, CHANGELOG.
 * Status: uncommitted Milestone 1 candidate; full integration pending.
 */
import {hasRoundaboutIdentity} from './roundaboutCurvePlan.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
/** Grade/structure eligibility independent of whether dimensions are protected. */
export function permitsGroundCorridorEvidence(road:NarcoRoad):boolean{
 const t=road.sourceTags;
 return !road.bridge&&road.sourceGeometryComplete!==false&&
  (!t?.bridge||t.bridge==='no')&&(!t?.tunnel||t.tunnel==='no')&&
  (!t?.layer||t.layer==='0')&&(!t?.covered||t.covered==='no')&&
  (!t?.indoor||t.indoor==='no')&&t?.location!=='underground'&&t?.location!=='overground';
}
/** Raw directional lane metadata is dimension evidence even if the importer
 * has not populated the scalar lane count. Invalid or ambiguous evidence also
 * blocks provisional resizing; the lane consumer owns interpretation. */
export function hasRawDirectionalLaneEvidence(road:NarcoRoad):boolean{
 return ['lanes:forward','lanes:backward','lanes:both_ways'].some(k=>road.sourceTags?.[k]!==undefined);
}
/** A measured dimension may constrain another ground road but cannot be resized. */
export function permitsProvisionalGroundFit(road:NarcoRoad):boolean{
 return permitsGroundCorridorEvidence(road)&&road.sourceTags?.width===undefined&&road.sourceTags?.lanes===undefined&&!hasRawDirectionalLaneEvidence(road);
}
/** Historical generic expansion, shared by the resolver and candidate gate. */
export function legacyCarriagewayClassMinimumM(highway:string):number|null{
 switch(highway){
  case 'primary':case 'trunk':case 'motorway':return 8.4;
  case 'secondary':return 7.4;
  case 'tertiary':return 6.4;
  default:return null;
 }
}
/** Missing direction is provisional digitization evidence only. Explicit
 * two-way, reversible, unsupported or contradictory tags cannot qualify. */
export function broadSourceDirection(r:NarcoRoad):1|-1|null{
 const direction=(v:string|undefined):1|-1|0|undefined=>{
  if(v===undefined)return undefined;
  const s=v.trim().toLowerCase();
  if(['yes','true','1'].includes(s))return 1;
  if(s==='-1')return -1;
  return 0;
 };
 const parsed=direction(r.oneway),raw=direction(r.sourceTags?.oneway);
 if(parsed===0||raw===0||(parsed!==undefined&&raw!==undefined&&parsed!==raw))return null;
 return parsed??raw??1;
}
/** Only unclassified broad estimates that the old generic floor would inflate
 * are candidates; no lower target derived from desired median size. */
export function broadPairedWidthCandidate(r:NarcoRoad):boolean{
 const floor=legacyCarriagewayClassMinimumM(r.highway);
 return floor!==null&&Number.isFinite(r.width)&&r.width>4.5&&r.width<floor&&
  !r.widthEvidence&&r.lanes===undefined&&permitsProvisionalGroundFit(r)&&
  broadSourceDirection(r)!==null&&!hasRoundaboutIdentity(r)&&
  r.sourceTags?.junction!=='roundabout';
}

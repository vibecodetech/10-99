/**
 * File: src/planet/roadMarkingPolicy.ts — conservative provisional centreline choice.
 * Purpose: avoid invented opposing lanes on known single-lane/one-way streets
 * and estimated narrow downtown roads. No change to traffic rules or source geometry.
 * Depends on worldRegistryTypes.ts; consumer chunkRoadBuilder.ts.
 * Units metres and source lane metadata; deterministic, no IO.
 * Limits: absence of painted line is provisional, not surveyed road paint.
 * Tests: urban-engine-continuity.ts. Knowledge: recording-audit-register.md.
 * Status: implemented, visual verification pending.
 */
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
const narrowDowntown=new Set(['w_30669714','w_30777523','w_1115106592','w_1228301667','w_1228301668','w_25977070','w_25977324','w_1228299274','w_30669511']);
export function shouldDrawOpposingCenterline(road:NarcoRoad):boolean{
  if(road.lanes===1||['yes','1','true','-1'].includes(String(road.oneway).toLowerCase()))return false;
  // Exact legacy ways whose unmeasured source width is four metres. Do not
  // infer two opposing lanes from the generic class-minimum widening.
  if(narrowDowntown.has(road.id)&&road.width<=4&&!road.widthEvidence)return false;
  return true;
}

/**
 * File: scripts/narco/roadSemantics.mjs
 * Purpose: preserve width provenance and lane/direction tags during construction.
 * Responsibilities: strict numeric width parsing, lane estimates and source tags.
 * Non-responsibilities: geometric survey, inferred direction, runtime fetching.
 * Layer: L1→L2 construction; pure, deterministic, no mutation or IO.
 * Depends on: sourceLength.mjs. Consumers: belizeOsmExtractor.mjs; tests/dump-truck.ts.
 * Public: roadSemantics(tags,fallback); metres, integer lane count.
 * Invariants: explicit metric width takes precedence; invalid values use fallback.
 * Limits: unambiguous customary lengths normalized; ambiguous strings unresolved.
 * Legacy packs are not silently rewritten; no claims about actual lane boundaries.
 * Tests: tests/dump-truck.ts. Knowledge: artifacts/dump-truck.md.
 * Status: source implementation; future construction run required.
 */
import {parseSourceLengthMeters} from './sourceLength.mjs';
export function roadSemantics(tags,fallback){
 // Preserve the source text while normalizing its physical width once.
 const raw=String(tags.width??'').trim();
 const width=parseSourceLengthMeters(raw);
 const lanesRaw=String(tags.lanes??'').trim();
 const lanes=/^[1-8]$/.test(lanesRaw)?Number(lanesRaw):undefined;
 const known=width!==null;
 return {
  width:known?width:lanes!==undefined?lanes*3.5:fallback,
  widthEvidence:known?{source:'osm_width',value:raw}:lanes!==undefined?{source:'osm_lanes_estimate',value:lanesRaw}:{source:'type_estimate',value:String(fallback)},
  ...(lanes!==undefined?{lanes}:{}),
  ...(tags.oneway?{oneway:String(tags.oneway)}:{}),
  ...(tags.junction?{junction:String(tags.junction)}:{})
 };
}

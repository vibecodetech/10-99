/**
 * File: scripts/narco/roadSemantics.mjs
 * Purpose: preserve width provenance and lane/direction tags during construction.
 * Responsibilities: strict numeric width parsing, lane estimates and source tags.
 * Non-responsibilities: geometric survey, inferred direction, runtime fetching.
 * Layer: L1→L2 construction; pure, deterministic, no mutation or IO.
 * Depends on: none. Consumers: belizeOsmExtractor.mjs; tests/dump-truck.ts.
 * Public: roadSemantics(tags,fallback); metres, integer lane count.
 * Invariants: explicit metric width takes precedence; invalid values use fallback.
 * Limits: feet/inches and compound strings intentionally unresolved, legacy packs
 * are not silently rewritten; no claims about actual lane boundaries.
 * Tests: tests/dump-truck.ts. Knowledge: artifacts/dump-truck.md.
 * Status: source implementation; future construction run required.
 */
export function roadSemantics(tags,fallback){
 // Keep a single positive metric width; do not parse a feet value as metres.
 const raw=String(tags.width??'').trim();
 const match=/^(\d+(?:\.\d+)?)\s*(?:m)?$/i.exec(raw);
 const width=match?Number(match[1]):NaN;
 const lanesRaw=String(tags.lanes??'').trim();
 const lanes=/^[1-8]$/.test(lanesRaw)?Number(lanesRaw):undefined;
 const known=Number.isFinite(width)&&width>0;
 return {
  width:known?width:lanes!==undefined?lanes*3.5:fallback,
  widthEvidence:known?{source:'osm_width',value:raw}:lanes!==undefined?{source:'osm_lanes_estimate',value:lanesRaw}:{source:'type_estimate',value:String(fallback)},
  ...(lanes!==undefined?{lanes}:{}),
  ...(tags.oneway?{oneway:String(tags.oneway)}:{}),
  ...(tags.junction?{junction:String(tags.junction)}:{})
 };
}

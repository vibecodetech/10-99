/**
 * File: scripts/narco/waterwayWidth.mjs — channel width source normalization.
 * L1→L2 pure conversion/estimate; no geometry, survey, mutation or IO.
 * Depends on sourceLength.mjs; consumer belizeOsmExtractor.mjs.
 * Public waterwayWidth; SI metres, raw source retained; invalid width uses
 * identified category estimate. Tests tests/road-semantics.mjs.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.42; validation pending.
 */
import {parseSourceLengthMeters} from './sourceLength.mjs';
export function waterwayWidth(tags) {
  const raw=String(tags.width??'').trim();
  const value=parseSourceLengthMeters(raw);
  // Preserve exact positive dimensions within the existing physical sanity bound.
  if(value!==null&&value<=100000)return {width:value,widthEvidence:{source:'osm_width',value:raw}};
  const kind = String(tags.waterway ?? 'unknown');
  return {width: kind === 'river' ? 38 : kind === 'canal' ? 14 : 0.9, widthEvidence:{source:'type_estimate',value:kind}};
}

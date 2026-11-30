/**
 * File: scripts/narco/sourceLength.mjs — exact customary/SI length normalization.
 * Purpose: interpret single explicit positive source lengths before world construction.
 * L1→L2 pure conversion; owns no persistent state; no IO or geography mutation.
 * Depends on no modules; consumers roadSemantics.mjs, buildingHeight.mjs, waterwayWidth.mjs.
 * Public parseSourceLengthMeters; source text to SI metres or null for unknown.
 * Contract: unitless OSM values mean metres; international foot=.3048 m,
 * inch=.0254 m, yard=.9144 m, mile=1609.344 m; no partial/range parsing.
 * Non-responsibilities: parcel area, chainage, survey, source pack migration.
 * Failure: invalid, nonpositive, nonfinite, ambiguous input returns null explicitly.
 * Tests: tests/road-semantics.mjs, tests/building-height.mjs; CHANGELOG v0.1.42;
 * knowledge world-reconstruction.md; Cloudflare validation pending.
 */
export function parseSourceLengthMeters(raw) {
  const s=String(raw??'').trim();
  // Accept conventional feet/inches only when both units are explicit.
  const compound=/^(\d+)\s*(?:ft|feet|foot|')\s*(\d+(?:\.\d+)?)\s*(?:in|inch(?:es)?|")$/i.exec(s);
  if(compound){
    const inches=Number(compound[2]);
    const m=Number(compound[1])*.3048+inches*.0254;
    return inches<12&&Number.isFinite(m)&&m>0?m:null;
  }
  // Never interpret malformed ranges, qualifiers, or unknown units as metres.
  const single=/^(\d+(?:\.\d+)?)\s*(m|metres?|meters?|ft|feet|foot|'|in|inch(?:es)?|"|yd|yards?|mi|miles?)?$/i.exec(s);
  if(!single)return null;
  const unit=(single[2]??'m').toLowerCase();
  const factor=/^(ft|feet|foot|')$/.test(unit)?.3048:/^(in|inch(?:es)?|")$/.test(unit)?.0254:/^(yd|yards?)$/.test(unit)?.9144:/^(mi|miles?)$/.test(unit)?1609.344:1;
  const m=Number(single[1])*factor;
  return Number.isFinite(m)&&m>0?m:null;
}

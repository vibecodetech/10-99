/**
 * Purpose: preserve an explicit OSM channel width or mark a category estimate.
 * Responsibility: width interpretation only; no geometry or network work.
 */
export function waterwayWidth(tags) {
  const raw = String(tags.width ?? '').trim();
  const match = raw.match(/^(\d+(?:\.\d+)?)\s*(m|metres?|meters?|ft|feet|')?$/i);
  if (match) {
    const value = Number(match[1]) * (/^(ft|feet|')$/i.test(match[2] ?? '') ? 0.3048 : 1);
    if (Number.isFinite(value) && value > 0 && value <= 100000) {
      return {width: value, widthEvidence: {source:'osm_width', value:raw}};
    }
  }
  const kind = String(tags.waterway ?? 'unknown');
  return {width: kind === 'river' ? 38 : kind === 'canal' ? 14 : 0.9, widthEvidence:{source:'type_estimate',value:kind}};
}

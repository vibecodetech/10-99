/**
 * Purpose: shared channel classification and width for terrain and mesh generators.
 * Source width is honoured; legacy generic widths are approximate, not surveyed. Ordinary unmeasured drains use a narrow estimate.
 * Non-responsibilities: bank polygon discovery and water-surface elevation.
 */
import type {NarcoWaterway} from './worldRegistryTypes.ts';
export function resolveWaterwayDimensions(w: NarcoWaterway): {kind:'river'|'canal'|'drain';halfW:number} {
  const kind = w.kind === 'river' || /haulover|belize river/i.test(w.name || '') ? 'river'
    : w.kind === 'canal' || /canal|creek/i.test(w.name || '') ? 'canal' : 'drain';
  const fallback = kind === 'river' ? 19 : kind === 'canal' ? 7 : 0.45;
  const usable = w.widthEvidence?.source === 'osm_width' || w.widthEvidence?.source === 'local_corridor_estimate' || (kind !== 'drain' && w.widthEvidence?.source === 'type_estimate');
  return {kind,halfW: usable && Number.isFinite(w.width) && w.width > 0 ? w.width / 2 : fallback};
}

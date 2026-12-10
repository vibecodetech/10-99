/**
 * File: src/world/waterwayIdentity.ts — conservative L2 waterway identity.
 * Matches overview and detail by exact unordered endpoints, name and kind.
 * No coordinate adjustment, width inference, fuzzy matching, persistence or IO.
 * Depends on worldRegistryTypes.ts (type); consumed by narcoHydrology.ts.
 * WGS84 degrees, deterministic. Unnamed or incomplete geometry never matches.
 * Same name/kind/endpoints can theoretically describe parallel branches;
 * no claim of general OSM ID recovery. Tests: tests/waterway-precedence.ts.
 * Knowledge: artifacts/dump-truck.md. Status: implemented, validation pending.
 */
import type {NarcoWaterway} from './worldRegistryTypes.ts';
export function namedWaterwayIdentity(w:Pick<NarcoWaterway,'name'|'kind'|'coords'>):string|undefined{
  if(!w.name.trim()||w.coords.length<2)return undefined;
  const ends=[w.coords[0].join(','),w.coords[w.coords.length-1].join(',')].sort();
  return JSON.stringify([w.name.trim(),w.kind,...ends]);
}

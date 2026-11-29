/**
 * File: scripts/narco/buildingHeight.mjs — source height evidence and estimates.
 * L1→L2 pure construction policy; no IO, geometry, survey or persistent writes.
 * Depends on sourceLength.mjs; consumer belizeOsmExtractor.mjs.
 * Public buildingHeight; SI metres, original evidence retained. Explicit valid
 * height wins, then levels estimate, then category estimate; no unit rounding.
 * Failure: ambiguous/out-of-range source uses identified estimate.
 * Tests tests/building-height.mjs; knowledge world-reconstruction.md;
 * CHANGELOG v0.1.42-alpha. Existing packs unchanged; validation pending.
 */
import {parseSourceLengthMeters} from './sourceLength.mjs';
export function buildingHeight(tags) {
  const rawHeight = String(tags.height ?? '').trim();
  const value = parseSourceLengthMeters(rawHeight);
  // Retain full conversion precision; source accuracy is not implied by digits.
  if (value !== null && value <= 2000) {
    return {height: value, heightEvidence: {source: 'osm_height', value: rawHeight}};
  }
  const rawLevels = String(tags['building:levels'] ?? '').trim();
  const levels = /^\d+(?:\.\d+)?$/.test(rawLevels) ? Number(rawLevels) : NaN;
  if (Number.isFinite(levels) && levels >= 1 && levels <= 300) {
    return {height: Number((levels * 3.4).toFixed(1)), heightEvidence: {source: 'osm_levels_estimate', value: rawLevels}};
  }
  const type = tags.building ?? 'yes';
  let height = 5.4;
  if (['cathedral', 'church', 'tower'].includes(type)) height = 14;
  else if (['hotel', 'hospital', 'commercial', 'office'].includes(type)) height = 11;
  else if (['industrial', 'warehouse', 'hangar'].includes(type)) height = 8.5;
  else if (['apartments', 'school', 'university'].includes(type)) height = 9;
  else if (['hut', 'shed', 'garage', 'kiosk'].includes(type)) height = 3.4;
  return {height, heightEvidence: {source: 'type_estimate', value: type}};
}

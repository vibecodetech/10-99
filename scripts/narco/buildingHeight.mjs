/** Preserve the evidence behind the height used by the world builder. */
export function buildingHeight(tags) {
  const rawHeight = String(tags.height ?? '').trim();
  const match = rawHeight.match(/^(\d+(?:\.\d+)?)\s*(m|metres?|meters?|ft|feet|')?$/i);
  if (match) {
    const value = Number(match[1]) * (/^(ft|feet|')$/i.test(match[2] ?? '') ? 0.3048 : 1);
    if (Number.isFinite(value) && value > 0 && value <= 2000) {
      return {height: Number(value.toFixed(2)), heightEvidence: {source: 'osm_height', value: rawHeight}};
    }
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

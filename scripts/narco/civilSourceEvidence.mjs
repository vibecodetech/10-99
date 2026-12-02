/**
 * File: scripts/narco/civilSourceEvidence.mjs — native civil-feature capture.
 * Layer: L1 -> L2 construction. Owns derived evidence records only.
 * Responsibilities: preserve tagged crossing, refuge, kerb, sidewalk and
 * mapped surface evidence with source IDs, raw tags, native coordinates and
 * explicit incomplete geometry. Non-responsibilities: surveying, licensing
 * decisions, geometry generation, road paint, collision, source downloads.
 * Depends on: decoder node/way callback contract (osmPbfDecoder.mjs).
 * Consumers: belizeOsmExtractor.mjs (pending integration), civilSourceCoverage.mjs,
 * civilRelationEvidence.mjs, civilSourceValidation.mjs,
 * tests/civil-source-evidence.mjs; typed record contract src/world/civilSourceEvidence.ts.
 * Public: captureCivilNode, captureCivilWay, roadSourceGeometry, civilRoles,
 * markingEvidence. WGS84 degrees, ordered OSM refs, raw source tags.
 * Deterministic; no IO or mutation of source input. No implicit dimensions
 * or marking styles. Incomplete records are evidence only, never surfaces.
 * Relation assembly is owned by civilRelationEvidence.mjs; independent
 * imagery review is outside this module. Unsafe IDs, coordinates and disconnected road reference
 * runs fail explicitly rather than creating a false chord.
 * Tests: tests/civil-source-evidence.mjs. Knowledge: world-reconstruction.md;
 * repair batch notes; no release/change to current version. Status: staged.
 */

const LINE_CROSSING_KEYS = ['footway', 'cycleway', 'path', 'bridleway'];
const ROAD_AREAS = new Set([
  'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified',
  'residential', 'living_street', 'service', 'pedestrian', 'footway', 'cycleway',
  'path', 'track', 'motorway_link', 'trunk_link', 'primary_link',
  'secondary_link', 'tertiary_link', 'traffic_island',
]);
const MARKED_STYLES = new Set([
  'yes', 'zebra', 'lines', 'ladder', 'surface', 'dots', 'dashes',
  'zebra:double', 'zebra:paired', 'zebra:bicolour', 'lines:paired',
]);

/** Preserve source identity without rounding or accepting unsafe numeric IDs. */
function sourceId(id) {
  if (!Number.isSafeInteger(id) || id <= 0) throw new RangeError('Unsafe OSM source ID: ' + id);
  return String(id);
}

/** A native geographic coordinate is evidence, not a projected metre position. */
function point(coords) {
  if (!Array.isArray(coords) || coords.length !== 2 || !coords.every(Number.isFinite) ||
      Math.abs(coords[0]) > 90 || Math.abs(coords[1]) > 180) {
    throw new RangeError('Invalid OSM native coordinate');
  }
  return [coords[0], coords[1]];
}

/** Copy tags in deterministic lexical order, including unknown source values. */
function rawTags(tags) {
  if (!tags || typeof tags !== 'object' || Array.isArray(tags)) throw new TypeError('Invalid OSM tags');
  return Object.fromEntries(Object.entries(tags).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([key, value]) => {
    if (typeof value !== 'string') throw new TypeError('Non-string OSM tag: ' + key);
    return [key, value];
  }));
}

/** Roles are observations of source semantics, not claims of surveyed shape. */
export function civilRoles(tags) {
  const roles = [];
  const crossing = tags.highway === 'crossing' || LINE_CROSSING_KEYS.some(key => tags[key] === 'crossing');
  if (tags.crossing === 'no') roles.push('crossing_restriction');
  else if (crossing) roles.push('crossing');
  // A refuge path, an island outline, and a crossing with a refuge flag
  // are distinct pieces of evidence. Never treat a refuge flag as a polygon.
  if (tags.footway === 'traffic_island' || tags.cycleway === 'traffic_island') roles.push('refuge_path');
  if (tags.crossing === 'island' || tags['crossing:island'] === 'yes' || tags.traffic_calming === 'island') {
    roles.push('island_presence');
  }
  if (tags['area:highway'] === 'traffic_island' || tags.landuse === 'traffic_island' || ((tags.area === 'yes' || tags.type === 'multipolygon' && tags.area !== 'no') && tags.highway === 'traffic_island')) roles.push('island_area');
  if (tags.barrier === 'kerb' || Object.hasOwn(tags, 'kerb') || Object.hasOwn(tags, 'kerb:height')) roles.push('kerb');
  if (tags.footway === 'sidewalk') roles.push('sidewalk_path');
  // Explicit area evidence can constrain an independently reconstructed road
  // footprint. A mere closed road centerline is not an area declaration.
  // A tagged multipolygon explicitly declares area topology even without area=yes.
  if (ROAD_AREAS.has(tags['area:highway']) && tags['area:highway'] !== 'traffic_island') roles.push('pavement_area');
  else if ((tags.area === 'yes' || tags.type === 'multipolygon' && tags.area !== 'no') && ROAD_AREAS.has(tags.highway) && tags.highway !== 'traffic_island') roles.push('pavement_area');
  return roles;
}

/** Explicit marking evidence only. Uncontrolled/signalized crossings alone
 * do not prove zebra stripes. Unsupported values remain unknown and raw. */
export function markingEvidence(tags) {
  const modern = tags['crossing:markings'];
  const legacy = tags.crossing;
  const a = modern === 'no' ? 'unmarked' : MARKED_STYLES.has(modern) ? 'marked' : 'unknown';
  const b = legacy === 'unmarked' ? 'unmarked' : ['marked', 'zebra'].includes(legacy) ? 'marked' : 'unknown';
  if (a !== 'unknown' && b !== 'unknown' && a !== b) return 'conflict';
  if (modern !== undefined) return a;
  return b;
}

/** Preserve a tagged point without inferring a width, path or footprint. */
export function captureCivilNode(id, lat, lon, tags) {
  if (!tags) return null;
  const roles = civilRoles(tags);
  if (!roles.length) return null;
  const node = sourceId(id);
  return {id: 'n_' + node, sourceType: 'node', sourceId: node, roles,
    geometryKind: 'point', nodeRefs: [node], coordinates: [point([lat, lon])],
    tags: rawTags(tags), marking: markingEvidence(tags)};
}

/** Read original ordered refs. Missing vertices remain null, never bridged. */
function wayReferences(refs, nodeCoords) {
  if (!Array.isArray(refs)) throw new TypeError('Invalid OSM way references');
  return {nodeRefs: refs.map(sourceId), coordinates: refs.map(ref => {
    const coord = nodeCoords.get(ref);
    return coord === undefined ? null : point(coord);
  })};
}

/** Capture complete tagged ways or explicitly incomplete geometry. A polygon
 * needs closed source identity and three distinct, non-collinear vertices.
 * Complex rings still need independent downstream polygon validation. */
export function captureCivilWay(id, refs, nodeCoords, tags) {
  if (!tags) return null;
  const roles = civilRoles(tags);
  if (!roles.length) return null;
  const source = sourceId(id);
  const {nodeRefs, coordinates} = wayReferences(refs, nodeCoords);
  const area = roles.includes('island_area') || roles.includes('pavement_area');
  const complete = coordinates.length >= 2 && coordinates.every(p => p !== null) &&
    coordinates.some(p => p[0] !== coordinates[0][0] || p[1] !== coordinates[0][1]);
  // Use a translated area calculation to avoid cancellation at geographic
  // coordinates. Nonzero area is necessary, not proof of a simple ring.
  let validArea = false;
  if (area && complete && nodeRefs.length >= 4 && nodeRefs[0] === nodeRefs.at(-1) && new Set(nodeRefs.slice(0, -1)).size >= 3) {
    const [lat, lon] = coordinates[0];
    let area2 = 0;
    for (let i = 0; i + 1 < coordinates.length; i++) {
      const a = coordinates[i], b = coordinates[i + 1];
      area2 += (a[1] - lon) * (b[0] - lat) - (b[1] - lon) * (a[0] - lat);
    }
    validArea = Number.isFinite(area2) && area2 !== 0;
  }
  const geometryKind = !complete || (area && !validArea) ? 'incomplete' : area ? 'area' : 'line';
  return {id: 'w_' + source, sourceType: 'way', sourceId: source, roles, geometryKind,
    nodeRefs, coordinates, tags: rawTags(tags), marking: markingEvidence(tags)};
}

/** Retain a contiguous native road reference run with exact source IDs.
 * Terminal omissions are explicit; an internal missing-node gap cannot
 * become an invented vehicle connection. No replacement IDs are guessed. */
export function roadSourceGeometry(id, refs, nodeCoords) {
  const {nodeRefs, coordinates} = wayReferences(refs, nodeCoords);
  const first = coordinates.findIndex(p => p !== null);
  const last = coordinates.findLastIndex(p => p !== null);
  if (first < 0) return {coords: [], sourceNodeIds: [], sourceGeometryComplete: false};
  const coords = coordinates.slice(first, last + 1);
  if (coords.some(p => p === null)) throw new Error('Disconnected source road reference run w_' + sourceId(id));
  return {coords, sourceNodeIds: nodeRefs.slice(first, last + 1), sourceGeometryComplete: first === 0 && last === coordinates.length - 1};
}

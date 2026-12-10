/**
 * File: scripts/narco/civilSourceValidation.mjs — persisted civil evidence audit.
 * Layer: L2 construction verification. Owns only caller-provided transient
 * identity inventory, not raw assets, rendering, acquisition or world state.
 * Depends on civilSourceEvidence.mjs and civilRelationEvidence.mjs for semantic contract; consumers
 * scripts/validateWorldArtifacts.mjs, tests/civil-source-evidence.mjs.
 * Public validateCivilChunkEvidence, validateCivilRegionEvidence.
 * WGS84 degrees, decimal source IDs, per-chunk and unique-region counts.
 * Deterministic; no IO. Older manifests without evidence remain readable,
 * but a declared evidence count cannot disappear or mismatch its payload.
 * Duplicate source IDs must have identical records across chunks. Unknown
 * or incomplete source evidence never implies constructed geometry. This
 * validates the evidence contract, not independent physical accuracy.
 * Tests civil-source-evidence.mjs; knowledge world-reconstruction.md;
 * status staged, no release version change.
 */
import {civilRoles, markingEvidence} from './civilSourceEvidence.mjs';
import {reconstructCivilRelation} from './civilRelationEvidence.mjs';

const idValid = id => typeof id === 'string' && /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
const pointValid = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180;
const assert = (condition, message) => { if (!condition) throw new Error(message); };

/** Validate source identity and source geometry independently of pack hashes. */
function validateRecord(record) {
  assert(record && typeof record === 'object', 'Invalid civil evidence record');
  const {id, sourceType, sourceId, roles, geometryKind, nodeRefs, coordinates, tags, marking} = record;
  assert(['node', 'way','relation'].includes(sourceType) && idValid(sourceId) && id === (sourceType === 'node' ? 'n_' : sourceType==='way'?'w_':'r_') + sourceId, 'Invalid civil evidence identity ' + id);
  assert(tags && typeof tags === 'object' && !Array.isArray(tags) && Object.values(tags).every(value => typeof value === 'string'), 'Invalid civil source tags ' + id);
  assert(Array.isArray(roles) && roles.length > 0 && JSON.stringify(roles) === JSON.stringify(civilRoles(tags)), 'Civil role/source mismatch ' + id);
  assert(marking === markingEvidence(tags), 'Civil marking/source mismatch ' + id);
  assert(Array.isArray(nodeRefs) && nodeRefs.every(idValid) && Array.isArray(coordinates) && coordinates.length === nodeRefs.length && coordinates.every(p => p === null || pointValid(p)), 'Invalid civil reference geometry ' + id);
  assert(['point', 'line', 'area', 'multipolygon', 'incomplete'].includes(geometryKind), 'Invalid civil geometry kind ' + id);
  if(sourceType==='relation'){
    const rel=record.relation;
    assert(nodeRefs.length===0&&coordinates.length===0&&rel&&Array.isArray(rel.members)&&Array.isArray(rel.rings),'Invalid relation record '+id);
    for(const m of rel.members){
      assert(idValid(m.ref)&&['node','way','relation'].includes(m.type)&&typeof m.role==='string','Invalid relation member '+id);
      if(m.nodeRefs!==undefined||m.coordinates!==undefined){
        assert(m.type==='way'&&Array.isArray(m.nodeRefs)&&m.nodeRefs.every(idValid)&&Array.isArray(m.coordinates)&&m.coordinates.length===m.nodeRefs.length&&m.coordinates.every(p=>p===null||pointValid(p))&&m.tags&&Object.values(m.tags).every(v=>typeof v==='string'),'Invalid relation member geometry '+id);
      }
    }
    const rebuilt=reconstructCivilRelation(sourceId,tags,rel.members);
    assert(rebuilt.geometryKind===geometryKind&&JSON.stringify(rebuilt.relation)===JSON.stringify(rel),'Civil relation topology mismatch '+id);
    return;
  }
  assert(record.relation===undefined&&geometryKind!=='multipolygon','Unexpected relation geometry '+id);
  if (sourceType === 'node') {
    // A tagged node cannot manufacture a measured area or line.
    assert(geometryKind === 'point' && nodeRefs.length === 1 && nodeRefs[0] === sourceId && pointValid(coordinates[0]), 'Invalid civil point ' + id);
    return;
  }
  assert(geometryKind !== 'point', 'Way represented as a point ' + id);
  if (geometryKind === 'incomplete') return;
  assert(coordinates.length >= 2 && coordinates.every(pointValid) && coordinates.some(p=>p[0]!==coordinates[0][0]||p[1]!==coordinates[0][1]), 'Missing complete civil geometry ' + id);
  const areaRole = roles.includes('island_area') || roles.includes('pavement_area');
  assert(areaRole === (geometryKind === 'area'), 'Civil area role/geometry mismatch ' + id);
  if (geometryKind === 'area') {
    // Independently reject open or zero-area records; simple polygon and
    // surveyed boundary checks remain separate reconstruction gates.
    assert(nodeRefs.length >= 4 && nodeRefs[0] === nodeRefs.at(-1) && new Set(nodeRefs.slice(0,-1)).size >= 3 && JSON.stringify(coordinates[0]) === JSON.stringify(coordinates.at(-1)), 'Open civil area ' + id);
    const origin = coordinates[0];
    let area2 = 0;
    for (let i=0;i+1<coordinates.length;i++) {
      const a=coordinates[i], b=coordinates[i+1];
      area2+=(a[1]-origin[1])*(b[0]-origin[0])-(b[1]-origin[1])*(a[0]-origin[0]);
    }
    assert(Number.isFinite(area2) && area2 !== 0, 'Degenerate civil area ' + id);
  }
}

/** Legacy packs are distinct from newly imported empty coverage. The
 * manifest's count and payload must either both exist or both be absent. */
export function validateCivilChunkEvidence(chunk, entry, seen) {
  assert(Array.isArray(chunk.roads), 'Missing road array ' + chunk.id);
  for (const road of chunk.roads) {
    if(Object.hasOwn(road,'sourceTags'))assert(road.sourceTags&&typeof road.sourceTags==='object'&&!Array.isArray(road.sourceTags)&&Object.values(road.sourceTags).every(v=>typeof v==='string'),'Invalid native road tags '+road.id);
    const hasRefs = Object.hasOwn(road,'sourceNodeIds');
    const hasStatus = Object.hasOwn(road,'sourceGeometryComplete');
    if (!hasRefs && !hasStatus) continue;
    assert(hasRefs && hasStatus && Array.isArray(road.sourceNodeIds) && Array.isArray(road.coords) && road.sourceNodeIds.length === road.coords.length && road.sourceNodeIds.every(idValid) && road.coords.every(pointValid) && typeof road.sourceGeometryComplete === 'boolean', 'Invalid road native reference contract ' + road.id);
  }
  const hasRecords = Object.hasOwn(chunk,'civilFeatures');
  const hasCount = Object.hasOwn(entry,'civilFeatures');
  if (!hasRecords && !hasCount) return;
  assert(hasRecords && hasCount && Array.isArray(chunk.civilFeatures) && Number.isSafeInteger(entry.civilFeatures) && entry.civilFeatures === chunk.civilFeatures.length, 'Civil chunk count mismatch ' + chunk.id);
  const local = new Set();
  for (const record of chunk.civilFeatures) {
    validateRecord(record);
    assert(!local.has(record.id), 'Duplicate civil ID in chunk ' + record.id);
    local.add(record.id);
    const bytes = JSON.stringify(record);
    const previous = seen.get(record.id);
    assert(!previous || previous.bytes === bytes, 'Conflicting duplicate civil source ' + record.id);
    seen.set(record.id, {bytes, incomplete: record.geometryKind === 'incomplete'});
  }
}

/** Validate the unique regional inventory rather than summing chunk copies. */
export function validateCivilRegionEvidence(region, seen) {
  const counts = region.counts;
  const keys = ['civilSourceRecords','civilIncompleteRecords','civilUnlocatedRecords','roadPartialWays'];
  const declaresEvidence = keys.some(key => Object.hasOwn(counts,key));
  const chunkDeclares = Object.values(region.chunks).some(entry=>Object.hasOwn(entry,'civilFeatures'));
  if (!declaresEvidence && !chunkDeclares && seen.size === 0) return;
  assert(keys.every(key=>Number.isSafeInteger(counts[key]) && counts[key]>=0), 'Invalid civil region counts ' + region.datasetId);
  assert(Object.values(region.chunks).every(entry=>Object.hasOwn(entry,'civilFeatures')), 'Missing declared civil coverage in region ' + region.datasetId);
  assert(counts.civilSourceRecords === seen.size, 'Civil unique source count mismatch ' + region.datasetId);
  const incomplete = [...seen.values()].filter(record=>record.incomplete).length;
  assert(counts.civilIncompleteRecords === incomplete, 'Civil incomplete source count mismatch ' + region.datasetId);
}

/**
 * File: scripts/narco/roadRecordSemantics.mjs — canonical extracted road metadata.
 * L1/L2 construction and evidence admission. Owns deterministic projection of
 * raw source tags into stored metadata; not way eligibility, survey, geometry,
 * node identity, source authenticity or physical road design. SI metres.
 * Depends on roadSemantics.mjs and ../../src/world/roadWidthDefaults.mjs.
 * Consumers: belizeOsmExtractor.mjs, nativeSourceCatalogue.mjs,
 * validateNativeSourceCatalogue.mjs, verifyRetainedRoadWidths.mjs.
 * Exports deriveRoadRecordSemantics, assertNativeRoadSemantics. Required
 * fields and optional-field absence must match the producer exactly; malformed
 * evidence throws. No IO, mutation, network or runtime dependency. Historical
 * policy differences require explicit review. Tests: tests/osm-pbf-extraction.mjs,
 * tests/native/test_retained_corridor_evidence.py; retained-corridor-evidence.md,
 * R132 register, CHANGELOG.md. Status: implemented offline metadata contract.
 */
import {roadSemantics} from './roadSemantics.mjs';
import {fallbackRoadWidthM} from '../../src/world/roadWidthDefaults.mjs';

// Optional fields must not be invented when the corresponding tag is absent.
const optionalFields = ['lanes', 'service', 'oneway', 'junction', 'sidewalk', 'sidewalkLeft', 'sidewalkRight'];
const requiredFields = ['name', 'ref', 'highway', 'width', 'bridge', 'surface'];

/** Preserve the producer's exact field ordering and prior tag semantics. */
export function deriveRoadRecordSemantics(tags) {
  if (!tags || typeof tags !== 'object' || Array.isArray(tags) ||
      !Object.values(tags).every(value => typeof value === 'string')) {
    throw new Error('invalid native road source tags');
  }
  const highway = tags.highway || tags.aeroway;
  if (!highway) throw new Error('missing native road class');
  return {
    name: tags.name || tags['name:en'] || '',
    ref: tags.ref || '',
    highway,
    ...roadSemantics(tags, fallbackRoadWidthM(highway, tags.service, tags.oneway)),
    bridge: Boolean(tags.bridge && tags.bridge !== 'no'),
    surface: tags.surface || '',
  };
}

/** Reject inconsistent derived fields even if the archive was rehashed. */
export function assertNativeRoadSemantics(road) {
  if (!road || typeof road !== 'object' || Array.isArray(road)) {
    throw new Error('invalid native road record');
  }
  const expected = deriveRoadRecordSemantics(road.sourceTags);
  for (const field of [...requiredFields, ...optionalFields]) {
    // Exact absence is part of the contract: null is not missing evidence.
    if (Object.hasOwn(road, field) !== Object.hasOwn(expected, field) || road[field] !== expected[field]) {
      throw new Error(`retained road semantic mismatch ${field}: ${road.id}`);
    }
  }
  const claim = road.widthEvidence;
  // The existing two-field width evidence contract must also agree.
  if (!claim || typeof claim !== 'object' || Array.isArray(claim) ||
      Object.keys(claim).length !== 2 || claim.source !== expected.widthEvidence.source ||
      claim.value !== expected.widthEvidence.value) {
    throw new Error(`retained road semantic mismatch widthEvidence: ${road.id}`);
  }
}

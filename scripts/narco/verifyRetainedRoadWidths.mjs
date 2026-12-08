/**
 * File: scripts/narco/verifyRetainedRoadWidths.mjs — retained extractor metadata replay (legacy CLI name).
 * L1/L2 read-only admission; owns comparison of all retained producer metadata with
 * the current extractor policy, not raw PBF verification or physical dimensions.
 * Depends on roadRecordSemantics.mjs and Node stdin.
 * Consumer auditRetainedCorridorEvidence.py invokes one batch per unique census.
 * Contract: JSON array of validated road objects on stdin; exit nonzero on
 * mismatch or malformed input. Exact represented SI metres, raw tags retained.
 * Deterministic; no files, network, geometry, implicit tolerance or source writes.
 * Historical policy differences require explicit review, not silent normalization.
 * Tests: tests/native/test_retained_corridor_evidence.py; R132 register and
 * retained-corridor-evidence.md. Status: implemented offline evidence gate.
 */
import {readFileSync} from 'node:fs';
import {assertNativeRoadSemantics} from './roadRecordSemantics.mjs';

// Retain the historical CLI path; its admission now covers all derived fields.
const roads = JSON.parse(readFileSync(0, 'utf8'));
if (!Array.isArray(roads)) throw new Error('expected retained road array');
for (const road of roads) assertNativeRoadSemantics(road);

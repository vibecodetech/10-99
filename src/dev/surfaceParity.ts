/**
 * Purpose: compare an independently observed rendered surface to registered support.
 * Responsibility: local parity classification, not global coverage or geographical accuracy.
 * Dependencies: shared verification and collision result types (type-only).
 * Invariant: absent evidence must never be reported as zero difference or a PASS.
 */
import type {SurfaceCollisionSample, VerificationResult} from '../types.ts';

export function verifySurfaceParity(
  visibleElevM: number | null,
  support: SurfaceCollisionSample | null,
  toleranceM = 0.005,
): VerificationResult {
  const base = {
    id: 'physical-collision-integrity',
    title: 'Local rendered infrastructure / support parity',
    expected: 'Registered support and independent mesh elevation within ' + toleranceM * 1000 + ' mm',
  };
  if (visibleElevM === null || !Number.isFinite(visibleElevM) || !support) {
    return {...base, status: 'NOT_VERIFIED', measured: 'No independent walkable mesh hit or support sample at player'};
  }
  if (!support.hasCollider || support.colliderElevM === null) {
    return {...base, status: 'FAIL', measured: 'Rendered infrastructure at ' + visibleElevM.toFixed(3) + ' m lacks registered support'};
  }
  const delta = support.colliderElevM - visibleElevM;
  if (!Number.isFinite(delta)) return {...base, status: 'NOT_VERIFIED', measured: 'Non-finite support measurement'};
  return {...base, status: Math.abs(delta) <= toleranceM ? 'PASS' : 'FAIL',
    measured: 'Mesh ' + visibleElevM.toFixed(3) + ' m · support ' + support.colliderElevM.toFixed(3) + ' m · delta ' + (delta * 1000).toFixed(1) + ' mm (' + support.surfaceKind + ')'};
}

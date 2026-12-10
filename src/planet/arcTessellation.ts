/**
 * File: src/planet/arcTessellation.ts — finite metric curve discretization.
 * Purpose: choose a segment count from the maximum chord error, not object size alone.
 * Responsibilities: validate finite parameters and compute a conservative arc count.
 * Non-responsibilities: fitting source curves, mesh emission, elevation, ownership, IO.
 * Layer L3 pure geometry; no state. Depends on no modules.
 * Consumers: medianEndCaps.ts, tests/adaptive-median-caps.ts.
 * Public: arcSegmentCount; metres and radians. Deterministic; no side effects.
 * Contract: for a circle or an ellipse bounded by maxRadiusM, error <= maxErrorM.
 * Invalid input or insufficient segment budget throws; no silently degraded bound.
 * Tests adaptive-median-caps.ts; knowledge world-reconstruction.md/core-dependencies.md;
 * CHANGELOG v0.1.61-alpha. Candidate; no survey or visual acceptance.
 */
export function arcSegmentCount(maxRadiusM:number,sweepRad:number,maxErrorM:number,minSegments=1,maxSegments=128):number {
  // A finite budget prevents a malformed curve from exhausting geometry memory.
  if(![maxRadiusM,sweepRad,maxErrorM].every(Number.isFinite)||maxRadiusM<=0||
    sweepRad<=0||sweepRad>2*Math.PI||maxErrorM<=0||
    !Number.isSafeInteger(minSegments)||!Number.isSafeInteger(maxSegments)||
    minSegments<1||maxSegments<minSegments)throw RangeError('Invalid arc tessellation contract');
  // r(1-cos(theta/2)) = 2r sin²(theta/4); stable for small chord errors.
  // An ellipse is a linear scaling of the unit circle, so the larger
  // semiaxis bounds its Euclidean deviation as well.
  const angle=4*Math.asin(Math.sqrt(Math.min(0.5,maxErrorM/(2*maxRadiusM))));
  const count=Math.max(minSegments,Math.ceil(sweepRad/angle));
  if(!Number.isSafeInteger(count)||count>maxSegments)throw RangeError('Arc tessellation budget exceeded');
  return count;
}

/**
 * Provisional visual foundations for short, straight, two-vertex vehicle spans.
 * Pure geometry: metre stations measured along the emitted bridge deck.
 * Does not infer surveyed foundation design or change deck/road elevation,
 * collider ownership, channel width, approach alignment, or named structures.
 * Keep abutments inside the span and retain at least 60% clear aperture.
 * Do not invent a central pier for a short generic span with no pier evidence.
 * Reviewed/special structures and other geometries retain existing behavior.
 * Consumer: chunkBridgeBuilder.ts; regression: short-bridge-support-plan.ts.
 */
export interface ShortBridgeAbutment {
  stationM: number;
  depthM: number;
  widthM: number;
}
export interface ShortBridgeSupportPlan {
  abutments: readonly ShortBridgeAbutment[];
  clearOpeningM: number;
}
export function planShortBridgeSupports(
  lengthM: number, deckWidthM: number, vertexCount: number, reviewed: boolean,
): ShortBridgeSupportPlan | null {
  if (!Number.isFinite(lengthM) || lengthM < 0 ||
      !Number.isFinite(deckWidthM) || deckWidthM <= 0 ||
      !Number.isInteger(vertexCount) || vertexCount < 0) {
    throw new RangeError('Invalid bridge support geometry');
  }
  // Match the bridge builder's minimum span, and deliberately restrict this
  // provisional model to the short straight segments whose envelope is known.
  if (reviewed || vertexCount !== 2 || lengthM < 0.35 || lengthM > 6) return null;
  const depthM = Math.min(2.2, lengthM * 0.2);
  return {
    abutments: [
      {stationM: depthM / 2, depthM, widthM: deckWidthM},
      {stationM: lengthM - depthM / 2, depthM, widthM: deckWidthM},
    ],
    clearOpeningM: lengthM - 2 * depthM,
  };
}

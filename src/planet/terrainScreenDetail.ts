/**
 * File: src/planet/terrainScreenDetail.ts — screen-space grid refinement policy.
 * L3 presentation; owns projected sample spacing, not source geometry, cache,
 * camera pose, render resolution or physics. Dependencies: Math/Number only.
 * Consumers: terrainQuadtree.ts, tests/terrain-screen-detail.ts.
 * Units: drawing-buffer pixels, ECEF metres, dimensionless projection scale.
 * Deterministic; zero framebuffer height retains the last valid viewport height;
 * positive finite projection/spacing required, zero distance
 * refines. No IO, no mutation, no guaranteed measured geometric error.
 * Existing tile and byte limits still bound refinement. KB r180-terrain-audit.md;
 * KB r181-release-audit.md; CHANGELOG v0.1.142-alpha. Status: scoped; GPU pending.
 */
export const TERRAIN_GRID_PIXEL_TARGET = 12;
export const TERRAIN_GRID_PIXEL_MERGE = 10.25;

/** Zero-height canvases are temporarily non-drawable during resize or initialization.
 * Retain the previous valid height without masking malformed nonzero inputs. */
export function resolveTerrainViewportHeight(heightPx:number,previousHeightPx:number):number {
  if(!Number.isSafeInteger(previousHeightPx)||previousHeightPx<=0||
    !Number.isSafeInteger(heightPx)||heightPx<0)
    throw new RangeError('Invalid terrain framebuffer height');
  return heightPx===0?previousHeightPx:heightPx;
}

/** Vertical focal length in actual framebuffer pixels for a perspective camera. */
export function terrainProjectionScalePx(heightPx:number,projectionY:number):number {
  if(!Number.isFinite(heightPx)||heightPx<=0||!Number.isFinite(projectionY)||projectionY<=0)
    throw new RangeError('Invalid terrain perspective viewport');
  const focal=heightPx*.5*projectionY;
  if(!Number.isFinite(focal)||focal<=0)throw new RangeError('Invalid terrain focal length');
  return focal;
}

/** Center-distance estimate, not a bound on every projected mesh triangle. */
export function terrainGridPitchPx(distanceM:number,spanM:number,focalPx:number,segments:number):number {
  if(!Number.isFinite(distanceM)||distanceM<0||!Number.isFinite(spanM)||spanM<=0||
    !Number.isFinite(focalPx)||focalPx<=0||!Number.isSafeInteger(segments)||segments<1)
    throw new RangeError('Invalid terrain grid projection');
  // An observer inside a node needs refinement; do not divide by zero.
  return distanceM===0?Infinity:(spanM/segments)/distanceM*focalPx;
}

/** Refine large projected cells; retain children through a narrow hysteresis band. */
export function shouldRefineTerrain(distanceM:number,spanM:number,previouslySplit:boolean,focalPx:number,segments:number):boolean {
  const pitch=terrainGridPitchPx(distanceM,spanM,focalPx,segments);
  return pitch>(previouslySplit?TERRAIN_GRID_PIXEL_MERGE:TERRAIN_GRID_PIXEL_TARGET);
}

/**
 * File: src/pocket/pocketCameraFit.ts — aspect-aware metric scene framing.
 * Owns camera-fit math only; no Three.js, rendering, or world coordinate changes.
 * Layer: creative camera policy. Consumer pocketViewport.ts; tests/pocket-editor-policy.ts.
 * Public fitPocketCamera; metres, vertical field of view in degrees, positive aspect.
 * Deterministic conservative bounding sphere, independent of view orientation.
 * Invalid bounds or camera parameters throw; does not measure visual quality.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/r250-pocket-audit.md.
 * Status: R250 uncommitted candidate; CHANGELOG.md (R249 baseline).
 */
export interface PocketCameraFit {distance:number;near:number;far:number;maxDistance:number}
export function fitPocketCamera(radius:number,aspect:number,fovDeg:number):PocketCameraFit{
  if(!Number.isFinite(radius)||radius<0||!Number.isFinite(aspect)||aspect<=0||!Number.isFinite(fovDeg)||fovDeg<=0||fovDeg>=180)throw Error('Invalid camera fit inputs');
  // Fit the sphere against the narrower frustum axis, not a fixed diagonal multiplier.
  const vertical=fovDeg*Math.PI/360;
  const horizontal=Math.atan(Math.tan(vertical)*aspect);
  const r=Math.max(radius,0.0005);
  const distance=1.15*r/Math.sin(Math.min(vertical,horizontal));
  const maxDistance=Math.max(200000,distance*2);
  // Keep millimetre geometry visible while covering the largest admitted scene.
  const near=Math.max(0.00001,Math.min(0.01,r/100));
  const far=Math.max(500000,maxDistance+2*r);
  if(![distance,maxDistance,near,far].every(Number.isFinite))throw Error('Camera fit exceeds finite range');
  return {distance,near,far,maxDistance};
}

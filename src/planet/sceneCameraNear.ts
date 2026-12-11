/**
 * File: src/planet/sceneCameraNear.ts — adaptive perspective near-plane policy.
 * L3 stateless rendering policy, mutates the supplied camera near plane only; not physics, pose, LOD,
 * terrain sampling, projection far plane or hardware acceptance. Depends on three (type).
 * Consumers sceneWorldPresentation.ts, sceneTerrainWarmup.ts; tests/free-flight-stage.ts, tests/ground-relative-detail.ts. Units: positive-up metre
 * clearance to nearest physical terrain/water boundary, camera near in metres. Deterministic for fixed inputs.
 * Preserve inspection curve and hysteresis; R178 actual player/vehicle camera
 * keeps a 0.22 m near plane so metre-scale bodies remain inside the frustum.
 * Physical camera uses explicit ownership, never altitude to infer control mode.
 * Tests: tests/flight-camera-near.ts; artifacts/r178-orbit-audit.md.
 * Invalid inputs throw before projection changes. No swept camera collision or GPU claim.
 * Knowledge gameplay.md, quality-register.md, CHANGELOG.md R93–R94. Candidate.
 */
import type {PerspectiveCamera} from 'three';
/** Select the existing precision curve from nearest physical terrain/water clearance. */
export function desiredCameraNear(aglM:number,physicalCamera=false):number{
  if(!Number.isFinite(aglM)||aglM<0)throw new RangeError('Invalid camera clearance');
  // Planetary clearance is not distance to the player or occupied vehicle.
  if(physicalCamera)return .22;
  return aglM<40?.22:aglM<300?.22+((aglM-40)/260)*1.4:
    aglM<5000?1.62+((aglM-300)/4700)*18:
    aglM<80000?19.6+((aglM-5000)/75000)*380:
    Math.min(8000,400+(aglM-80000)*.004);
}
/** Update only when the original 8% hysteresis threshold is exceeded. */
export function syncCameraNear(camera:Pick<PerspectiveCamera,'near'|'updateProjectionMatrix'>,aglM:number,physicalCamera=false):void{
  const desired=desiredCameraNear(aglM,physicalCamera);
  // Switching to a physical camera must immediately restore its close plane.
  if((physicalCamera&&camera.near!==desired)||Math.abs(desired-camera.near)/Math.max(.1,camera.near)>.08){
    camera.near=desired;camera.updateProjectionMatrix();
  }
}

/**
 * File: src/character/cameraArm.ts — third-person camera sweep.
 * Purpose: shorten an obstructed chase-camera arm while leaving player state unchanged.
 * Responsibility: sample a continuous segment with bounded spacing and refine
 * first contact. Non-responsibilities: collision registry or camera ownership.
 * Layer: gameplay presentation, pure callback-driven helper.
 * Depends on: none. Consumers: characterController.ts, tests/camera-clearance.ts.
 * Public: clearCameraFraction, metres and dimensionless fraction.
 * Invariants: contraction stops before first detected obstruction, not after it.
 * Limits: sampled sweep, not exact swept sphere; camera radius must exceed
 * sample spacing/2. If anchor begins inside a solid, remain at anchor.
 * Tests/knowledge: tests/camera-clearance.ts; artifacts/planetary-continuity.md.
 * Status: implemented, validation pending.
 */
export function clearCameraFraction(distanceM:number,blocked:(fraction:number)=>boolean):number{
 if(distanceM<=.001)return 0;
 if(blocked(0))return 0;
 // 0.18 m sampling is smaller than the camera diameter; bounded at 16 m.
 const count=Math.max(1,Math.ceil(distanceM/.18));
 for(let i=1;i<=count;i++){
  const t=i/count;
  if(!blocked(t))continue;
  let lo=(i-1)/count,hi=t;
  for(let j=0;j<5;j++){const mid=(lo+hi)*.5;if(blocked(mid))hi=mid;else lo=mid;}
  return Math.max(0,lo-.025/distanceM);
 }
 return 1;
}

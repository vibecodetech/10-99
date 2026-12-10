/**
 * File: src/vehicle/dumpTruckSupportPlane.ts
 * Purpose: fit the six sampled axle contacts to a common chassis datum.
 * Responsibilities: plane fitting, contact predictions, residual/grade diagnostics.
 * Non-responsibilities: suspension, collision lookup, mesh or state mutation.
 * Layer: gameplay physics; pure deterministic functions. Depends on dumpTruckSpec.ts.
 * Consumers: dumpTruckWorld.ts and tests/dump-truck.ts.
 * Public contracts: wheelContactHeight, fitTruckSupport; SI metres/radians.
 * Coordinate frame: +X right, +Z rearward, y altitude; pose origin at x=z=0.
 * Invariants: axle centroid is not the chassis origin. Reject invalid samples.
 * Limitations: rigid planar approximation; no actual spring/tire load model.
 * Tests: tests/dump-truck.ts. Knowledge: artifacts/dump-truck.md.
 * Status: implemented, full runtime validation pending.
 */
import {DUMP_TRUCK as S} from './dumpTruckSpec.ts';
export interface TruckSupportPlane {alt:number;pitch:number;roll:number;maxResidual:number}
const axleZ=[S.frontAxleZ,S.rearBogieZ-S.tandemSpacingM/2,S.rearBogieZ+S.tandemSpacingM/2] as const;
const centroidZ=axleZ.reduce((a,b)=>a+b,0)/3;

/** For a local ground plane, YXZ pitch/roll imply these horizontal slopes. */
export function wheelContactHeight(alt:number,pitch:number,roll:number,x:number,z:number):number {
  return alt-Math.tan(pitch)*z+Math.tan(roll)/Math.cos(pitch)*x;
}

/** Equal-weight least squares; order front L/R, tandem L/R, tandem L/R. */
export function fitTruckSupport(heights:readonly number[]):TruckSupportPlane|null {
  if(heights.length!==6||heights.some(h=>!Number.isFinite(h)))return null;
  let sum=0,xx=0,zz=0,xy=0,zy=0;
  for(let i=0;i<3;i++){
    for(let j=0;j<2;j++){
      const x=(j===0?-1:1)*S.trackM/2,z=axleZ[i]-centroidZ,h=heights[2*i+j];
      sum+=h;xx+=x*x;zz+=z*z;xy+=x*h;zy+=z*h;
    }
  }
  // Intercept is at the chassis origin, not the mean axle position.
  const lateral=xy/xx,longitudinal=zy/zz;
  const alt=sum/6-longitudinal*centroidZ,pitch=Math.atan(-longitudinal);
  const roll=Math.atan(lateral*Math.cos(pitch));
  let maxResidual=0;
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){
    const x=(j===0?-1:1)*S.trackM/2;
    maxResidual=Math.max(maxResidual,Math.abs(heights[2*i+j]-wheelContactHeight(alt,pitch,roll,x,axleZ[i])));
  }
  return {alt,pitch,roll,maxResidual};
}

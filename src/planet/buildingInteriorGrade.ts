/**
 * File: src/planet/buildingInteriorGrade.ts — sampled terrain/floor reconciliation.
 * Purpose: prevent modest terrain penetration into a provisional floor when a
 * safe threshold and headroom can be retained; surface unresolved conflicts.
 * v0.1.24: optional caller-owned physical approach validator permits a dry
 * bounded adjustment up to .80 m only when the same doorway and ceiling fit.
 * No approval of a larger raise from direct threshold samples alone.
 * Layer L3 construction; owns no terrain or source data. Depends on buildingGradeSampling.ts,
 * buildingAperture.ts, buildingEntryPolicy.ts, ../constants.ts.
 * Consumer buildingAccessResolution.ts. Public resolveInteriorGrade.
 * Units east/up/south metres, WGS84 degrees, ASL. Deterministic sample callback.
 * Invariants: preserve original footprint, external total envelope and ordinary ceilings;
 * unbuilt compound hall may replan within its explicit envelope only.
 * no terrain edits, wet-area fill, fabricated foundations or unsafe access.
 * A bounded sampled grid is not proof of every terrain triangle; larger conflicts
 * remain unresolved; typed status prevents admission of unsafe occupied space.
 * Preserve mapped opening offset during any approved floor adjustment.
 * R39: use full bounded direct threshold check for any floor adjustment;
 * caller revalidates final access before occupied-space construction.
 * Tests tests/reality-first.ts, tests/coastal-building-ground.ts, tests/building-ground-access.ts; owner issue #1.
 * v0.1.46 denser bounded footprint probes and explicit limited-coverage outcome.
 * Tests building-compound-grade.ts; knowledge world-reconstruction.md;
 * CHANGELOG.md v0.1.117-alpha.
 * Status experimental; independent live terrain/owner acceptance pending.
 */
import {sampleBuildingGrade} from './buildingGradeSampling.ts';
import {resolveCheckedGroundInterior} from './buildingEntryPolicy.ts';
import {createInteriorShell,type InteriorPoint,type InteriorShell} from './buildingAperture.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';

type Result={status:'clear'|'raised'|'unresolved';shell:InteriorShell;note:string;sampleCount:number;wetCount:number;maxPenetrationM:number|null};
/** Caller owns access and exterior envelope; only an unbuilt provisional hall is eligible. */
type UnbuiltHallGradePlan={ceilingLimitY:number;resolve:(floorY:number,ceilingY:number)=>InteriorShell|null};
const CLEARANCE_M=.025,MAX_ADJUSTMENT_M=.25,MAX_CHECKED_ADJUSTMENT_M=.80;

/** Probe only points on/in the real polygon, including its concave boundaries.
 * Delegate bounded, denser 4 m target probes to buildingGradeSampling.ts.
 * A budget-limited grid cannot certify a clear or safely adjustable floor. */
export function resolveInteriorGrade(ring:readonly InteriorPoint[],shell:InteriorShell,
 sampleElevation:(lat:number,lon:number)=>number,
 hasPhysicalApproach?:(candidate:InteriorShell)=>boolean,unbuiltHall?:UnbuiltHallGradePlan):Result{
 let highest=-Infinity,wetCount=0,invalidCount=0;
 const sample=(e:number,z:number)=>{
  const asl=sampleElevation(shell.lat-z/shell.my,shell.lon+e/shell.mx);
  if(!Number.isFinite(asl)){invalidCount++;return;}
  if(asl<0)wetCount++;
  const local=asl-(e*e+z*z)/(2*WGS84_MEAN_RADIUS);
  highest=Math.max(highest,local);
 };
 // Sample the real polygon at bounded physical spacing, reporting shortfalls.
 const coverage=sampleBuildingGrade(ring,sample);
 const maxPenetrationM=Number.isFinite(highest)?Math.max(0,highest-shell.floorY):null;
 const base={shell,sampleCount:coverage.sampleCount,wetCount,maxPenetrationM};
 const metrics=coverage.sampleCount+' samples, '+wetCount+' wet';
 // Never use a terrain raise to conceal a hydrology or bad source problem.
 if(coverage.invalidBoundary)return {...base,status:'unresolved',note:'floor grade invalid boundary: '+coverage.invalidBoundary};
 if(!coverage.triangleCount||invalidCount||wetCount||maxPenetrationM===null)
  return {...base,status:'unresolved',note:'floor grade unresolved ('+metrics+', '+invalidCount+' invalid)'};
 // A coarse grid cannot authorize new occupied levels or a floor raise.
 if(coverage.limited)return {...base,status:'unresolved',note:'floor grade unresolved; sampling budget limited ('+metrics+')'};
 const delta=highest+CLEARANCE_M-shell.floorY;
 if(delta<=0)return {...base,status:'clear',note:'sampled floor grade clear ('+metrics+'; not surveyed)'};
 if(delta>(hasPhysicalApproach||unbuiltHall?MAX_CHECKED_ADJUSTMENT_M:MAX_ADJUSTMENT_M))
  return {...base,status:'unresolved',note:'floor grade conflict '+delta.toFixed(2)+' m; measured foundation/approach required ('+metrics+')'};
 // Preserve the ceiling and overall building dimensions; only raise the floor
 // if the same ordinary doorway remains reachable and headroom remains valid.
 const candidate=resolveCheckedGroundInterior({ring,edge:shell.entryEdge,floorY:shell.floorY+delta,
  ceilingY:shell.ceilingY,lat:shell.lat,lon:shell.lon,my:shell.my,mx:shell.mx,name:shell.name,
  doorWidth:shell.doorWidth,doorHeight:shell.doorHeight,doorCenterM:shell.doorCenterM,sampleElevation});
 // Larger adjustments or non-flush thresholds require caller-owned physical
 // approach validation. Reuse the same opening/headroom contract and do not
 // change the external envelope. Never approve a merely decorative stair.
 if(delta<=MAX_ADJUSTMENT_M&&candidate.shell)return {...base,status:'raised',shell:candidate.shell,note:'sampled floor raised '+delta.toFixed(3)+' m; threshold/headroom checked ('+metrics+'; provisional)'};
 const raised=createInteriorShell(ring,shell.entryEdge,shell.floorY+delta,shell.ceilingY,
  shell.lat,shell.lon,shell.my,shell.mx,shell.name,shell.doorWidth,shell.doorHeight,shell.doorCenterM);
 if(raised&&hasPhysicalApproach?.(raised))return {...base,status:'raised',shell:raised,note:'sampled floor raised '+delta.toFixed(3)+' m; physical threshold approach checked ('+metrics+'; provisional)'};
 // No upper occupied level exists in this hall: permit a bounded internal ceiling
 // adjustment and a checked provisional entrance, never alter mapped openings.
 if(unbuiltHall&&shell.doorCenterM===undefined){
  const floorY=shell.floorY+delta,ceilingY=Math.max(shell.ceilingY,floorY+Math.max(2.65,shell.doorHeight+.25));
  if(Number.isFinite(unbuiltHall.ceilingLimitY)&&ceilingY<=unbuiltHall.ceilingLimitY){
   const next=unbuiltHall.resolve(floorY,ceilingY);
   if(next&&next.floorY===floorY&&next.ceilingY===ceilingY&&next.lat===shell.lat&&next.lon===shell.lon&&next.my===shell.my&&next.mx===shell.mx&&next.name===shell.name&&next.doorWidth===shell.doorWidth&&next.doorHeight===shell.doorHeight&&createInteriorShell(ring,next.entryEdge,floorY,ceilingY,next.lat,next.lon,next.my,next.mx,next.name,next.doorWidth,next.doorHeight,next.doorCenterM))
    return {...base,status:'raised',shell:next,note:'provisional unbuilt hall raised '+delta.toFixed(3)+' m; bounded ceiling and checked inferred access ('+metrics+'; upper mass/layout unresolved)'};
  }
 }
 return {...base,status:'unresolved',note:'floor grade conflict; safe threshold/headroom unavailable ('+metrics+')'};
}

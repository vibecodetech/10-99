/**
 * File: src/planet/roundaboutCurvePlan.ts — shared circular core policy.
 * L3 topology; no mesh, source mutation, collision or terrain ownership.
 * Depends on roundaboutMeasuredEvidence.ts and builder/registry types.
 * Consumers chunkCorridorTopology.ts, chunkRoundaboutBuilder.ts, roundaboutSurface.ts.
 * Local metres; adaptive 25mm chord error target, 32–128 segments.
 * Closed near-circular or measured cores qualify; irregular source ribbons retained.
 * v0.1.96 explicitly named/tagged closed compact loops use a provisional
 * paved core rather than overlapping ordinary ribbons or an invented island.
 * ownsRoundaboutCore is shared by approach, sidewalk and median ownership.
 * v0.1.112 a geometrically admitted closed circular loop owns its emitted
 * core even without a name/tag. Detection/assembly remains the caller gate.
 * Consumers also roundaboutApproachTop.ts, roundaboutApproachSidewalks.ts,
 * chunkCorridorTypes.ts, medianPolygonPlan.ts, medianVehicleOpenings.ts.
 * Deterministic; invalid radius throws; no survey or approach-flare reconstruction.
 * Tests roundabout-curves.ts; world-reconstruction.md; CHANGELOG v0.1.55.
 */
import {measuredRoundabout} from '../world/roundaboutMeasuredEvidence.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import type {DetectedRoundabout,RoundaboutVertex} from './chunkRoundaboutBuilder.ts';
export type RoundaboutCurvePlan={innerRadiusM:number;outerRadiusM:number;segments:number;circular:boolean;measured:boolean;sourceClosed?:boolean;compactPaved?:boolean};

/** Require explicit archived identity, not merely a closed ordinary road. */
export function hasRoundaboutIdentity(road:NarcoRoad):boolean{
 return road.junction==='roundabout'||/roundabout|rotary|circle/i.test(road.name||'');
}
/** A small mapped loop can be narrower than the generic class-width ring.
 * Do not fabricate a raised center when a meaningful annulus is unresolved.
 * Only allow a compact core where the resolved half-width leaves at most
 * 0.65m of inferred inner radius; broader uncertain islands stay unchanged.
 * This is a provisional paved reconstruction, not surveyed traffic control. */
export function isCompactPavedLoop(road:NarcoRoad,pts:readonly RoundaboutVertex[],info:DetectedRoundabout,halfW:number):boolean{
 const first=pts[0],last=pts.at(-1);
 if(!hasRoundaboutIdentity(road)||!first||!last||Math.hypot(first.e-last.e,first.s-last.s)>=.15||
    info.avgR<1.5||info.avgR-halfW>.65)return false;
 const radii=pts.map(p=>Math.hypot(p.e-info.cx,p.s-info.cz));
 return Math.min(...radii)/Math.max(...radii)>=.75;
}
/** Own the actual emitted finite core for measured or explicitly mapped
 * closed circular loops. Untagged/open legacy approximations stay guarded. */
export function ownsRoundaboutCore(plan:RoundaboutCurvePlan|undefined):plan is RoundaboutCurvePlan{
 return Boolean(plan?.circular&&(plan.measured||plan.sourceClosed||plan.compactPaved));
}
export function circularSegments(radius:number):number{
 if(!Number.isFinite(radius)||radius<=0)throw RangeError('Invalid curve radius');
 // Sagitta r(1-cos(pi/n)) <=25mm for supported urban radii.
 const n=Math.ceil(Math.PI/Math.acos(1-Math.min(.025/radius,1)));
 return Math.max(32,Math.min(128,Math.ceil(n/4)*4));
}
export function planRoundaboutCurve(road:NarcoRoad,pts:readonly RoundaboutVertex[],info:DetectedRoundabout,halfW:number):RoundaboutCurvePlan{
 const evidence=measuredRoundabout(road);
 const compactPaved=!evidence&&isCompactPavedLoop(road,pts,info,halfW);
 const inner=compactPaved?0:evidence?.inner??Math.max(3.2,info.avgR-halfW-.35),outer=evidence?.outer??info.avgR+halfW;
 const first=pts[0],last=pts.at(-1);
 const closed=Boolean(first&&last&&Math.hypot(first.e-last.e,first.s-last.s)<.15);
 // Densified chord vertices may deviate slightly from the fitted circle.
 const deviation=Math.max(...pts.map(p=>Math.abs(Math.hypot(p.e-info.cx,p.s-info.cz)-info.avgR)));
 const circular=compactPaved||Boolean(evidence)||(closed&&deviation<=Math.min(1,info.avgR*.08));
 // The caller has already admitted this ring through detection/assembly.
 // A nameless but geometrically admitted circular ring still emits a core;
 // ownership must match that actual mesh, not depend on a text label.
 const sourceClosed=closed&&circular;
 return {innerRadiusM:inner,outerRadiusM:outer,segments:circularSegments(outer),circular,measured:!!evidence,sourceClosed,compactPaved};
}

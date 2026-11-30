/**
 * File: src/planet/roundaboutCurvePlan.ts — shared circular core policy.
 * L3 topology; no mesh, source mutation, collision or terrain ownership.
 * Depends on roundaboutMeasuredEvidence.ts and builder/registry types.
 * Consumers chunkCorridorTopology.ts, chunkRoundaboutBuilder.ts, roundaboutSurface.ts.
 * Local metres; adaptive 25mm chord error target, 32–128 segments.
 * Closed near-circular or measured cores qualify; irregular source ribbons retained.
 * Deterministic; invalid radius throws; no survey or approach-flare reconstruction.
 * Tests roundabout-curves.ts; world-reconstruction.md; CHANGELOG v0.1.55.
 */
import {measuredRoundabout} from '../world/roundaboutMeasuredEvidence.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import type {DetectedRoundabout,RoundaboutVertex} from './chunkRoundaboutBuilder.ts';
export type RoundaboutCurvePlan={innerRadiusM:number;outerRadiusM:number;segments:number;circular:boolean;measured:boolean};
export function circularSegments(radius:number):number{
 if(!Number.isFinite(radius)||radius<=0)throw RangeError('Invalid curve radius');
 // Sagitta r(1-cos(pi/n)) <=25mm for supported urban radii.
 const n=Math.ceil(Math.PI/Math.acos(1-Math.min(.025/radius,1)));
 return Math.max(32,Math.min(128,Math.ceil(n/4)*4));
}
export function planRoundaboutCurve(road:NarcoRoad,pts:readonly RoundaboutVertex[],info:DetectedRoundabout,halfW:number):RoundaboutCurvePlan{
 const evidence=measuredRoundabout(road);
 const inner=evidence?.inner??Math.max(3.2,info.avgR-halfW-.35),outer=evidence?.outer??info.avgR+halfW;
 const first=pts[0],last=pts.at(-1);
 const closed=Boolean(first&&last&&Math.hypot(first.e-last.e,first.s-last.s)<.15);
 // Densified chord vertices may deviate slightly from the fitted circle.
 const deviation=Math.max(...pts.map(p=>Math.abs(Math.hypot(p.e-info.cx,p.s-info.cz)-info.avgR)));
 const circular=Boolean(evidence)||(closed&&deviation<=Math.min(1,info.avgR*.08));
 return {innerRadiusM:inner,outerRadiusM:outer,segments:circularSegments(outer),circular,measured:!!evidence};
}

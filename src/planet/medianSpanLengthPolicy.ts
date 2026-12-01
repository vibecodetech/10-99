/**
 * File: src/planet/medianSpanLengthPolicy.ts — finite median continuity length gate.
 * L3 pure policy; no mesh, ownership, IO or state. Depends on chunkCorridorTypes.ts
 * type; consumers chunkCorridorTypes.ts, medianVehicleOpenings.ts,
 * measuredCorridorPavements.ts, medianEndCaps.ts, chunkMedianGeometry.ts.
 * Public canRetainMedianCandidate, canEmitMedianSpan. Metres; deterministic.
 * Original 1m gate retained for standalone islands. Short spans >=0.25m
 * must retain a source endpoint and validated common section at emission.
 * v0.1.98 5–25cm source subdivisions may survive only with both source
 * stations and both validated joins. Ordinary defaults unchanged.
 * No bridging actual cut openings, survey, variable width or clipping math.
 * Tests tests/short-median-continuity.ts; knowledge world-reconstruction.md,
 * core-dependencies.md; CHANGELOG v0.1.67. Candidate, validation pending.
 */
import type {MedianStripSpec} from './chunkCorridorTypes.ts';
const tolerance=.000001;
/** Keep short source-provenanced fragments provisionally through clipping. */
export function canRetainMedianCandidate(lengthM:number,hasSourceEndpoint:boolean,tinyContinuity=false):boolean{
 if(!Number.isFinite(lengthM)||lengthM<0)throw RangeError('Invalid median span length');
 return lengthM+tolerance>=1||(hasSourceEndpoint&&lengthM+tolerance>=(tinyContinuity ? .05 : .25));
}
/** Only a validated source-station join permits a short solid span. */
export function canEmitMedianSpan(m:MedianStripSpec):boolean{
 const length=Math.hypot(m.bx-m.ax,m.bz-m.az);
 if(m.tinyContinuity)return Boolean(m.startStation&&m.endStation&&m.startJoin&&m.endJoin)&&length+tolerance>=.05;
 return canRetainMedianCandidate(length,Boolean((m.startStation&&m.startJoin)||(m.endStation&&m.endJoin)));
}

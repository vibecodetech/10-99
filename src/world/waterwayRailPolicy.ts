/**
 * File: src/world/waterwayRailPolicy.ts — evidence-backed bank protection.
 * L2 evidence interpretation; owns normalized immutable metal rail profile.
 * Depends on worldRegistryTypes.ts and reconstructionCorrections.ts (legacy
 * observed yellow canal evidence). Consumers chunkCorridorTopology.ts,
 * channelRoadClearance.ts and chunkChannelGeometry.ts.
 * Public resolveWaterwayRail, railForSegment, WaterwayRailProfile.
 * Units metres; left/right relative to source coordinate direction.
 * Deterministic, no network or source mutation. Explicit evidence wins;
 * unknown remains null, never invent protection from waterway classification.
 * Limits: whole-way coverage only, metal rail forms only; dimensions are
 * provisional defaults unless supplied, no crash rating or absence survey.
 * Invalid input throws rather than silently dropping a confirmed railing.
 * Tests waterway-rail-policy.ts, physical-corridor-surfaces.ts; CHANGELOG v0.1.31.
 * Knowledge unified-construction.md; v0.1.32 repairs TS2339 on legacy fallback.
 * Status partial, CI/live pending.
 */
import type {WaterwayRailEvidence} from './worldRegistryTypes.ts';
import {hasObservedYellowCanalRail} from './reconstructionCorrections.ts';

export type WaterwayRailProfile=Readonly<{
 side:WaterwayRailEvidence['side'];finish:WaterwayRailEvidence['finish'];
 source:string;heightM:number;postSpacingM:number;
}>;
type Input={id:string;kind:string;railEvidence?:WaterwayRailEvidence};
/** Only existing reviewed evidence or a supplied observation activates rails. */
export function resolveWaterwayRail(w:Input):WaterwayRailProfile|null{
 // Keep optional dimensions on the legacy fallback's declared contract.
 const evidence:WaterwayRailEvidence|undefined=w.railEvidence??(w.kind==='canal'&&hasObservedYellowCanalRail(w.id)?
  {side:'both',finish:'yellow',source:'2026-11-27 owner recording; reconciled canal evidence'} as const:undefined);
 if(!evidence)return null;
 const height=evidence.heightM??1.055,spacing=evidence.postSpacingM??2.6;
 if(!['left','right','both'].includes(evidence.side)||!['yellow','steel'].includes(evidence.finish)||
  typeof evidence.source!=='string'||!evidence.source.trim()||!Number.isFinite(height)||height<.6||height>2.5||
  !Number.isFinite(spacing)||spacing<.3||spacing>5)throw Error('Invalid waterway rail evidence: '+w.id);
 return {side:evidence.side,finish:evidence.finish,source:evidence.source,heightM:height,postSpacingM:spacing};
}
/** Direct synthetic/legacy segment callers remain compatible; a resolved
 * null is authoritative. Production topology supplies the normalized profile. */
export function railForSegment(w:{waterwayId:string;kind:string;rail?:WaterwayRailProfile|null}):WaterwayRailProfile|null{
 return w.rail===undefined?resolveWaterwayRail({id:w.waterwayId,kind:w.kind}):w.rail;
}

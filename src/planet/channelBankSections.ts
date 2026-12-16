/**
 * R247 applies paired wall miter admission to constructed tidal rivers as well as canals; natural inland rivers remain terrain-owned.
 * R241 bank spans share the waterwayJunctionBreaks contract from channelTopology.ts with renderer and mask. See r241-waterway-junction-audit.md.
 * src/planet/channelBankSections.ts — shared L3 wall, coping and terrain plan.
 * Reads ./chunkCorridorTypes.ts, ./channelRibbonJoins.ts, ./channelRoadClearance.ts
 * and ./roadCrossingIntervals.ts. Consumers ./chunkChannelGeometry.ts and
 * ./canalMaskSections.ts. Exports bankSpans, planBankSections and bankSection.
 * Local east/south metres, normalized stations. Per-build deterministic maps,
 * no IO or mutation of channel data. Missing or unsafe joins stay square.
 * No inferred terminal, survey or collision. Implemented R233. See
 * tests/canal-bank-seams.ts, r233-audit.md and CHANGELOG.md.
 */
import type {ResolvedWaterwaySegment as Segment} from './chunkCorridorTypes.ts';
import {planChannelRibbonJoins} from './channelRibbonJoins.ts';
import {bankWallWidth} from './channelRoadClearance.ts';
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';

type Offset={x:number;z:number};
type Sections={start?:Offset;end?:Offset};

// The renderer and mask must agree even when only one wall is interrupted.
export function bankSpans(s:Segment,side:number){
 const cuts=s.bankBreaks?.[side===1?'right':'left']??[];
 const wet=s.waterwayJunctionBreaks?.[side===1?'right':'left']??[];
 return pedestrianOpenSpans([...s.crossingBreaks,...cuts,...wet]).filter(([a,b])=>(b-a)*s.len>=.08);
}

// Both incident spans must have room for the outer coping corner before any
// crossing cut. Check each bank independently. Never miter a partial opening.
export function planBankSections(segments:readonly Segment[],joins=planChannelRibbonJoins(segments)){
 const plans=new Map<Segment,Sections>();
 const blocked=new Set<Offset>();
 for(const [s,join] of joins){
  if(s.kind!=='canal'&&(s.kind!=='river'||s.inlandRiver))continue;
  for(const end of [false,true]){
   const p=end?join.end:join.start;
   if(!p)continue;
   // Largest lateral offset includes the coping overhang. Two adjacent
   // corners must leave a positive run even on a very short open span.
   const reach=Math.abs((p.x*s.ux+p.z*s.uz)/s.halfW)*(s.halfW+.95*bankWallWidth(s)+.07);
   for(const side of [-1,1]){
    const span=bankSpans(s,side).find(([a,b])=>end?b===1:a===0);
    if(!span||reach>=.49*(span[1]-span[0])*s.len)blocked.add(p);
   }
  }
 }
 // The ribbon planner shares one object between incident ends. Reject a
 // mismatched pair together so a single shortened wall cannot open a crack.
 for(const [s,j] of joins){
  if(s.kind!=='canal'&&(s.kind!=='river'||s.inlandRiver))continue;
  const unit=(p?:Offset)=>p&&!blocked.has(p)?{x:p.x/s.halfW,z:p.z/s.halfW}:undefined;
  plans.set(s,{start:unit(j.start),end:unit(j.end)});
 }
 return plans;
}

// Normal offsets remain unchanged inside each span and at every road cut.
// A miter is a scaled normal displacement with a longitudinal component.
export function bankSection(s:Segment,plan:Sections|undefined,t:number){
 const normal=(t===0?plan?.start:t===1?plan?.end:undefined)??{x:s.nx,z:s.nz};
 const x=t===1?s.b.e:s.a.e+(s.b.e-s.a.e)*t;
 const z=t===1?s.b.s:s.a.s+(s.b.s-s.a.s)*t;
 return {normal,at:(offset:number)=>({x:x+normal.x*offset,z:z+normal.z*offset})};
}

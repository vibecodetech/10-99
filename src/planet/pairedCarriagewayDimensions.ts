/**
 * File: src/planet/pairedCarriagewayDimensions.ts — pre-mesh width evidence.
 * L3 pure local metric source analysis; owns transient segment index and
 * separate corroborated single-passage and broad legacy width IDs and peer
 * relations for finite divider-side ownership, not
 * source ways, traffic lane count or final mesh.
 * Depends on finiteBoundsIndex.ts, roadProvisionalWidthEvidence.ts, roadDimensionPolicy.ts,
 * roundaboutCurvePlan.ts, mutualCarriagewayStations.ts, worldRegistryTypes.ts.
 * Consumer chunkCorridorTopology.ts -> roadBuildingWidthFit.ts/roadDimensionPolicy.ts
 * and chunkCorridorTypes.ts -> dividerSideOwnership.ts.
 * Public inferCarriagewayDimensionContext, inferNarrowCarriageways,
 * CarriagewayDimensionContext. WGS84 input, east/south metres.
 * v0.1.111 tests minimum corroborated length across connected equal-width
 * source subdivisions rather than imposing a minimum on each isolated ID.
 * Deterministic, no IO, movement or modification of archive records.
 * A legacy single-passage estimate must have a finite, substantial, distinct
 * opposing same-identity parallel source before avoiding two-way class expansion.
 * Explicit two-way, bridge, roundabout, coincident, crossing and ambiguous
 * identity cases do not qualify. Width is provisional, not surveyed.
 * Broad legacy preservation requires equal raw estimates, reciprocal finite
 * coverage and a single opposing side, with no contradictory source tags.
 * Each directed coverage witness requires a reverse witness for the same
 * finite segment pair before fixed-point admission. An unrelated segment
 * of an otherwise reciprocal road cannot certify its coverage. Intersect
 * both accepted windows in a shared bisector chart before counting lengths.
 * Narrow evidence uses the same reciprocal station geometry; retains its
 * separate per-road admission and may use a known wider opponent.
 * Existing measured/local width policy must actually admit generic inflation;
 * independently overridden widths do not certify a broad pair.
 * Reuse the same spatial pass and connected evidence gate; never classify
 * broad roads as single-passage. No uniform median width or explicit width fit.
 * Chain incidence includes valid terminal tangents, two-way and interior junction
 * members; unique identity must be reciprocal. Broad and narrow station policies retained.
 * Bounded index and comparison budget; explicit error on budget exhaustion.
 * Tests road-width-defaults.ts, broad-paired-widths.ts (synthetic and archived corridor),
 * reciprocal-width-coverage.ts, reciprocal-segment-coverage.ts,
 * reciprocal-station-coverage.ts, narrow-mutual-stations.ts.
 * Knowledge recording-audit-register.md/core-dependencies.md; CHANGELOG.
 * Status: uncommitted Milestone 1 candidate, full mesh/CI pending.
 */
import {directedCarriagewayStationWitness,intersectReciprocalStations} from './mutualCarriagewayStations.ts';
import {resolveRoadDimensions} from './roadDimensionPolicy.ts';
import {broadPairedWidthCandidate,broadSourceDirection,permitsGroundCorridorEvidence,permitsProvisionalGroundFit} from './roadProvisionalWidthEvidence.ts';
import {FiniteBoundsIndex,type FiniteBounds} from './finiteBoundsIndex.ts';
import {hasRoundaboutIdentity} from './roundaboutCurvePlan.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
type P={x:number;z:number};
type Segment=FiniteBounds&{road:NarcoRoad;a:P;b:P;ux:number;uz:number;len:number;station:number;ordinal:number};
const norm=(v:string|undefined)=>(v??'').trim().toLowerCase().replace(/\s+/g,' ');
const classes=new Set(['motorway','trunk','primary','secondary','tertiary']);
const narrow=(r:NarcoRoad)=>permitsProvisionalGroundFit(r)&&!r.widthEvidence&&r.lanes===undefined&&Number.isFinite(r.width)&&r.width>=3&&r.width<=4.5;
const same=(a:NarcoRoad,b:NarcoRoad)=>a.highway===b.highway&&(
 Boolean(norm(a.name))&&norm(a.name)===norm(b.name)||Boolean(norm(a.ref))&&norm(a.ref)===norm(b.ref));
// When both records supply an identity field, contradictory evidence is not
// hidden by agreement in another field. Keep the older narrow rule separate.
const sameBroad=(a:NarcoRoad,b:NarcoRoad)=>same(a,b)&&
 !(norm(a.name)&&norm(b.name)&&norm(a.name)!==norm(b.name))&&
 !(norm(a.ref)&&norm(b.ref)&&norm(a.ref)!==norm(b.ref));
/** Union finite station overlaps, so duplicate neighbors do not inflate evidence. */
function length(intervals:[number,number][]):number{
 let total=0,end=-Infinity;
 for(const [a,b] of intervals.sort((u,v)=>u[0]-v[0])){
  total+=Math.max(0,b-Math.max(a,end));end=Math.max(end,b);
 }
 return total;
}
export type CarriagewayDimensionContext=Readonly<{singlePassages:ReadonlySet<string>;legacyPairedWidths:ReadonlySet<string>;legacyPairedPeers:ReadonlyMap<string,ReadonlySet<string>>}>;
type BroadWitness={span:[number,number];peer:string;side:number;segment:number;peerSegment:number};
/** Preserve the existing narrow-only public contract for legacy callers. */
export function inferNarrowCarriageways(roads:readonly NarcoRoad[],lat:number,lon:number,my:number,mx:number):ReadonlySet<string>{
 return inferCarriagewayDimensionContext(roads,lat,lon,my,mx,false).singlePassages;
}
/** One finite source pass, with separate evidence outputs. A broad estimate
 * is never passed to the existing single-passage marking policy. */
export function inferCarriagewayDimensionContext(roads:readonly NarcoRoad[],lat:number,lon:number,my:number,mx:number,includeBroad=true):CarriagewayDimensionContext{
 if(![lat,lon,my,mx].every(Number.isFinite)||my<=0||mx<=0)throw Error('Invalid carriageway metric');
 const segments:Segment[]=[],lengths=new Map<string,number>();
 const terminalSegments=new Map<NarcoRoad,{first:Segment;last:Segment;prefixSkipped:number;suffixSkipped:number}>();
 // Keep existing reviewed/explicit dimension precedence on both sides of a
 // proposed pair. A locally overridden width is not generic inflation.
 const broad=new Set(includeBroad?roads.filter(r=>{
  if(!broadPairedWidthCandidate(r))return false;
  const d=resolveRoadDimensions(r);
  return d.basis==='legacy-estimate'&&d.widthM>r.width;
 }).map(r=>r.id):[]);
 for(const r of roads){
  if(!classes.has(r.highway)||!permitsGroundCorridorEvidence(r)||hasRoundaboutIdentity(r)||r.sourceTags?.junction==='roundabout'||(!norm(r.name)&&!norm(r.ref)))continue;
  // Opposition eligibility and junction incidence are different facts. A
  // two-way source cannot certify a divided passage, but its exact ground
  // junction still makes a same-identity short-chain join ambiguous.
  const opposingEligible=broadSourceDirection(r)!==null;
  let station=0,skipped=0;
  const pts=r.coords.map(([a,b])=>({x:(b-lon)*mx,z:(lat-a)*my}));
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
   if(!Number.isFinite(len))throw Error('Invalid carriageway source '+r.id);
   if(len<.05){skipped+=len;continue;}
   const segment:Segment={ordinal:segments.length,road:r,a,b,ux:dx/len,uz:dz/len,len,station,minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minZ:Math.min(a.z,b.z),maxZ:Math.max(a.z,b.z)};
   if(opposingEligible)segments.push(segment);
   // Remember the same valid tangents used by station evidence. A skipped
   // terminal edge must not suppress a real connection or conceal a fork.
   const terminals=terminalSegments.get(r);
   if(terminals)terminals.last=segment;
   else terminalSegments.set(r,{first:segment,last:segment,prefixSkipped:skipped,suffixSkipped:0});
   skipped=0;
   station+=len;
  }
  const terminals=terminalSegments.get(r);
  if(terminals)terminals.suffixSkipped=skipped;
  if(opposingEligible)lengths.set(r.id,station);
 }
 // Reviewed local dimensions remain protected witnesses, never narrow candidates.
 const narrowCandidates=new Set(roads.filter(r=>lengths.has(r.id)&&narrow(r)&&resolveRoadDimensions(r).basis!=='local-reconstruction').map(r=>r.id));
 const index=new FiniteBoundsIndex(segments),evidence=new Map<string,[number,number][]>();
 const broadEvidence=new Map<string,BroadWitness[]>();
 let work=0;
 for(const a of segments){
  const isBroad=broad.has(a.road.id);
  if(!isBroad&&!narrowCandidates.has(a.road.id))continue;
  const near=index.query({minX:a.minX-18,maxX:a.maxX+18,minZ:a.minZ-18,maxZ:a.maxZ+18});
  work+=near.length;if(work>2_000_000)throw Error('Carriageway width evidence budget exceeded');
  for(const b of near){
   if(a.road.id===b.road.id||!same(a.road,b.road))continue;
   // Direction is the actual source travel orientation, including reversed tags.
   // Broad width restoration requires matching provisional estimates on both
   // sides. Do not consume a differently tagged/known wider neighbor.
   if(isBroad&&(!broad.has(b.road.id)||a.road.width!==b.road.width||!sameBroad(a.road,b.road)))continue;
   const sign=(broadSourceDirection(a.road)??0)*(broadSourceDirection(b.road)??0);
   if(sign*(a.ux*b.ux+a.uz*b.uz)>-.94)continue;
   const witness=directedCarriagewayStationWitness(a,b);
   if(!witness)continue;
   if(isBroad){
    const spans=broadEvidence.get(a.road.id)??[];
    spans.push({...witness,peer:b.road.id,segment:a.ordinal,peerSegment:b.ordinal});broadEvidence.set(a.road.id,spans);
   }else{
    // A narrow road may be opposite a measured or wider carriageway that
    // cannot itself receive a provisional width change. Evaluate its reverse
    // geometry directly, not by requiring it to enter the candidate set.
    if(++work>2_000_000)throw Error('Carriageway width evidence budget exceeded');
    const reverse=directedCarriagewayStationWitness(b,a);
    if(!reverse)continue;
    const shared=intersectReciprocalStations(a,witness.span,b,reverse.span);
    if(!shared)continue;
    const spans=evidence.get(a.road.id)??[];spans.push(shared[0]);evidence.set(a.road.id,spans);
   }
  }
 }
 // Keep the original narrow support independently of broad admissions.
 const narrowSupported=new Map<string,number>();
 for(const [id,spans] of evidence){
  const total=lengths.get(id)!,covered=length(spans);
  if(covered>=.6*total&&covered>=.05)narrowSupported.set(id,covered);
 }
 // All geometrically eligible source endpoints participate in ambiguity
 // detection, including unsupported and explicit two-way neighbors. Never
 // propagate through a fork. Two-way sources are absent from width evidence.
 type End={r:NarcoRoad;end:boolean;tangent?:P};
 const ends=new Map<string,End[]>();
 for(const r of roads){
  const terminals=terminalSegments.get(r);
  if(!terminals)continue;
  for(const end of [false,true]){
   // Topology still uses the original exact endpoint, not a relocated
   // vertex. Orient the first/last valid indexed tangent into the road.
   const a=end?r.coords[r.coords.length-1]:r.coords[0];
   const segment=end?terminals.last:terminals.first,sign=end?-1:1;
   const skipped=end?terminals.suffixSkipped:terminals.prefixSkipped;
   // A long chain of individually skipped edges is not a reliable terminal
   // tangent. Count the endpoint for ambiguity, but do not join through it.
   const tangent=skipped<.05?{x:sign*segment.ux,z:sign*segment.uz}:undefined;
   const key=a.join(','),list=ends.get(key)??[];
   list.push({r,end,tangent});ends.set(key,list);
  }
 }
 // A source road passing through an exact shared endpoint is also an
 // incident junction member, even if its own database way is not split there.
 // Only retain interior witnesses at existing candidate endpoint keys.
 const interior=new Map<string,Set<NarcoRoad>>();
 for(const r of terminalSegments.keys()){
  const start=r.coords[0].join(','),finish=r.coords[r.coords.length-1].join(',');
  for(let i=1;i<r.coords.length-1;i++){
   const key=r.coords[i].join(',');
   if(key===start||key===finish||(ends.get(key)?.length??0)<2)continue;
   const list=interior.get(key)??new Set<NarcoRoad>();list.add(r);interior.set(key,list);
  }
 }
 // Require six metres of actual corroborated length over each connected
 // same-width chain, including short directly witnessed subdivisions.
 const admit=(supported:ReadonlyMap<string,number>,isBroad:boolean):Set<string>=>{
  const members=roads.filter(r=>supported.has(r.id));
  const parent=new Map(members.map(r=>[r.id,r.id]));
  const root=(id:string):string=>{
   let x=id;
   while(parent.get(x)!==x){const next=parent.get(parent.get(x)!)!;parent.set(x,next);x=next;}
   return x;
  };
  // Name-or-reference matching is symmetric but not transitive. A unique
  // peer from A's perspective is insufficient if B sees another branch.
  // Cache each endpoint's unique candidate and require the reverse relation.
  const charge=()=>{if(++work>2_000_000)throw Error('Carriageway width evidence budget exceeded');};
  for(const [key,list] of ends){
   if(list.length<2)continue;
   const peers=new Map<End,End>();
   for(const a of list){
    if(!supported.has(a.r.id))continue;
    let count=0,peer:End|undefined;
    for(const b of list){
     charge();
     if(!same(a.r,b.r))continue;
     if(++count>2)break;
     if(b.r.id!==a.r.id)peer=b;
    }
    if(count===2&&peer)peers.set(a,peer);
   }
   for(const [a,b] of peers){
    if(peers.get(b)!==a||a.r.width!==b.r.width||(isBroad&&!sameBroad(a.r,b.r))||!a.tangent||!b.tangent||
      a.tangent.x*b.tangent.x+a.tangent.z*b.tangent.z>-.75)continue;
    // An eligible interior source of either identity makes the short chain
    // ambiguous. Do not infer a connection through an unverified junction.
    let ambiguous=false;
    for(const r of interior.get(key)??[]){
     charge();
     if(same(a.r,r)||same(b.r,r)){ambiguous=true;break;}
    }
    if(ambiguous)continue;
    const travelEnd=(e:End)=>(broadSourceDirection(e.r)===-1)?!e.end:e.end;
    if(travelEnd(a)===travelEnd(b))continue;
    parent.set(root(a.r.id),root(b.r.id));
   }
  }
  const totals=new Map<string,number>();
  for(const r of members){const k=root(r.id);totals.set(k,(totals.get(k)??0)+supported.get(r.id)!);}
  return new Set(members.filter(r=>totals.get(root(r.id))!>=6).map(r=>r.id));
 };
 // Broad preservation must be mutual: a short partial or rejected opposite
 // way cannot certify an independently narrowed ribbon. Reject conflicting
 // opposite sides before pruning; do not choose a convenient median gap.
 let eligible=new Set([...broadEvidence].filter(([,w])=>new Set(w.map(v=>v.side)).size===1).map(([id])=>id));
 // A directional projection can meet the finite bounds in only one chart.
 // Require the reverse witness for this actual segment pair, not merely
 // another segment of the same peer road. Stable per-pass ordinals avoid
 // delimiter collisions in arbitrary source IDs. Do not change thresholds.
 const directedSegments=new Map<number,Map<number,BroadWitness>>();
 for(const witnesses of broadEvidence.values()){
  work+=witnesses.length;if(work>2_000_000)throw Error('Carriageway width evidence budget exceeded');
  for(const w of witnesses){
   const peers=directedSegments.get(w.segment)??new Map<number,BroadWitness>();
   peers.set(w.peerSegment,w);directedSegments.set(w.segment,peers);
  }
 }
 // Intersect both directional windows exactly once per unordered chord pair.
 // Retain the same finite common station coverage on both source axes.
 const mutual=new Map<string,BroadWitness[]>();
 for(const [id,witnesses] of broadEvidence){
  work+=witnesses.length;if(work>2_000_000)throw Error('Carriageway width evidence budget exceeded');
  for(const w of witnesses){
   if(w.segment>=w.peerSegment)continue;
   const reverse=directedSegments.get(w.peerSegment)?.get(w.segment);
   if(!reverse)continue;
   const shared=intersectReciprocalStations(segments[w.segment],w.span,segments[w.peerSegment],reverse.span);
   if(!shared)continue;
   const first=mutual.get(id)??[],second=mutual.get(w.peer)??[];
   first.push({...w,span:shared[0]});second.push({...reverse,span:shared[1]});
   mutual.set(id,first);mutual.set(w.peer,second);
  }
 }
 for(const id of broadEvidence.keys()){
  const witnesses=mutual.get(id)??[];
  broadEvidence.set(id,witnesses);if(!witnesses.length)eligible.delete(id);
 }
 while(eligible.size){
  const supported=new Map<string,number>();
  for(const id of eligible){
   const witnesses=broadEvidence.get(id)!;work+=witnesses.length;
   if(work>2_000_000)throw Error('Carriageway width evidence budget exceeded');
   const covered=length(witnesses.filter(v=>eligible.has(v.peer)).map(v=>v.span));
   if(covered>=.6*lengths.get(id)!&&covered>=.05)supported.set(id,covered);
  }
  // The set only shrinks; budget every iteration, including endpoint scans.
  work+=roads.length+segments.length;
  if(work>2_000_000)throw Error('Carriageway width evidence budget exceeded');
  const next=admit(supported,true);
  if(next.size===eligible.size){eligible=next;break;}
  eligible=next;
 }
 // Keep only reciprocally witnessed peers surviving the fixed-point gate.
 // Two individually admitted but unrelated ways cannot certify one another.
 const peers=new Map<string,Set<string>>();
 for(const id of eligible){
  const witnesses=broadEvidence.get(id)!;
  work+=witnesses.length;if(work>2_000_000)throw Error('Carriageway width evidence budget exceeded');
  peers.set(id,new Set(witnesses.filter(w=>eligible.has(w.peer)).map(w=>w.peer)));
 }
 const reciprocal=new Map<string,ReadonlySet<string>>();
 for(const [id,set] of peers){
  work+=set.size;if(work>2_000_000)throw Error('Carriageway width evidence budget exceeded');
  reciprocal.set(id,new Set([...set].filter(peer=>peers.get(peer)?.has(id))));
 }
 return {singlePassages:admit(narrowSupported,false),legacyPairedWidths:eligible,legacyPairedPeers:reciprocal};
}

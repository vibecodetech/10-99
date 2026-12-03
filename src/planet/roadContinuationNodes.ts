/**
 * File: src/planet/roadContinuationNodes.ts — vehicle junction classification.
 * Purpose: distinguish actual vehicle intersections from pedestrian attachments
 * and bounded same-street archival way splits.
 * Responsibilities: classify existing mapped node counts; preserve vehicle dimensions.
 * Non-responsibilities: road/sidewalk geometry, source modification, bridge grades,
 * inferred path precedence, true intersection reconstruction.
 * Layer: L3 topology. Owns temporary incident lists; mutates caller-owned node map.
 * Depends on chunkCorridorTypes.ts, worldRegistryTypes.ts, roadPathOwnership.ts.
 * Consumer chunkCorridorTopology.ts; downstream chunkRoadBuilder.ts uses count.
 * Public normalizeVehicleJunctions. Local east/south metres; deterministic, no IO.
 * Contract: bridge nodes are untouched, nonvehicle paths do not make a vehicle
 * junction, and only unambiguous matching vehicle endpoints with a safe shared section qualify.
 * Unknown identity, sharp bends and mismatched grades retain existing treatment.
 * v0.1.105 unique compatible through pair may share a physical section at a
 * real multi-leg junction without changing its junction count or third leg.
 * Ambiguous matches and bridge nodes remain independent. No survey claim.
 * Tests tests/sidewalk-continuation.ts; knowledge world-reconstruction.md,
 * core-dependencies.md; CHANGELOG v0.1.65-alpha; tests/curved-road-continuation.ts.
 * Depends additionally on roadContinuationSection.ts, roadSurfaceAppearance.ts,
 * roadDimensionPolicy.ts, roadProvisionalWidthEvidence.ts, roundaboutCurvePlan.ts.
 * A previously equal-width seam may retain its wider endpoint only when
 * the narrower leg carries a verified broad provisional override and has
 * room for a bounded transition. Other unequal widths remain independent
 * unless the bounded, non-expanding straight transition below qualifies.
 * v0.1.102 exact archived Freetown alias shares an existing endpoint miter;
 * no general name alias inference. Tests divider-road-edge-reconstruction.ts.
 * R28 candidate: straight distinct provisional two-lane-capable widths share
 * a non-expanding endpoint section; finite wider-leg taper, ordinary nodes only.
 * v0.1.82 equal-width compatible paved finishes share geometry, not material.
 * Tests curved-road-continuation.ts; candidate.
 */
import type {CorridorVertex,JunctionNodeInfo} from './chunkCorridorTypes.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import {isNonVehiclePath} from './roadPathOwnership.ts';
import {planRoadContinuationSection,type RoadContinuation} from './roadContinuationSection.ts';
import {roadSurfaceFinish} from './roadSurfaceAppearance.ts';
import {archivedBelcanCarriageway} from '../world/belcanCarriagewayEvidence.ts';
import {resolveRoadDimensions} from './roadDimensionPolicy.ts';
import {broadPairedWidthCandidate,permitsGroundCorridorEvidence,permitsProvisionalGroundFit} from './roadProvisionalWidthEvidence.ts';
import {hasRoundaboutIdentity} from './roundaboutCurvePlan.ts';

type Road={road:NarcoRoad;pts:CorridorVertex[];halfW:number;layerY:number;legacyPairedWidth?:boolean};
type Incident={r:Road;p:CorridorVertex;neighbor?:CorridorVertex;end:boolean};
const identity=(s:string|undefined)=>(s??'').trim().toLowerCase().replace(/\s+/g,' ');

/** Match two exact endpoint rays before constructing a common miter.
 * Paved finish changes may share a seam; unpaved changes, water crossings
 * and closed/roundabout ways remain independent. */
function continuation(a:Incident,b:Incident,ordinary=false):RoadContinuation|null{
  if(a.r.road.id===b.r.road.id||!a.neighbor||!b.neighbor)return null;
  const ar=a.r.road,br=b.r.road;
  const an=identity(ar.name),bn=identity(br.name),af=identity(ar.ref),bf=identity(br.ref);
  // The exact archived Freetown Street / Road endpoint is one verified
  // continuation despite the source name change. Never normalize arbitrary
  // Street/Road aliases or bypass the existing geometry/grade gates.
  const freetownAlias=archivedBelcanCarriageway(ar)&&archivedBelcanCarriageway(br)&&
    [an,bn].includes('freetown street')&&[an,bn].includes('freetown road');
  if(!((an&&an===bn)||(af&&af===bf)||freetownAlias)||ar.highway!==br.highway)return null;
  const finishA=roadSurfaceFinish(ar),finishB=roadSurfaceFinish(br);
  if(finishA!==finishB&&(finishA==='unpaved'||finishB==='unpaved'))return null;
  if([a.p,b.p,a.neighbor,b.neighbor].some(p=>p.overCanal)||[ar,br].some(r=>r.junction==='roundabout'))return null;
  if(Math.abs(a.r.layerY-b.r.layerY)>1e-6||
    Math.hypot(a.p.e-b.p.e,a.p.s-b.p.s)>1e-6||Math.abs(a.p.y-b.p.y)>1e-6)return null;
  const leg=(i:Incident)=>({id:i.r.road.id,end:i.end,dx:i.neighbor!.e-i.p.e,dz:i.neighbor!.s-i.p.s});
  const delta=Math.abs(a.r.halfW-b.r.halfW);
  if(delta<=1e-6)return planRoadContinuationSection(leg(a),leg(b),a.r.halfW+1.55);
  // Distinct, unmeasured, already-wide straight source records can meet at
  // the narrower existing cross-section without enlarging either footprint.
  // Do not turn a true junction, a bend, a measured width, or a capacity
  // deficit into an invented transition. Exclude widths capable of three
  // provisional lanes. The wider finite leg owns the taper.
  if(ordinary&&Math.min(a.r.halfW,b.r.halfW)>=3.2&&Math.max(a.r.halfW,b.r.halfW)<4.8&&Math.abs(ar.width-br.width)>1e-6&&
    [a,b].every(({r})=>{
      const d=resolveRoadDimensions(r.road,false,r.legacyPairedWidth);
      return !r.road.widthEvidence&&r.road.lanes===undefined&&permitsProvisionalGroundFit(r.road)&&
        !hasRoundaboutIdentity(r.road)&&r.road.sourceTags?.junction!=='roundabout'&&
        ['legacy-estimate','class-default'].includes(d.basis)&&Math.abs(d.widthM-2*r.halfW)<=1e-6;
    })){
    const u=leg(a),v=leg(b),la=Math.hypot(u.dx,u.dz),lb=Math.hypot(v.dx,v.dz);
    const wider=a.r.halfW>b.r.halfW?la:lb;
    if(la>=.05&&lb>=.05&&Math.abs(u.dx*v.dz-u.dz*v.dx)/(la*lb)<=1e-8&&
      (u.dx*v.dx+u.dz*v.dz)/(la*lb)<0&&delta<=.25*wider){
      const halfW=Math.min(a.r.halfW,b.r.halfW),common=planRoadContinuationSection(u,v,halfW+1.55);
      if(common){common.a.halfW=common.b.halfW=halfW;return common;}
    }
  }
  // A broad paired override is a provisional whole-way width, not permission
  // to tear an existing equal-width through seam. Preserve that seam at the
  // wider resolved half-width; interpolate back to the nominal width on the
  // adjacent finite span. Do not invent a transition for unrelated measured
  // differences or alter a protected width.
  const narrow=a.r.halfW<b.r.halfW?a:b,wide=narrow===a?b:a;
  if(!narrow.r.legacyPairedWidth||!broadPairedWidthCandidate(narrow.r.road)||
    ![ar,br].every(r=>permitsGroundCorridorEvidence(r)&&!hasRoundaboutIdentity(r)&&r.sourceTags?.junction!=='roundabout'))return null;
  const beforeA=resolveRoadDimensions(ar).widthM,beforeB=resolveRoadDimensions(br).widthM;
  if(Math.abs(beforeA-beforeB)>2e-6||Math.abs(wide.r.halfW*2-beforeA)>2e-6||
    Math.abs(narrow.r.halfW*2-resolveRoadDimensions(narrow.r.road,false,true).widthM)>2e-6)return null;
  const n=leg(narrow),length=Math.hypot(n.dx,n.dz);
  // The lateral change must fit a conservative 1:4 taper in this finite leg.
  if(!Number.isFinite(length)||delta>length*.25)return null;
  const common=planRoadContinuationSection(leg(a),leg(b),wide.r.halfW+1.55);
  if(!common)return null;
  common.a.halfW=common.b.halfW=wide.r.halfW;
  return common;
}

/** Select exactly one compatible through pair at a genuine junction.
 * Use existing identity, grade, finite-leg and direction checks; never
 * choose arbitrarily among multiple matches. */
function uniqueThroughSection(list:readonly Incident[]):RoadContinuation|undefined{
  if(list.length<3||list.length>8)return undefined;
  let selected:RoadContinuation|undefined;
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    const candidate=continuation(list[i],list[j]);
    if(!candidate)continue;
    if(selected)return undefined;
    selected=candidate;
  }
  return selected;
}

export function normalizeVehicleJunctions(nodes:Map<string,JunctionNodeInfo>,roads:readonly Road[],bridgeKeys:ReadonlySet<string>):void{
  const incidents=new Map<string,Incident[]>();
  // Only vehicle ways participate in the junction-pad/trim decision.
  // Keep original node records for abutment lookup and source identity.
  for(const r of roads){
    if(isNonVehiclePath(r.road))continue;
    for(const [i,p] of r.pts.entries()){
      if(p.key.startsWith('__sub_')||!nodes.has(p.key))continue;
      const neighbor=i===0?r.pts[1]:i===r.pts.length-1?r.pts[i-1]:undefined;
      const list=incidents.get(p.key)??[];
      list.push({r,p,neighbor,end:i===r.pts.length-1});incidents.set(p.key,list);
    }
  }
  for(const [key,node] of nodes){
    if(bridgeKeys.has(key))continue;
    const list=incidents.get(key)??[];
    // A pedestrian-only node cannot create asphalt or trim raised sidewalks.
    if(!list.length){node.count=1;continue;}
    // Replace path-derived dimensions with actual incident vehicle dimensions.
    // Retain the existing highest vehicle grade selection for true junctions.
    node.count=list.length;
    node.maxHalfW=Math.max(...list.map(i=>i.r.halfW));
    node.maxLayer=Math.max(...list.map(i=>i.r.layerY));
    const highest=list.reduce((a,b)=>b.p.y>a.p.y?b:a);
    node.y=highest.p.y;node.rawElev=highest.p.rawElev;
    // Both owners receive the same physical section; the count alone would
    // leave independently oriented road/sidewalk edges disconnected.
    const joined=list.length===2?continuation(list[0],list[1],true):null;
    if(joined){node.count=1;node.continuation=joined;}
    else if(list.length>=3){
      // Shared geometry is not permission to erase a true intersection.
      node.throughSection=uniqueThroughSection(list);
    }
  }
}

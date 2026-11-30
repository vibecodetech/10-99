/**
 * File: src/planet/roadContinuationNodes.ts — vehicle junction classification.
 * Purpose: distinguish actual vehicle intersections from pedestrian attachments
 * and collinear same-street archival way splits.
 * Responsibilities: classify existing mapped node counts; preserve vehicle dimensions.
 * Non-responsibilities: road/sidewalk geometry, source modification, bridge grades,
 * inferred path precedence, curved cross-way joins or intersection reconstruction.
 * Layer: L3 topology. Owns temporary incident lists; mutates caller-owned node map.
 * Depends on chunkCorridorTypes.ts, worldRegistryTypes.ts, roadPathOwnership.ts.
 * Consumer chunkCorridorTopology.ts; downstream chunkRoadBuilder.ts uses count.
 * Public normalizeVehicleJunctions. Local east/south metres; deterministic, no IO.
 * Contract: bridge nodes are untouched, nonvehicle paths do not make a vehicle
 * junction, and only unambiguous collinear matching vehicle endpoints qualify.
 * Unknown road identity, bends, mismatched widths/grades and third vehicle
 * incidents retain existing vehicle-junction treatment. No survey claim.
 * Tests tests/sidewalk-continuation.ts; knowledge world-reconstruction.md,
 * core-dependencies.md; CHANGELOG v0.1.62-alpha. Candidate.
 */
import type {CorridorVertex,JunctionNodeInfo} from './chunkCorridorTypes.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import {isNonVehiclePath} from './roadPathOwnership.ts';

type Road={road:NarcoRoad;pts:CorridorVertex[];halfW:number;layerY:number};
type Incident={r:Road;p:CorridorVertex;neighbor?:CorridorVertex};
const identity=(s:string|undefined)=>(s??'').trim().toLowerCase().replace(/\s+/g,' ');

/** A straight continuation has precisely two matching outward endpoint rays.
 * Require coincident coordinates, equal width/class/grade and matching nonempty
 * source identity; never assume a similarly oriented unnamed road is the same. */
function isStraightContinuation(a:Incident,b:Incident):boolean{
  if(a.r.road.id===b.r.road.id||!a.neighbor||!b.neighbor)return false;
  const ar=a.r.road,br=b.r.road;
  const an=identity(ar.name),bn=identity(br.name),af=identity(ar.ref),bf=identity(br.ref);
  if(!((an&&an===bn)||(af&&af===bf))||ar.highway!==br.highway)return false;
  if(Math.abs(a.r.halfW-b.r.halfW)>1e-6||Math.abs(a.r.layerY-b.r.layerY)>1e-6||
    Math.hypot(a.p.e-b.p.e,a.p.s-b.p.s)>1e-6||Math.abs(a.p.y-b.p.y)>1e-6)return false;
  // A true collinear split uses the same offset boundary in both builders;
  // do not pretend that two independently mitered curved endpoints already join.
  const ax=a.neighbor.e-a.p.e,az=a.neighbor.s-a.p.s,bx=b.neighbor.e-b.p.e,bz=b.neighbor.s-b.p.s;
  const la=Math.hypot(ax,az),lb=Math.hypot(bx,bz);
  return la>.05&&lb>.05&&(ax*bx+az*bz)/(la*lb)<-1+1e-12&&Math.abs(ax*bz-az*bx)/(la*lb)<1e-6;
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
      list.push({r,p,neighbor});incidents.set(p.key,list);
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
    if(list.length===2&&isStraightContinuation(list[0],list[1]))node.count=1;
  }
}

/**
 * File: src/planet/nativeCrossingPassage.ts — shared finite crossing surfaces.
 * L3 pure topology, owns transient per-way residual triangles and median
 * exclusion footprints; no rendering, source mutation, grade survey or IO.
 * Depends on civilCrossingSourceBinding.ts, roadBoundaryPlan.ts,
 * medianRoadFootprint.ts, civilPavementClip.ts, roundaboutApproachTop.ts,
 * finiteBoundsIndex.ts, finitePolygonDifference.ts, medianPolygonBudget.ts,
 * dividerCoreExclusion.ts, roadDimensionPolicy.ts and native source/road types. Consumer
 * chunkRoadBuilder.ts; same residuals are passed to dividerAreaPlan.ts.
 * Public planNativeCrossingPassages, NativeCrossingPassagePlan. Local metres,
 * WGS84 source identity. Deterministic, bounded clip work. Only complete
 * mapped ground crossing paths with exact road node binding are eligible.
 * Keep the original path plane and diagonal, remove same-grade actual
 * carriageway footprints, not expanded centerline intervals. Protected
 * structures/ambiguous grade/ownership keep legacy geometry with diagnostics.
 * No measured width, curb ramp, raised table or across-chunk guarantee.
 * Tests native-crossing-passage.ts; knowledge consolidated-repair-working.md.
 * Status uncommitted candidate; full renderer acceptance outstanding.
 */
import type {ResolvedRoadCorridor} from './chunkCorridorTypes.ts';
import type {CivilSourceEvidence} from '../world/civilSourceEvidence.ts';
import {bindCivilCrossingRoads} from './civilCrossingSourceBinding.ts';
import {createRoadBoundaryPlan} from './roadBoundaryPlan.ts';
import {roadTopFootprints,type RoadTopFootprint,type FootprintContext} from './medianRoadFootprint.ts';
import {FiniteBoundsIndex} from './finiteBoundsIndex.ts';
import {clipPavementTop,createPavementExclusionIndex} from './civilPavementClip.ts';
import {clipApproachTop,type ApproachTriangle} from './roundaboutApproachTop.ts';
import {clipDividerCoreGrade} from './dividerCoreExclusion.ts';
import {polygonBounds,type BoundedPolygon} from './medianPolygonBudget.ts';
import {signedPolygonArea,subtractConvexPolygon,type XZ} from './finitePolygonDifference.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import {resolveRoadDimensions} from './roadDimensionPolicy.ts';
export type NativeCrossingPassagePlan={byRoad:Map<string,ReadonlyMap<number,readonly ApproachTriangle[]>>;footprints:RoadTopFootprint[];issues:{id:string;reason:string}[]};
const EPS=1e-9;
const area=(p:readonly XZ[])=>Math.abs(signedPolygonArea(p));
// These explicit source attributes cannot be resolved by ground-only geometry.
const groundTags=(t:Readonly<Record<string,string>>|undefined)=>(!t?.bridge||t.bridge==='no')&&(!t?.tunnel||t.tunnel==='no')&&(!t?.layer||t.layer==='0')&&t?.location!=='underground'&&t?.indoor!=='yes';
const ground=(r:ResolvedRoadCorridor)=>!r.road.bridge&&groundTags(r.road.sourceTags);
const MAX_GRADE_DELTA_M=.16; // Provisional existing curb-scale limit, not an accessibility standard.
/** Bridges are omitted by the ordinary corridor resolver. Reserve their
 * conservative finite deck envelopes solely as a replacement veto. These
 * are not constructed bridge polygons or median/terrain exclusions. */
export function nativeBridgePassageExclusions(roads:readonly NarcoRoad[],chart:{lat:number;lon:number;my:number;mx:number}):BoundedPolygon[]{
 const out:BoundedPolygon[]=[];
 for(const road of roads){
  if(!road.bridge)continue;
  const w=resolveRoadDimensions(road).widthM/2+2.2;
  const pts=road.coords.map(([lat,lon])=>({x:(lon-chart.lon)*chart.mx,z:(chart.lat-lat)*chart.my}));
  for(let i=0;i+1<pts.length;i++){
   const a=pts[i],b=pts[i+1],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
   if(!Number.isFinite(len))throw Error('Invalid bridge protection '+road.id);
   if(len<.05)continue;
   const ux=dx/len,uz=dz/len,nx=-uz*w,nz=ux*w;
   // Extend only by the conservative existing bridge-side allowance, to
   // account for landings and mitered endpoints. No bridge gets removed.
   const ring=[{x:a.x-ux*2.2+nx,z:a.z-uz*2.2+nz},{x:b.x+ux*2.2+nx,z:b.z+uz*2.2+nz},{x:b.x+ux*2.2-nx,z:b.z+uz*2.2-nz},{x:a.x-ux*2.2-nx,z:a.z-uz*2.2-nz}];
   out.push({ring,bounds:polygonBounds(ring)});
  }
 }
 return out;
}
/** Exact positive-area intersection witness; boundary-only contact is safe. */
function overlapArea(a:readonly XZ[],b:readonly XZ[]):number{
 if(area(a)<=EPS||area(b)<=EPS)return 0;
 return Math.max(0,area(a)-subtractConvexPolygon(a,b).reduce((n,p)=>n+area(p),0));
}
/** Evaluate an affine triangle grade in the same finite metric chart. */
function height(tri:ApproachTriangle,p:XZ):number{
 const [a,b,c]=tri,det=(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
 if(Math.abs(det)<=EPS)throw Error('Degenerate native crossing grade');
 const u=((p.x-a.x)*(c.z-a.z)-(p.z-a.z)*(c.x-a.x))/det;
 const v=((b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x))/det;
 return a.y+u*(b.y-a.y)+v*(c.y-a.y);
}
/** Preserve native road geometry and complete source identity; runtime
 * resolved curves may add intermediate points but cannot admit another way. */
function matches(r:ResolvedRoadCorridor,s:CivilSourceEvidence):boolean{
 return ground(r)&&r.isFootway&&r.road.highway==='footway'&&r.road.sourceTags?.footway==='crossing'&&r.road.sourceGeometryComplete===true&&
  groundTags(s.tags)&&s.sourceType==='way'&&s.geometryKind==='line'&&s.roles.includes('crossing')&&!s.roles.includes('crossing_restriction')&&
  s.tags.footway==='crossing'&&r.road.sourceNodeIds?.length===s.nodeRefs.length&&r.road.coords.length===s.coordinates.length&&
  r.road.sourceNodeIds.every((id,i)=>id===s.nodeRefs[i]&&s.coordinates[i]?.[0]===r.road.coords[i][0]&&s.coordinates[i]?.[1]===r.road.coords[i][1]);
}
/** Build all participating paths before filtering chunk mesh ownership so a
 * median owner can reserve a path owned by a neighboring active chunk. */
export function planNativeCrossingPassages(roads:readonly ResolvedRoadCorridor[],records:readonly CivilSourceEvidence[],context:FootprintContext,protectedPolygons:readonly BoundedPolygon[]=[]):NativeCrossingPassagePlan{
 const result:NativeCrossingPassagePlan={byRoad:new Map(),footprints:[],issues:[]};
 const sourceById=new Map(records.map(r=>[r.id,r])),sourceRoads=roads.map(r=>r.road);
 const restricted=new Set(records.filter(r=>r.sourceType==='node'&&r.roles.includes('crossing_restriction')).map(r=>r.sourceId));
 const paths=roads.filter(r=>{
  if(r.road.sourceTags?.footway!=='crossing')return false;
  const s=sourceById.get(r.road.id);
  if(s&&matches(r,s))return true;
  result.issues.push({id:r.road.id,reason:'incomplete or incompatible native crossing identity'});return false;
 });
 if(!paths.length)return result;
 // Build complete vehicle footprint index once, with the same ground/core
 // subtraction as the ordinary road builder. Grade-separated sources and
 // culverts are protected, not replacement obstacles.
 const byId=new Map(roads.map(r=>[r.road.id,r]));
 const vehicle=new FiniteBoundsIndex(roads.flatMap(r=>roadTopFootprints(r,context)));
 const protectedIndex=createPavementExclusionIndex(protectedPolygons);
 let work=0;
 for(const r of paths){
  const s=sourceById.get(r.road.id)!;
  const issue=(reason:string)=>result.issues.push({id:r.road.id,reason});
  const binding=bindCivilCrossingRoads(s,sourceRoads);
  if(!binding.roadIds.size||s.nodeRefs.some(id=>restricted.has(id))){issue('missing exact vehicle binding or explicit restriction');continue;}
  if(r.segIsCulvert.some(Boolean)||r.pts.some(p=>p.overCanal)){issue('protected water crossing');continue;}
  const boundary=createRoadBoundaryPlan(r,context.junctions,context.landings);
  const spans=new Map<number,readonly ApproachTriangle[]>(),footprints:RoadTopFootprint[]=[];
  let failure:string|null=null;
  for(let i=0;i+1<r.pts.length;i++){
   const span=boundary.span(i);if(!span)continue;
   const q=span.quad,base:ApproachTriangle[]=[[q[0],q[1],q[2]],[q[0],q[2],q[3]]];
   // Preserve explicit mapped structures rather than extending a speculative
   // pedestrian surface through water, buildings or a circular island.
   if(clipApproachTop(q,context.roundabouts??[])!==null||protectedIndex(q).some(p=>base.some(t=>overlapArea(t,p.ring)>EPS))){failure='protected physical footprint';break;}
   const near=vehicle.query(polygonBounds(q));work+=near.length;
   if(work>2_000_000)throw Error('Native crossing passage candidate budget exceeded');
   const residual:ApproachTriangle[]=[];
   for(const t of base){
    if(area(t)<=EPS)continue;
    const blockers:BoundedPolygon[]=[];
    for(const v of near){
     const overlap=overlapArea(t,v.tri);if(overlap<=EPS)continue;
     const owner=v.roadId?byId.get(v.roadId):undefined;
     if(!owner||!ground(owner)||owner.segIsCulvert.some(Boolean)||owner.roundabout||!binding.roadIds.has(owner.road.id)){failure='unreviewed vehicle or structure overlap';break;}
     const ring=clipDividerCoreGrade(v.tri,p=>(height(v.tri,p)-height(t,p))*.35/MAX_GRADE_DELTA_M);
     // A grade-disagreeing overlap cannot safely manufacture a new ramp.
     if(overlap-overlapArea(t,ring)>1e-7){failure='incompatible crossing grade';break;}
     blockers.push({ring:v.tri,bounds:polygonBounds(v.tri)});
    }
    if(failure)break;
    residual.push(...(clipPavementTop(q,[t],createPavementExclusionIndex(blockers))??[t]));
   }
   if(failure)break;
   spans.set(i,residual);
   for(const tri of residual)footprints.push({tri,roadId:r.road.id,ux:span.ux,uz:span.uz,...polygonBounds(tri)});
  }
  if(failure){issue(failure);continue;}
  // All or nothing per crossing; no partial path/median disagreement.
  result.byRoad.set(r.road.id,spans);result.footprints.push(...footprints);
 }
 return result;
}

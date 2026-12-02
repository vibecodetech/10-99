/**
 * File: src/planet/finiteSidewalkVehicleCut.ts — finite vehicle/sidewalk station ownership.
 * L3 topology; owns immutable per-segment boundary charts, no mesh, IO,
 * source edits, grade survey or permanent state. Consumer sidewalkCrossingTopology.ts;
 * depends on roadBoundaryPlan.ts, roadSidewalkBoundary.ts, chunkCorridorTypes.ts, northFrontLanding.ts,
 * albertStreetEvidence.ts, civilFootprintGeometry.ts, dividerCoreExclusion.ts,
 * medianPolygonBudget.ts, corridorGradeOverlap.ts and roadSurfaceTriangles.ts (types).
 * Public createFiniteSidewalkCharts, finiteSidewalkCut, finiteSidewalkIntersections,
 * isFiniteGroundSidewalkEligible, FiniteSidewalkChart, FiniteSidewalkIntersection.
 * roadSidewalkSpans.ts also uses the identical ground eligibility.
 * Polygon consumers finiteSidewalkPolygonMesh.ts, sidewalkCrossingTopology.ts.
 * East/up/south metres, normalized longitudinal stations. Deterministic.
 * Ordinary dry ground only; protected grades, structure spans, special
 * aprons and invalid/folded charts keep the existing conservative policy.
 * Actual mitered road and sidewalk triangles use the same diagonal as the
 * builder. Only positive grade-compatible overlap produces a station cut;
 * no rectangular reserve. Whole-width station removal is still conservative
 * for conservative consumers; the new emitter retains grade-clipped overlap rings
 * to restore actual residual polygons. No complete network union or ramp survey.
 * Tests finite-sidewalk-vehicle-cuts.ts; consolidated-repair-working.md.
 * Status: uncommitted candidate, rendered-location validation outstanding.
 */
import {createRoadBoundaryPlan} from './roadBoundaryPlan.ts';
import {sidewalkWidth,sidewalkOuterPoint} from './roadSidewalkBoundary.ts';
import {NORTH_FRONT_BEFORE,NORTH_FRONT_AFTER,type LandingSections} from './northFrontLanding.ts';
import {isAlbertContinuousApron} from '../world/albertStreetEvidence.ts';
import {civilArea,intersectCivilConvex,type CivilXZ} from './civilFootprintGeometry.ts';
import {clipDividerCoreGrade} from './dividerCoreExclusion.ts';
import {surfaceGradesMayMeet} from './corridorGradeOverlap.ts';
import {polygonBounds} from './medianPolygonBudget.ts';
import type {RoadSurfacePoint as P,RoadSurfaceQuad} from './roadSurfaceTriangles.ts';
import type {ResolvedRoadCorridor,JunctionNodeInfo} from './chunkCorridorTypes.ts';

type Triangle=readonly [P,P,P];
export type FiniteSidewalkIntersection={interval:[number,number];ring:readonly CivilXZ[];quad:RoadSurfaceQuad;vehicle:readonly [P,P,P]};
type SideChart={quad:RoadSurfaceQuad;triangles:readonly Triangle[];planar:boolean};
export type FiniteSidewalkChart={vehicle:readonly Triangle[];left:SideChart;right:SideChart;bounds:ReturnType<typeof polygonBounds>};
const EPS=1e-9;
/** Only ordinary ground spans use finite ownership. Never infer that a
 * bridge, covered passage, nonzero layer or special apron has ground grade. */
export function isFiniteGroundSidewalkEligible(r:ResolvedRoadCorridor,i:number):boolean{
 const t=r.road.sourceTags;
 return !r.isFootway&&!r.road.bridge&&!r.roundabout&&!r.segIsCulvert[i]&&!r.segInRoundaboutZone[i]&&
  !r.pts[i].overCanal&&!r.pts[i+1].overCanal&&
  (!t?.bridge||t.bridge==='no')&&(!t?.tunnel||t.tunnel==='no')&&(!t?.layer||t.layer==='0')&&
  t?.location!=='underground'&&t?.indoor!=='yes'&&
  ![NORTH_FRONT_BEFORE,NORTH_FRONT_AFTER].includes(r.road.id)&&!isAlbertContinuousApron(r.road);
}
/** Same quad diagonal as pushQuadUV. Require a strictly convex station
 * chart: a folded or concave offset cannot safely own revised cuts. */
function chart(q:RoadSurfaceQuad):SideChart|null{
 const a:Triangle=[q[0],q[1],q[2]],b:Triangle=[q[0],q[2],q[3]];
 if(q.some((p,i)=>civilArea([p,q[(i+1)%4],q[(i+2)%4]])>=-EPS))return null;
 // A nonplanar miter changes its diagonal when the emitter slices a span.
 // Use conservative local grade bounds there instead of an affine claim.
 const planar=Math.abs(affine(a,q[3],a.map(p=>p.y))-q[3].y)<=1e-8;
 return {quad:q,triangles:[a,b],planar};
}
/** Plan complete boundaries once, before examining candidate vehicle pairs. */
export function createFiniteSidewalkCharts(roads:readonly ResolvedRoadCorridor[],junctions:ReadonlyMap<string,JunctionNodeInfo>,landings:LandingSections):Map<string,ReadonlyMap<number,FiniteSidewalkChart>>{
 const result=new Map<string,ReadonlyMap<number,FiniteSidewalkChart>>();
 for(const r of roads){
  if(r.pts.length<2||!r.pts.slice(0,-1).some((_,i)=>isFiniteGroundSidewalkEligible(r,i)))continue;
  const b=createRoadBoundaryPlan(r,junctions,landings),spans=new Map<number,FiniteSidewalkChart>();
  const w=sidewalkWidth(r);
  for(let i=0;i+1<r.pts.length;i++){
   if(!isFiniteGroundSidewalkEligible(r,i))continue;
   const span=b.span(i);if(!span)continue;
   const v=chart(span.quad);if(!v)continue;
   // Use the renderer's unextended inner edges and the actual offset
   // miter, not the chord-normal centerline rectangle. Evaluate road-level
   // grade (the raised curb is not another terrain stratum).
   const a=b.sections[i],d=b.sections[i+1];
   const la=sidewalkOuterPoint(a,true,w),lb=sidewalkOuterPoint(d,true,w),ra=sidewalkOuterPoint(a,false,w),rb=sidewalkOuterPoint(d,false,w);
   const left=chart([la,a.left,d.left,lb]),right=chart([a.right,ra,rb,d.right]);
   if(!left||!right)continue;
   spans.set(i,{vehicle:v.triangles,left,right,bounds:polygonBounds([...span.quad,la,lb,ra,rb])});
  }
  if(spans.size)result.set(r.road.id,spans);
 }
 return result;
}
/** Interpolate elevation on the actual plane.
 * No projected half-width or infinite extension is involved. */
function weights(tri:Triangle,p:CivilXZ):readonly [number,number,number]{
 const [a,b,c]=tri,det=(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
 if(Math.abs(det)<=EPS)throw Error('Degenerate sidewalk station chart');
 const u=((p.x-a.x)*(c.z-a.z)-(p.z-a.z)*(c.x-a.x))/det;
 const v=((b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x))/det;
 return [1-u-v,u,v];
}
function affine(tri:Triangle,p:CivilXZ,values:readonly number[]):number{
 const w=weights(tri,p);return w[0]*values[0]+w[1]*values[1]+w[2]*values[2];
}
/** Invert the emitter's actual linear cross-sections, not an affine
 * station on the diagonal. For a convex quad each section divides the
 * strip into two half-planes; a convex overlap reaches its extrema at
 * vertices. This remains true for skewed, changing-width miters. */
function station(q:RoadSurfaceQuad,p:CivilXZ):number{
 const side=(t:number)=>{
  const a={x:q[0].x+(q[3].x-q[0].x)*t,z:q[0].z+(q[3].z-q[0].z)*t};
  const b={x:q[1].x+(q[2].x-q[1].x)*t,z:q[1].z+(q[2].z-q[1].z)*t};
  return (b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
 };
 if(side(0)>=0)return 0;
 if(side(1)<=0)return 1;
 let lo=0,hi=1;
 // Bounded monotone half-plane search, to sub-nanometre precision for
 // the ordinary local segments. No extrapolation beyond endpoints.
 for(let i=0;i<48;i++){const mid=(lo+hi)/2;if(side(mid)<0)lo=mid;else hi=mid;}
 return (lo+hi)/2;
}
/** Preserve every finite compatible intersection. Boundary-only contact
 * leaves the sidewalk intact; positive overlap cuts just its station span.
 * Multiple disjoint cuts remain separate for the existing interval union. */
export function finiteSidewalkIntersections(a:FiniteSidewalkChart,b:Pick<FiniteSidewalkChart,'vehicle'>,left:boolean):FiniteSidewalkIntersection[]{
 const cuts:FiniteSidewalkIntersection[]=[],s=left?a.left:a.right;
 for(const t of s.triangles)for(const v of b.vehicle){
  const overlap=intersectCivilConvex(t,v);
  if(Math.abs(civilArea(overlap))<=EPS)continue;
  const vy=v.map(p=>p.y);
  let compatible=overlap;
  if(s.planar){
   // Compare affine planes only inside their actual finite intersection.
   const sy=t.map(p=>p.y);
   compatible=clipDividerCoreGrade(overlap,p=>affine(t,p,sy)-affine(v,p,vy));
  }else{
   // Any emitted subspan triangle has heights bounded by its start/end
   // grades. Retain the conservative cut if local grade ranges can meet.
   const ys=s.quad.map(p=>p.y),min=Math.min(...ys),max=Math.max(...ys);
   const heights=overlap.map(p=>affine(v,p,vy));
   if(!surfaceGradesMayMeet(min,max,Math.min(...heights),Math.max(...heights)))continue;
  }
  if(Math.abs(civilArea(compatible))<=EPS)continue;
  const stations=compatible.map(p=>station(s.quad,p));
  // Small numerical outward rounding preserves complete overlap coverage.
  // This is a dimensionless arithmetic tolerance, not a physical reserve.
  const lo=Math.max(0,Math.min(...stations)-1e-12),hi=Math.min(1,Math.max(...stations)+1e-12);
  if(hi>lo){
   // The polygon emitter preserves the full unsliced triangle plane, so
   // even a nonplanar quad can use the exact local compatible grade band.
   // Keep the conservative interval separately for legacy reservations.
   const ring=clipDividerCoreGrade(overlap,p=>affine(t,p,t.map(q=>q.y))-affine(v,p,vy));
   cuts.push({interval:[lo,hi],ring,quad:s.quad,vehicle:v});
  }
 }
 return cuts;
}

/** Compatibility view: preserve every original conservative station cut. */
export function finiteSidewalkCut(a:FiniteSidewalkChart,b:FiniteSidewalkChart,left:boolean):[number,number][]{
 return finiteSidewalkIntersections(a,b,left).map(c=>c.interval);
}

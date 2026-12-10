/**
 * File: src/planet/roadBuildingWidthFit.ts — provisional civil width reconciliation.
 * L3 pure construction policy; transient source-ring index and diagnostic
 * decisions only. Depends on buildingFootprintConflictIndex.ts,
 * roadDimensionPolicy.ts, roadProvisionalWidthEvidence.ts, roundaboutCurvePlan.ts, chunkCorridorTypes.ts (key),
 * worldRegistryTypes.ts. Consumer chunkCorridorTopology.ts.
 * Consumes distinct pre-mesh narrow passage and broad paired-width evidence.
 * Coordinates unique straight narrow-passage fits before building clearance;
 * explicit/grade-protected dimensions and prior broad context are retained.
 * Public createBuildingCorridorClearance; WGS84 degrees and local east/south
 * metres. No source mutation, building scaling, relocation, survey or IO.
 * Only unmeasured monotone straight source runs (any subdivision) without
 * explicit dimensions, protected grade/structure, incomplete source or
 * bridge/roundabout links are eligible. Preserve the existing 180m fit bound. Respect
 * minimum 3.2m provisional single passage, 0.12m end extension and 0.10m
 * building reserve. Reject unresolved conflicts rather than invent a fit.
 * Source building rings are evidence, not surveyed walls. Road curvature,
 * compound overlays, shared miter and junction conflicts remain unverified.
 * Tests building-corridor-clearance.ts, straight-corridor-clearance.ts;
 * knowledge recording-audit-register.md; CHANGELOG v0.1.100-alpha.
 * Status: uncommitted Milestone 1 candidate; curved/cross-way fit not implemented.
 */
import {fitPairedStraightWidths,type StraightWidthDecision} from './pairedStraightWidthFit.ts';
import {buildFootprintConflictIndex} from './buildingFootprintConflictIndex.ts';
import {permitsProvisionalGroundFit} from './roadProvisionalWidthEvidence.ts';
import {resolveRoadDimensions} from './roadDimensionPolicy.ts';
import {hasRoundaboutIdentity} from './roundaboutCurvePlan.ts';
import {quantizeCoordKey} from './chunkCorridorTypes.ts';
import type {NarcoChunkData,NarcoRoad} from '../world/worldRegistryTypes.ts';
type P={e:number;s:number};
export type BuildingConflictQuery=(ring:readonly P[],ownId:string)=>boolean;
export type BuildingRoadWidthDecision=StraightWidthDecision|{roadId:string;originalWidthM:number;widthM:number;reason:'provisional-clearance-fit'|'unresolved-minimum-clearance'};
const MIN_WIDTH=3.2,RESERVE=.1,END=.12;
const MIN_CHORD_M=.05,MAX_FIT_LENGTH_M=180,STRAIGHT_EPS_M=1e-6;
/** A single nested rectangle is valid only for a monotone straight run.
 * Check every intermediate vertex in physical metres, including the existing
 * minimum chord limit; never replace a bend or backtracking way with a chord.
 * Numerical tolerance absorbs projection rounding, not real curvature. */
function straightRun(points:readonly P[],roadId:string){
 if(points.some(p=>!Number.isFinite(p.e)||!Number.isFinite(p.s)))throw Error('Nonfinite road fit source '+roadId);
 if(points.length<2)return null;
 const a=points[0],b=points[points.length-1],len=Math.hypot(b.e-a.e,b.s-a.s);
 if(len<MIN_CHORD_M||len>MAX_FIT_LENGTH_M)return null;
 const ux=(b.e-a.e)/len,uz=(b.s-a.s)/len,nx=-uz,nz=ux;
 let previous=0;
 for(let i=1;i<points.length;i++){
  const p=points[i],dx=p.e-a.e,dz=p.s-a.s,station=dx*ux+dz*uz;
  if(Math.abs(dx*nx+dz*nz)>STRAIGHT_EPS_M||station-previous<MIN_CHORD_M||station>len+STRAIGHT_EPS_M)return null;
  previous=station;
 }
 return {a,b,ux,uz,nx,nz};
}
/** One lazily created ring index shared by road-fit and pedestrian queries. */
export function createBuildingCorridorClearance(chunk:NarcoChunkData,lat:number,lon:number,my:number,mx:number,pairedSinglePassages:ReadonlySet<string>=new Set(),pairedLegacyWidths:ReadonlySet<string>=new Set()){
 let index:BuildingConflictQuery|undefined;
 const conflicts:BuildingConflictQuery=(ring,id)=>{
  if(!chunk.buildings.length)return false;
  index??=buildFootprintConflictIndex(chunk.buildings,lat,lon,my,mx);
  return index(ring,id);
 };
 // Keep broad paired-width context in both resolution paths; never replace
 // the cumulative building-fit ground protection or subdivision policy.
 const pairedFit=fitPairedStraightWidths(chunk.roads,pairedSinglePassages,lat,lon,my,mx,MIN_WIDTH,
  r=>resolveRoadDimensions(r,pairedSinglePassages.has(r.id),pairedLegacyWidths.has(r.id)),quantizeCoordKey);
 const decisions:BuildingRoadWidthDecision[]=[...pairedFit.decisions];
 const protectedNodes=new Set<string>();
 // Preserve bridge connections and roundabout approach widths for the
 // existing exact landing/ring reconstruction contracts.
 for(const r of chunk.roads)if(r.bridge||hasRoundaboutIdentity(r))
  for(const [a,b] of r.coords)protectedNodes.add(quantizeCoordKey(a,b));
 const project=([a,b]:[number,number]):P=>({e:(b-lon)*mx,s:(lat-a)*my});
 const roadWidth=(road:NarcoRoad):number=>{
  const dim=resolveRoadDimensions(road,pairedSinglePassages.has(road.id),pairedLegacyWidths.has(road.id)),width=pairedFit.widths.get(road.id)??dim.widthM;
  if(!chunk.buildings.length||!permitsProvisionalGroundFit(road)||
   !['residential','unclassified','service'].includes(road.highway)||
   !['legacy-estimate','class-default'].includes(dim.basis)||
   road.lanes!==undefined||road.widthEvidence?.source==='osm_width'||
   road.coords.some(([a,b])=>protectedNodes.has(quantizeCoordKey(a,b)))||
   hasRoundaboutIdentity(road)||width<=MIN_WIDTH)return width;
  const run=straightRun(road.coords.map(project),road.id);
  if(!run)return width;
  const {a,b,ux,uz,nx,nz}=run;
  // Conservative finite straight ribbon, including renderer end extension.
  // Test the actual footprint ring, not a center or a building bounding box.
  const blocked=(w:number)=>{
   const h=w/2+RESERVE;
   const corner=(p:P,end:number,side:number):P=>({e:p.e+ux*end+nx*h*side,s:p.s+uz*end+nz*h*side});
   return conflicts([corner(a,-END,-1),corner(a,-END,1),corner(b,END,1),corner(b,END,-1)],'');
  };
  if(!blocked(width))return width;
  if(blocked(MIN_WIDTH)){
   // A minimum passage cannot be represented without changing a source.
   decisions.push({roadId:road.id,originalWidthM:width,widthM:width,reason:'unresolved-minimum-clearance'});
   return width;
  }
  // Nested rectangles make clearance monotonic. Round down to a centimetre
  // and retain the last independently clear width, never move the source.
  let lo=MIN_WIDTH,hi=width;
  for(let i=0;i<10;i++){const mid=(lo+hi)/2;if(blocked(mid))hi=mid;else lo=mid;}
  const fit=Math.max(MIN_WIDTH,Math.floor(lo*100)/100);
  decisions.push({roadId:road.id,originalWidthM:width,widthM:fit,reason:'provisional-clearance-fit'});
  return fit;
 };
 return {roadWidth,conflicts,decisions};
}

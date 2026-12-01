/**
 * File: src/planet/roadBuildingWidthFit.ts — provisional civil width reconciliation.
 * L3 pure construction policy; transient source-ring index and diagnostic
 * decisions only. Depends on buildingFootprintConflictIndex.ts,
 * roadDimensionPolicy.ts, roundaboutCurvePlan.ts, chunkCorridorTypes.ts (key),
 * worldRegistryTypes.ts. Consumer chunkCorridorTopology.ts.
 * v0.1.110 consumes pre-mesh paired single-passage width evidence.
 * Public createBuildingCorridorClearance; WGS84 degrees and local east/south
 * metres. No source mutation, building scaling, relocation, survey or IO.
 * Only unmeasured straight two-vertex local roads without explicit lanes,
 * bridge/roundabout links or locally reviewed width are eligible. Respect
 * minimum 3.2m provisional single passage, 0.12m end extension and 0.10m
 * building reserve. Reject unresolved conflicts rather than invent a fit.
 * Source building rings are evidence, not surveyed walls. Road curvature,
 * compound overlays, shared miter and junction conflicts remain unverified.
 * Tests building-corridor-clearance.ts; knowledge recording-audit-register.md;
 * CHANGELOG v0.1.100-alpha candidate.
 */
import {buildFootprintConflictIndex} from './buildingFootprintConflictIndex.ts';
import {resolveRoadDimensions} from './roadDimensionPolicy.ts';
import {hasRoundaboutIdentity} from './roundaboutCurvePlan.ts';
import {quantizeCoordKey} from './chunkCorridorTypes.ts';
import type {NarcoChunkData,NarcoRoad} from '../world/worldRegistryTypes.ts';
type P={e:number;s:number};
export type BuildingConflictQuery=(ring:readonly P[],ownId:string)=>boolean;
export type BuildingRoadWidthDecision={roadId:string;originalWidthM:number;widthM:number;reason:'provisional-clearance-fit'|'unresolved-minimum-clearance'};
const MIN_WIDTH=3.2,RESERVE=.1,END=.12;
/** One lazily created ring index shared by road-fit and pedestrian queries. */
export function createBuildingCorridorClearance(chunk:NarcoChunkData,lat:number,lon:number,my:number,mx:number,pairedSinglePassages:ReadonlySet<string>=new Set()){
 let index:BuildingConflictQuery|undefined;
 const conflicts:BuildingConflictQuery=(ring,id)=>{
  if(!chunk.buildings.length)return false;
  index??=buildFootprintConflictIndex(chunk.buildings,lat,lon,my,mx);
  return index(ring,id);
 };
 const decisions:BuildingRoadWidthDecision[]=[];
 const protectedNodes=new Set<string>();
 // Preserve bridge connections and roundabout approach widths for the
 // existing exact landing/ring reconstruction contracts.
 for(const r of chunk.roads)if(r.bridge||hasRoundaboutIdentity(r))
  for(const [a,b] of r.coords)protectedNodes.add(quantizeCoordKey(a,b));
 const project=([a,b]:[number,number]):P=>({e:(b-lon)*mx,s:(lat-a)*my});
 const roadWidth=(road:NarcoRoad):number=>{
  const dim=resolveRoadDimensions(road,pairedSinglePassages.has(road.id)),width=dim.widthM;
  if(!chunk.buildings.length||road.bridge||road.coords.length!==2||
   !['residential','unclassified','service'].includes(road.highway)||
   !['legacy-estimate','class-default'].includes(dim.basis)||
   road.lanes!==undefined||road.widthEvidence?.source==='osm_width'||
   road.coords.some(([a,b])=>protectedNodes.has(quantizeCoordKey(a,b)))||
   hasRoundaboutIdentity(road)||width<=MIN_WIDTH)return width;
  const a=project(road.coords[0]),b=project(road.coords[1]),len=Math.hypot(b.e-a.e,b.s-a.s);
  if(len<.05||len>180)return width;
  const ux=(b.e-a.e)/len,uz=(b.s-a.s)/len,nx=-uz,nz=ux;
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

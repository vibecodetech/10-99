/**
 * File: src/planet/civilCrossingSourceBinding.ts — native crossing/road identity.
 * L3 pure construction admission, no renderer, IO, collision or source mutation.
 * Depends on ../world/worldRegistryTypes.ts and civilSourceEvidence.ts (types).
 * Consumer civilCrossingMesh.ts; tests native-crossing-ladder.ts.
 * Public bindCivilCrossingRoads, CivilCrossingBinding. WGS84 degrees, SI metres.
 * Match complete ordered pedestrian way and vehicle node coordinates exactly;
 * no rounded proximity, no invented connectivity, no measured width claim.
 * Explicit non-ground ways and contradictory node identities are not admitted.
 * Type-estimate width is for paint only and cannot construct physical ramps.
 * Caller owns immutable native road inventory. Deterministic, bounded by input
 * roads/vertices; no independent geometry or persistence. Knowledge:
 * project_engineering_reference/artifacts/consolidated-repair-working.md.
 * Status: uncommitted candidate; native fixture, not browser acceptance.
 */
import type {CivilSourceEvidence,CivilSourceCoordinate} from '../world/civilSourceEvidence.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
export type CivilCrossingBinding={roadIds:ReadonlySet<string>;estimateWidthM:number|null};
const pedestrians=new Set(['footway','path','pedestrian','steps','cycleway']);
const ground=(r:NarcoRoad)=>!r.bridge&&(!r.sourceTags?.tunnel||r.sourceTags.tunnel==='no')&&
 (!r.sourceTags?.layer||r.sourceTags.layer==='0')&&r.sourceTags?.location!=='underground'&&r.sourceTags?.indoor!=='yes';
const same=(a:CivilSourceCoordinate|null,b:CivilSourceCoordinate|null)=>a!==null&&b!==null&&a[0]===b[0]&&a[1]===b[1];
/** Admit exact association only; same node ID with different coordinates is
 * a contradictory native inventory, not a nearby interchangeable point. */
export function bindCivilCrossingRoads(source:CivilSourceEvidence,roads:readonly NarcoRoad[]):CivilCrossingBinding{
 const roadIds=new Set<string>();let estimateWidthM:number|null=null;
 if(source.sourceType!=='way'||source.geometryKind!=='line'||source.coordinates.some(p=>p===null))return {roadIds,estimateWidthM};
 const refs=new Map<string,CivilSourceCoordinate>();
 for(const [i,id] of source.nodeRefs.entries()){
  const p=source.coordinates[i];if(!p||refs.has(id))return {roadIds,estimateWidthM};refs.set(id,p);
 }
 // Complete pedestrian source matching binds the explicit class estimate.
 for(const road of roads){
  if(!ground(road)||road.sourceGeometryComplete!==true||road.sourceNodeIds?.length!==road.coords.length)continue;
  if(road.id===source.id){
   const samePath=road.highway==='footway'&&road.sourceTags?.footway==='crossing'&&road.coords.length===source.coordinates.length&&
    road.sourceNodeIds.every((id,i)=>id===source.nodeRefs[i]&&same(road.coords[i],source.coordinates[i]));
   if(samePath&&road.widthEvidence?.source==='type_estimate'&&Number.isFinite(road.width)&&road.width>0&&road.width<=10)estimateWidthM=road.width;
   continue;
  }
  if(pedestrians.has(road.highway)||road.highway==='track'||road.highway==='runway'||road.highway==='taxiway')continue;
  // At least one shared source node belongs to this ground carriageway.
  for(const [i,id] of road.sourceNodeIds.entries()){
   const p=refs.get(id);if(!p)continue;
   if(!same(p,road.coords[i]))throw Error('Conflicting native crossing node '+id);
   roadIds.add(road.id);
  }
 }
 return {roadIds,estimateWidthM:roadIds.size?estimateWidthM:null};
}

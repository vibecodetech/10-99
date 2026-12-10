/** File: src/vehicle/parkedVehicleLaneSlots.ts — sparse certified lane spawn candidates.
 * L3 deterministic numeric planning; no mesh, registration, player or persistence.
 * Depends on canonical roadBoundaryPlan and source-direction policy. Consumer
 * future vehicle fleet registry. Return candidates only after whole-footprint
 * clearance callback accepts the vehicle, door and departure envelope.
 * Requires complete stable road source, certified full segment and >=2 lanes.
 * Uses rightmost travel lane by default; traffic-hand configuration is explicit.
 * No claims about legal parking, terrain, collision or vehicle availability.
 * Tests parked-vehicle-lane-slots.ts. Uncommitted candidate. */
import {createRoadBoundaryPlan} from '../planet/roadBoundaryPlan.ts';
import {broadSourceDirection} from '../planet/roadProvisionalWidthEvidence.ts';
import type {ResolvedRoadCorridor} from '../planet/chunkCorridorTypes.ts';
import type {FootprintContext} from '../planet/medianRoadFootprint.ts';
import type {RoadSurfacePoint as P} from '../planet/roadSurfaceTriangles.ts';
export type ParkedVehicleKind='sedan'|'suv'|'pickup'|'dump-truck';
export const PARKED_VEHICLE_DIMENSIONS=Object.freeze({sedan:Object.freeze({length:4.7,width:1.85}),suv:Object.freeze({length:4.9,width:2.0}),pickup:Object.freeze({length:5.7,width:2.05}),'dump-truck':Object.freeze({length:8.8,width:2.55})});
export type ParkedVehicleSlot={id:string;roadId:string;kind:ParkedVehicleKind;center:P;headingRad:number;footprint:P[];stationM:number;laneCount:number};
const kinds:readonly ParkedVehicleKind[]=['sedan','sedan','suv','pickup','sedan','dump-truck'];
const SPACING=90,END_CLEAR=12,SAFETY=.15;
function hash(s:string):number{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
/** Only whole finite spans qualify. Caller must independently validate actual
 * emitted support, other vehicles, doors, restrictions and exit/departure. */
export function planParkedVehicleLaneSlots(r:ResolvedRoadCorridor,c:FootprintContext,accept:(slot:ParkedVehicleSlot)=>boolean,trafficSide:'right'|'left'='right'):ParkedVehicleSlot[]{
 const profile=r.medianLaneProfile,dir=broadSourceDirection(r.road);
 if(!profile||dir===null||r.road.sourceGeometryComplete===false||r.isFootway||r.road.bridge||r.roundabout||r.pts.length<2)return [];
 const p=createRoadBoundaryPlan(r,c.junctions,c.landings),starts=[0];
 for(let i=0;i+1<r.pts.length;i++)starts.push(starts[i]+Math.hypot(r.pts[i+1].e-r.pts[i].e,r.pts[i+1].s-r.pts[i].s));
 const total=starts.at(-1)!,out:ParkedVehicleSlot[]=[];if(!Number.isFinite(total)||total<END_CLEAR*2)return out;
 // Sorted stations bound each query to the local footprint and junction guard.
 // No quadratic full-road scan for each sparse candidate.
 const lower=(value:number)=>{let lo=0,hi=starts.length;while(lo<hi){const mid=(lo+hi)>>>1;if(starts[mid]<value)lo=mid+1;else hi=mid;}return lo;};
 const segmentAt=(value:number)=>Math.max(0,Math.min(starts.length-2,lower(value)-1));
 const key=r.road.id,offset=END_CLEAR+hash(key)%Math.floor(SPACING/2);
 let work=0;const charge=()=>{if(++work>2_000_000)throw Error('Parked vehicle lane planning budget exceeded');};
 for(let k=0;offset+k*SPACING<=total-END_CLEAR;k++){
  const station=offset+k*SPACING,kind=kinds[hash(key+':'+k)%kinds.length],d=PARKED_VEHICLE_DIMENSIONS[kind],halfLength=d.length/2+SAFETY,halfWidth=d.width/2+SAFETY;
  charge();const i=segmentAt(station);
  const n=profile.laneCounts[i];if(n<2||r.segIsCulvert[i]||r.segInRoundaboutZone[i])continue;
  // Entire footprint must remain on certified contiguous sections. For this
  // initial candidate permit only a straight, constant-width multi-span run.
  const span=p.span(i);if(!span)continue;
  const lo=station-halfLength,hi=station+halfLength;let valid=true;
  for(let j=segmentAt(lo);j+1<starts.length&&starts[j]<hi;j++){charge();if(starts[j+1]<=lo)continue;
   const s=p.span(j);if(!s||profile.laneCounts[j]!==n||r.segIsCulvert[j]||r.segInRoundaboutZone[j]||Math.abs(s.ux*span.uz-s.uz*span.ux)>1e-7||s.ux*span.ux+s.uz*span.uz<.999999||[j,j+1].some(t=>Math.abs(p.sections[t].scale-1)>1e-7||Math.abs((p.sections[t].halfW??r.halfW)-(p.sections[i].halfW??r.halfW))>1e-7)){valid=false;break;}
  }
  for(let j=lower(station-END_CLEAR);j<starts.length&&starts[j]<station+END_CLEAR;j++){
   charge();const v=r.pts[j],node=c.junctions.get(v.key);if(c.landings.has(v.key)||!!node&&(node.count>1||!!node.continuation||!!node.throughSection||node.insideRoundabout)){valid=false;break;}
  }
  if(!valid)continue;
  const width=2*(p.sections[i].halfW??r.halfW);if(width/n<2*halfWidth)continue;
  const a=p.sections[i],b=p.sections[i+1],t=(station-starts[i])/span.len;
  if([a,b].some(s=>Math.abs(s.scale-1)>1e-7))continue;
  const f=(dir===1)===(trafficSide==='right')?1-.5/n:.5/n;
  const mix=(a:P,b:P,t:number):P=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
  const center=mix(mix(a.left,b.left,t),mix(a.right,b.right,t),f),ux=span.ux*dir,uz=span.uz*dir;
  const corner=(along:number,across:number):P=>({x:center.x+ux*along-uz*across,y:center.y,z:center.z+uz*along+ux*across});
  const slot={id:'parked:'+key+':'+k,roadId:key,kind,center,headingRad:Math.atan2(ux,-uz),footprint:[corner(-halfLength,-halfWidth),corner(-halfLength,halfWidth),corner(halfLength,halfWidth),corner(halfLength,-halfWidth)],stationM:station,laneCount:n};
  if(accept(slot))out.push(slot);
 }
 return out;
}

/**
 * File: src/planet/chunkPhysicalOccupancy.ts — active chunk foliage occupancy.
 * L3 pure query, no IO, render allocation, lifetime or persistence. Depends on
 * nativeGroundClearance.ts (type), reconstructionCorrections.ts,
 * subsurfaceWaterwayPolicy.ts, worldRegistryTypes.ts. Consumer narcoChunk3dManager.ts.
 * Public isChunkPointOccupied, ChunkOccupancyInput. WGS84 degrees, local
 * metric conversion supplied by caller; radius values preserve previous
 * procedural foliage clearance behavior, not measured construction widths.
 * Reviewed native ground uses actual triangle footprints rather than obsolete
 * raw road widths. Exclude source-proven subsurface waterways from surface occupancy.
 * Deterministic; no geographic survey, elevation support or physical collision.
 * Tests civil-native-occupancy.ts; knowledge notes/continuation.md. Staged.
 */
import {isSubsurfaceWaterway} from '../world/subsurfaceWaterwayPolicy.ts';
import {reconstructWaterway} from '../world/reconstructionCorrections.ts';
import type {NarcoWaterway} from '../world/worldRegistryTypes.ts';
import type {NativeGroundClearance} from './nativeGroundClearance.ts';
type Linear={width?:number;coords:readonly (readonly [number,number])[]};
export type ChunkOccupancyInput={
 data:{bounds:{minLat:number;maxLat:number;minLon:number;maxLon:number};roads:readonly Linear[];waterways:readonly NarcoWaterway[]};
 anchorLat:number;anchorLon:number;metersPerLat:number;metersPerLon:number;
 buildingClear:NativeGroundClearance;nativeGroundClear?:NativeGroundClearance;
};
/** Preserve the legacy finite segment test, including zero-length ways.
 * Use source widths only when native physical ground is not active. */
function hits(lines:readonly Linear[],lat:number,lon:number,my:number,mx:number,half:(line:Linear)=>number):boolean{
 for(const line of lines){
  const h=half(line);
  for(let i=0;i+1<line.coords.length;i++){
   const a=line.coords[i],b=line.coords[i+1];
   const ax=(a[1]-lon)*mx,ay=(a[0]-lat)*my,bx=(b[1]-lon)*mx,by=(b[0]-lat)*my;
   const dx=bx-ax,dy=by-ay,lenSq=dx*dx+dy*dy;
   const t=lenSq>1e-4?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/lenSq)):0;
   if(Math.hypot(ax+t*dx,ay+t*dy)<=h)return true;
  }
 }
 return false;
}
export function isChunkPointOccupied(entry:ChunkOccupancyInput,lat:number,lon:number,my:number,mx:number):boolean{
 if(![lat,lon,my,mx,entry.anchorLat,entry.anchorLon,entry.metersPerLat,entry.metersPerLon].every(Number.isFinite)||my<=0||mx<=0||entry.metersPerLat<=0||entry.metersPerLon<=0)throw Error('Invalid chunk occupancy metric');
 const b=entry.data.bounds;
 // Preserve the old six-metre neighboring roof/crown envelope.
 if(lat<b.minLat-6/my||lat>b.maxLat+6/my||lon<b.minLon-6/mx||lon>b.maxLon+6/mx)return false;
 const x=(lon-entry.anchorLon)*entry.metersPerLon,z=-(lat-entry.anchorLat)*entry.metersPerLat;
 if(!entry.buildingClear(x,z,5.4))return true;
 if(entry.nativeGroundClear){
  if(!entry.nativeGroundClear(x,z,2.4))return true;
 }else if(hits(entry.data.roads,lat,lon,my,mx,r=>Math.max(3.5,(r.width||6)*.5)+2.4))return true;
 return hits(entry.data.waterways.filter(w=>!isSubsurfaceWaterway(reconstructWaterway(w))),lat,lon,my,mx,w=>Math.max(3,(w.width||10)*.5)+1.5);
}

/**
 * src/planet/canalCopingSupport.ts — L3 support for actual coping tops.
 * appendCopingSupport projects the exact ./channelBankProfile.ts quad via
 * ./roadSurfaceTriangles.ts and ./chunkCorridorTypes.ts into caller-owned
 * ./worldCollisionSystem.ts strips. Consumer ./chunkChannelGeometry.ts.
 * WGS84 degrees, local east/up/south and ASL metres. Deterministic append.
 * No spawn, side-wall physics, new pavement or assumed terminal closure.
 * Invalid metrics throw. Implemented R233. See tests/canal-bank-seams.ts,
 * tests/canal-player.ts, r233-audit.md and CHANGELOG.md.
 */
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from './worldCollisionSystem.ts';
import {createRoadSurfaceProjector,type RoadSurfaceQuad} from './roadSurfaceTriangles.ts';

export function appendCopingSupport(seg:ResolvedWaterwaySegment,top:RoadSurfaceQuad,width:number,
 strips:SurfaceStripCollider[],my:number,mx:number){
 if(!(my>0&&mx>0&&Number.isFinite(my+mx)))throw RangeError('Invalid canal coping metric');
 // Use the mesh diagonal and inverse chart used by physical deck tops.
 const project=createRoadSurfaceProjector(seg.a.lat+seg.a.s/my,seg.a.lon-seg.a.e/mx,my,mx);
 const triangles=project(...top);
 const [[a,b,c],[,,d]]=triangles;
 // Strip metadata is for lookup. Only actual triangle interiors bear weight.
 strips.push({lat1:(a[0]+b[0])/2,lon1:(a[1]+b[1])/2,lat2:(c[0]+d[0])/2,lon2:(c[1]+d[1])/2,
  halfWidthM:width/2,startElevM:(a[2]+b[2])/2,endElevM:(c[2]+d[2])/2,
  kind:'sidewalk',roadName:'Canal coping',roadWidthM:width,triangles,excludeFromSpawn:true});
}

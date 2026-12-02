/**
 * File: src/planet/buildingGroundWindows.ts — genuine ground-floor fenestration.
 * L3 geometry; caller owns buffers. Depends on buildingInteriorShell.ts types,
 * chunkGeometryUtils.ts, chunkBuildingSurfaces.ts, ../constants.ts and collision types.
 * Consumers chunkBuildingBuilder.ts, buildingInteriorShell.ts, tests/building-openings.ts.
 * Public planGroundWindows and emitWindowAssembly. Local east/up/south metres, WGS84 ASL.
 * Deterministic; no IO. Openings reserve jambs, lintel, sill and door clearance;
 * glass and frames are physical, not opaque texture painted on masonry.
 * buildingAperture.ts supplies the exact reserved door interval.
 * Fixed glazing only; inferred placement, no source-survey or breakage/sash mechanic.
 * Eligible upper storeys reuse this same physical opening emitter; other
 * upper solid proxies remain explicitly incomplete. tests/building-two-storeys.ts. Knowledge world-reconstruction.md;
 * CHANGELOG.md v0.1.17-alpha. Status experimental, CI/owner acceptance pending.
 */
import {doorInterval} from './buildingAperture.ts';
import type {InteriorPoint,InteriorShell} from './buildingInteriorShell.ts';
import type {BarrierSegmentCollider} from './worldCollisionSystem.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import {pushWindowQuad} from './chunkBuildingSurfaces.ts';
import {pushColoredBox,type PosNormUvBuf,type PosNormUvColBuf} from './chunkGeometryUtils.ts';

export type GroundWindow={start:number;end:number;low:number;high:number};
export function planGroundWindows(len:number,s:InteriorShell,index:number,wide:boolean,maxCount=12):GroundWindow[]{
 const count=Math.min(maxCount,Math.floor((len-1.1)/(wide?3.1:3.5)));
 const height=s.ceilingY-s.floorY;
 // A real slab consumes part of the nominal storey height; the aperture
 // still fits a clear room of at least 2.40 m without crossing its ceiling.
 if(count<1||height<2.40-1e-8)return [];
 const width=wide?1.52:1.16,h=Math.min(wide?1.5:1.28,height-.95-.32);
 if(h<.6)return [];
 const low=s.floorY+.95,high=low+h,result:GroundWindow[]=[];
 for(let i=0;i<count;i++){
  const mid=.55+(i+.5)/count*(len-1.1),start=mid-width/2,end=mid+width/2;
  // Retain genuine structural masonry at corners and between the door/windows.
  if(start<.25||end>len-.25)continue;
  if(index===s.entryEdge){const d=doorInterval(len,s.doorWidth,s.doorCenterM);if(!d)throw Error('Invalid glazing door aperture');if(end>d.start-.25&&start<d.end+.25)continue;}
  result.push({start,end,low,high});
 }
 return result;
}

/** Fit fixed transparent pane and physical perimeter frame into an actual hole.
 * The collision pane covers the complete opening, including the thin frame. */
export function emitWindowAssembly(glass:PosNormUvBuf,trim:PosNormUvColBuf,barriers:BarrierSegmentCollider[],
 s:InteriorShell,a:InteriorPoint,ux:number,uz:number,w:GroundWindow):void{
 const e0=a.e+ux*w.start,z0=a.s+uz*w.start,e1=a.e+ux*w.end,z1=a.s+uz*w.end;
 const width=w.end-w.start,height=w.high-w.low,mid=(w.start+w.end)/2,y=(w.low+w.high)/2;
 pushWindowQuad(glass,e0,w.low,z0,e1,w.low,z1,e1,w.high,z1,e0,w.high,z0);
 const frame=(along:number,cy:number,fw:number,fh:number)=>{
  pushColoredBox(trim,a.e+ux*along,cy,a.s+uz*along,-uz,ux,fw,fh,.20,.76,.76,.72);
 };
 // Frames remain within the aperture; never cover the pane with a solid facade.
 frame(w.start+.035,y,.07,height);frame(w.end-.035,y,.07,height);
 frame(mid,w.low+.035,width,.07);frame(mid,w.high-.035,width,.07);
 frame(mid,y,.045,height);
 const curve=(e:number,z:number)=>(e*e+z*z)/(2*WGS84_MEAN_RADIUS);
 barriers.push({lat1:s.lat-z0/s.my,lon1:s.lon+e0/s.mx,lat2:s.lat-z1/s.my,lon2:s.lon+e1/s.mx,
  baseElevM:w.low+curve(e0,z0),endBaseElevM:w.low+curve(e1,z1),topElevM:w.high+curve(e0,z0),
  endTopElevM:w.high+curve(e1,z1),thicknessM:.08,kind:'building_wall'});
}

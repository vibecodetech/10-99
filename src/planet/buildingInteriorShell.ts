/**
 * File: src/planet/buildingInteriorShell.ts
 * Purpose: construct a provisional ground-floor shell for any eligible building.
 * Tests: tests/reality-first.ts; consumer buildingEntryPolicy.ts; CHANGELOG.md (0.1.14-alpha).
 * Responsibilities: finite wall panels, genuine doorway gap, floor/ceiling triangulation,
 * matching wall barriers and floor support. Non-responsibilities: room layout, elevators,
 * stairs, door interaction, surveyed interior, upper-floor navigation.
 * Layer L3; caller owns geometry buffers and collision arrays.
 * Depends on three, chunkGeometryUtils.ts, chunkBuildingSurfaces.ts, worldCollisionSystem.ts,
 * pedestrianDeckSupport.ts, ../constants.ts. Consumer: chunkBuildingBuilder.ts.
 * Public: createInteriorShell, emitInteriorWallEdge, emitInteriorFloorAndCeiling.
 * Units: local east/up/south metres, WGS84 degrees, ASL. Deterministic; no IO.
 * Invariants: walls and barriers share finite endpoints; no volume collider in accessible
 * floor. Optional ceiling suppression delegates to buildingTwoStoreys.ts only for a validated
 * plan; its slab and opening replace the ceiling. No invented real room layout.
 * Ground apertures accept buildingGroundWindows.ts plan; leaf and pane collision owned by respective assemblies.
 * Tests: tests/building-openings.ts; CHANGELOG.md v0.1.17-alpha.
 * v0.1.26: physical 0.15 m ground slab; underside meets foundation skirt top.
 * buildingRoomPartitions.ts reuses wall emitter with actual doorway/leaf. Tests
 * building-room-partitions.ts. Limits: inferred shell/entrance; terrain and
 * doorway approach require owner validation. No runtime access controls.
 * Tests: tests/hotel-crossings.ts; knowledge world-reconstruction.md; CHANGELOG.md.
 * Status: experimental, not accepted.
 */
import {ShapeUtils,Vector2} from 'three';
import {pushColoredBox,type PosNormUvColBuf} from './chunkGeometryUtils.ts';
import {pushColoredTri} from './chunkBuildingSurfaces.ts';
import type {BarrierSegmentCollider,SurfaceStripCollider} from './worldCollisionSystem.ts';
import type {DeckTriangle,DeckVertex} from './pedestrianDeckSupport.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import type {GroundWindow} from './buildingGroundWindows.ts';
export type InteriorPoint={e:number;s:number};
export type InteriorShell={entryEdge:number;doorWidth:number;doorHeight:number;floorY:number;ceilingY:number;lat:number;lon:number;my:number;mx:number;name:string};
const THICKNESS=.18,GROUND_SLAB=.15;
/** Gate the pilot on an adequate edge and real headroom; never remove solid collision
 * from an unusable shell. The doorway is a provisional engineering placement. */
export function createInteriorShell(ring:readonly InteriorPoint[],entryEdge:number,floorY:number,ceilingY:number,lat:number,lon:number,my:number,mx:number,name:string,doorWidth=2,doorHeight=2.35):InteriorShell|null{
 const a=ring[entryEdge],b=ring[(entryEdge+1)%ring.length];
 // A non-finite or undersized opening cannot replace solid collision safely.
 if(!a||!b||!Number.isFinite(doorWidth)||!Number.isFinite(doorHeight)||doorWidth<.95||doorHeight<2.05||Math.hypot(b.e-a.e,b.s-a.s)<doorWidth+1.2||ceilingY-floorY<Math.max(2.65,doorHeight+.25)-1e-8)return null;
 return {entryEdge,doorWidth,doorHeight,floorY,ceilingY,lat,lon,my,mx,name};
}
function geo(s:InteriorShell,e:number,y:number,z:number):DeckVertex{
 return [s.lat-z/s.my,s.lon+e/s.mx,y+(e*e+z*z)/(2*WGS84_MEAN_RADIUS)];
}
/** Ground wall boxes are centered on the perimeter. Door jambs terminate at
 * the same endpoints as the finite collision barriers. Lintel is physical but
 * above walking height; upper mass remains separately solid. */
export function emitInteriorWallEdge(buf:PosNormUvColBuf,barriers:BarrierSegmentCollider[],s:InteriorShell,a:InteriorPoint,b:InteriorPoint,index:number,rgb:readonly[number,number,number],windows:readonly GroundWindow[]=[]):void{
 const dx=b.e-a.e,dz=b.s-a.s,len=Math.hypot(dx,dz);if(len<.05)return;
 const ux=dx/len,uz=dz/len,nx=-uz,nz=ux;
 const emit=(start:number,end:number,low:number,high:number)=>{
   if(end-start<.01||high-low<.01)return;
   const mid=(start+end)/2;
   pushColoredBox(buf,a.e+ux*mid,(low+high)/2,a.s+uz*mid,nx,nz,end-start,high-low,THICKNESS,...rgb);
   const p=geo(s,a.e+ux*start,low,a.s+uz*start),q=geo(s,a.e+ux*end,low,a.s+uz*end);
   barriers.push({lat1:p[0],lon1:p[1],lat2:q[0],lon2:q[1],baseElevM:p[2],endBaseElevM:q[2],
    topElevM:p[2]+high-low,endTopElevM:q[2]+high-low,thicknessM:THICKNESS,kind:'building_wall'});
 };
 // Decompose wall into non-overlapping jambs, sills and lintels. The window
 // assembly owns the physical glass; the door runtime owns the movable leaf.
 const apertures=[...windows];
 if(index===s.entryEdge){const start=(len-s.doorWidth)/2;apertures.push({start,end:start+s.doorWidth,low:s.floorY,high:s.floorY+s.doorHeight});}
 apertures.sort((a,b)=>a.start-b.start);
 let cursor=0;
 for(const opening of apertures){
  if(opening.start<cursor-1e-7||opening.end>len+1e-7||opening.high>s.ceilingY+1e-7)throw Error('Invalid overlapping facade aperture');
  emit(cursor,opening.start,s.floorY-.15,s.ceilingY);
  emit(opening.start,opening.end,s.floorY-.15,opening.low);
  emit(opening.start,opening.end,opening.high,s.ceilingY);
  cursor=opening.end;
 }
 emit(cursor,len,s.floorY-.15,s.ceilingY);
}
/** Same triangulation feeds visible floor and physical support. Ceiling faces down,
 * preserving a real enclosed space without a phantom full-footprint ground collider. */
export function emitInteriorFloorAndCeiling(floor:PosNormUvColBuf,ceiling:PosNormUvColBuf,strips:SurfaceStripCollider[],ring:readonly InteriorPoint[],s:InteriorShell,emitCeiling=true):void{
 const indices=ShapeUtils.triangulateShape(ring.map(p=>new Vector2(p.e,p.s)),[]);
 if(!indices.length)throw Error('Interior polygon triangulation failed');
 const triangles:DeckTriangle[]=[];
 const emit=(buf:PosNormUvColBuf,a:InteriorPoint,b:InteriorPoint,c:InteriorPoint,y:number,rgb:readonly[number,number,number])=>{
   const [r,g,v]=rgb;pushColoredTri(buf,a.e,y,a.s,a.e*.4,a.s*.4,r,g,v,b.e,y,b.s,b.e*.4,b.s*.4,r,g,v,c.e,y,c.s,c.e*.4,c.s*.4,r,g,v);
 };
 for(const [i,j,k] of indices){
   const a=ring[i];let b=ring[j],c=ring[k];
   if((b.e-a.e)*(c.s-a.s)-(b.s-a.s)*(c.e-a.e)>0)[b,c]=[c,b];
   emit(floor,a,b,c,s.floorY,[.68,.64,.58]);
   // Real ground slab underside aligns with the foundation skirt top and
   // the base of exterior wall panels. The floor remains at foundation top.
   emit(floor,a,c,b,s.floorY-GROUND_SLAB,[.49,.47,.44]);
   // A multi-storey slab owns the lower ceiling; never cover its stair void.
   if(emitCeiling)emit(ceiling,a,c,b,s.ceilingY,[.85,.83,.78]);
   triangles.push([geo(s,a.e,s.floorY,a.s),geo(s,b.e,s.floorY,b.s),geo(s,c.e,s.floorY,c.s)]);
 }
 // Close the slab perimeter, including the entrance threshold. Its top is
 // unchanged and the visible underside matches the physical slab thickness.
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],dx=b.e-a.e,dz=b.s-a.s,len=Math.hypot(dx,dz);
  if(len<.01)continue;
  pushColoredBox(floor,(a.e+b.e)/2,s.floorY-GROUND_SLAB/2,(a.s+b.s)/2,-dz/len,dx/len,len,GROUND_SLAB,.02,.49,.47,.44);
 }
 const p=triangles[0][0],q=triangles[0][1];
 strips.push({lat1:p[0],lon1:p[1],lat2:q[0],lon2:q[1],halfWidthM:0,startElevM:p[2],endElevM:q[2],kind:'building_floor',roadName:s.name+' ground floor (provisional)',roadWidthM:0,triangles,solidThicknessM:GROUND_SLAB});
}

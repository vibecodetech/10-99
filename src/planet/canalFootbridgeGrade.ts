/**
 * src/planet/canalFootbridgeGrade.ts — connected open-channel pedestrian deck grade.
 * L3 construction. prepareCanalFootbridge writes only caller-owned SpanPoint deck
 * values on admission. No IO, land edits, stair inference or surveyed clearance.
 * Inputs from chunkBridgeProfile.ts, chunkCorridorTypes.ts via chunkBridgeBuilder.ts.
 * Consumer chunkPedestrianBridge.ts. Local east/south and ASL metres, WGS84 keys.
 * Deterministic finite crossing and exact approach rule. Ambiguous sites retain
 * existing clearance. Invalid connected heights throw before station writes.
 * R231 implemented, provisional. tests/canal-footbridge.ts, r231-audit.md, CHANGELOG.md.
 */
import type {SpanPoint} from './chunkBridgeProfile.ts';
import type {BridgeBuildContext} from './chunkBridgeBuilder.ts';
import {quantizeCoordKey} from './chunkCorridorTypes.ts';

type Point=Pick<SpanPoint,'e'|'s'>;
type Context=Pick<BridgeBuildContext,'waterwaySegments'|'approaches'>;

// Require a finite transverse intersection interior to the bridge. A road or
// channel vertex can be shared by two segments, so include segment endpoints.
function crosses(points:readonly SpanPoint[],a:Point,b:Point,channel:boolean):boolean{
 const dx=b.e-a.e,dz=b.s-a.s;
 const side=(p:Point)=>dx*(p.s-a.s)-dz*(p.e-a.e);
 // An approach touching a bank or following its axis does not cross the channel.
 if(channel&&side(points[0])*side(points[points.length-1])>=0)return false;
 for(let i=1;i<points.length;i++){
  const p=points[i-1],q=points[i],rx=q.e-p.e,rz=q.s-p.s;
  const det=rx*dz-rz*dx;
  // Reject parallel lines before division, including zero-length source spans.
  if(Math.abs(det)<=1e-10*Math.hypot(dx,dz)*Math.hypot(rx,rz))continue;
  const x=a.e-p.e,z=a.s-p.s,t=(x*dz-z*dx)/det,u=(x*rz-z*rx)/det;
  if(t< -1e-9||t>1+1e-9||u< -1e-9||u>1+1e-9)continue;
  // A street ending at a landing does not pass beneath the bridge.
  if((i===1&&t<=1e-9)||(i===points.length-1&&t>=1-1e-9))continue;
  return true;
 }
 return false;
}

export function prepareCanalFootbridge(points:SpanPoint[],ctx:Context):boolean{
 if(points.length<2||!ctx.approaches||!ctx.waterwaySegments)return false;
 // The resolved open axis is evidence. A nearby bank, covered drain or
 // natural river alone cannot justify changing highway clearance.
 if(!ctx.waterwaySegments.some(w=>(w.kind==='canal'||w.kind==='drain')&&!w.drainCover&&
   crosses(points,w.a,w.b,true)))return false;
 const first=points[0],last=points[points.length-1];
 const start=quantizeCoordKey(first.lat,first.lon),end=quantizeCoordKey(last.lat,last.lon);
 let low=-Infinity,high=-Infinity;
 for(const path of ctx.approaches){
  // Keep elevated separation for a mixed highway and channel crossing.
  if(!path.isFootway){
   for(let i=1;i<path.pts.length;i++){
    if(crosses(points,path.pts[i-1],path.pts[i],false))return false;
   }
   continue;
  }
  // Use exact connected pedestrian surfaces. The nearest street fallback
  // in vehicle abutment lookup can select a different bank or carriageway.
  for(const p of path.pts){
   if(p.key!==start&&p.key!==end)continue;
   const h=p.rawElev+path.layerY;
   if(!Number.isFinite(h))throw RangeError('Invalid footbridge landing '+p.key);
   if(p.key===start)low=Math.max(low,h);
   if(p.key===end)high=Math.max(high,h);
  }
 }
 // Incomplete topology must not silently flatten a real elevated crossing.
 if(!Number.isFinite(low)||!Number.isFinite(high))return false;
 if(!(last.arcM>0&&Number.isFinite(last.arcM)))throw RangeError('Invalid footbridge run');
 // A chord gives the smallest possible peak slope between fixed endpoints.
 // Keep real height differences, never move an approach to enforce a grade.
 for(const p of points){
  p.deckAsl=p===last?high:low+(high-low)*(p.arcM/last.arcM);
  p.deckY=p.deckAsl-p.curveDrop;
 }
 return true;
}

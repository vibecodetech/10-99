/**
 * v0.1.102 clearance uses actual production divider candidates.
 * File: src/planet/sidewalkCornerPlan.ts — finite, tangent sidewalk returns.
 * L3 pure construction planning; transient trims/sections owned by caller.
 * Depends on chunkCorridorTypes.ts, arcTessellation.ts, roadSurfaceAppearance.ts,
 * northFrontLanding.ts, roadMiterSection.ts, albertStreetEvidence.ts, worldRegistryTypes.ts.
 * Width-taper spans cannot authorize constant-width analytical corner returns;
 * obstacle reach includes their actual shared endpoint cross-section.
 * Consumer chunkRoadBuilder.ts and sidewalkCornerGeometry.ts.
 * Public planSidewalkCorners, CornerPlan, CornerPlans. Local east/up/south m,
 * WGS84 degrees for archived obstacle bounds. Deterministic, no IO.
 * Scope: shared exact mapped nodes, 85–95 degree adjacent rays, straight
 * finite legs, compatible grade, equal sidewalk width, all incident roads
 * and junction owned locally. Provisional 2m road-facing fillet radius.
 * Never relax actual crossing/path cuts or trim if a viable return is absent.
 * Reject water, bridge, measured apron, roundabout, other road, median and
 * building bounds in the conservative envelope. No general polygon union,
 * surveyed corner radius, curb ramps, terrain foundation or prop clearance.
 * v0.1.70 optional road-facing apron from actual sharp edge intersection;
 * <=1cm grade disagreement and expanded obstacle envelope. Consumer junctionCornerApron.ts.
 * Tests sidewalk-corner-returns.ts, junction-corner-apron.ts; world-reconstruction.md;
 * CHANGELOG v0.1.69. Candidate, Cloudflare/owner validation pending.
 */
import {pointToSegmentDist2D,type ResolvedChunkCorridor,type ResolvedRoadCorridor,type CorridorVertex} from './chunkCorridorTypes.ts';
import {arcSegmentCount} from './arcTessellation.ts';
import {roadSurfaceFinish} from './roadSurfaceAppearance.ts';
import {roadSharedSection} from './roadMiterSection.ts';
import {NORTH_FRONT_BEFORE,NORTH_FRONT_AFTER} from './northFrontLanding.ts';
import {isAlbertContinuousApron} from '../world/albertStreetEvidence.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
import type {RoadSurfacePoint} from './roadSurfaceTriangles.ts';
type Leg={r:ResolvedRoadCorridor;index:number;start:boolean;p:CorridorVertex;q:CorridorVertex;ux:number;uz:number;len:number;angle:number};
type Section={inner:RoadSurfacePoint;outer:RoadSurfacePoint};
export type CornerApron={nodeKey:string;sharp:RoadSurfacePoint;finishes:readonly [ReturnType<typeof roadSurfaceFinish>,ReturnType<typeof roadSurfaceFinish>];radiusM:number};
export type CornerPlan={key:string;sections:Section[];left:boolean;width:number;apron?:CornerApron};
export type CornerPlans={corners:CornerPlan[];trim:(roadId:string,index:number,start:boolean,left:boolean,fallback:number)=>number};
const R=2,STEP=.16;
const key=(id:string,i:number,start:boolean,left:boolean)=>JSON.stringify([id,i,start,left]);
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const sw=(l:Leg)=>l.r.isMajor?1.55:1.15;
/** Preserve the existing reach except where a real taper expands it. */
function obstacleReach(l:Leg,c:ResolvedChunkCorridor):number{
 const sidewalk=l.r.isFootway?0:sw(l),base=Math.max(l.r.halfW,l.r.medianLaneProfile?.halfWidths[l.index]??0,l.r.medianLaneProfile?.halfWidths[l.index+1]??0)+sidewalk;
 return Math.max(base,...[l.p,l.q].map(p=>{const s=roadSharedSection(c.junctions.get(p.key),l.r.road.id);return s?.halfW===undefined?base:(s.halfW+sidewalk)*s.scale;}));
}
const dist=(x:number,z:number,a:CorridorVertex,b:CorridorVertex)=>pointToSegmentDist2D(x,z,a.e,a.s,b.e,b.s).dist;
function legAt(r:ResolvedRoadCorridor,i:number,start:boolean):Leg|null{
 const p=r.pts[start?i:i+1],q=r.pts[start?i+1:i],len=Math.hypot(q.e-p.e,q.s-p.s);
 if(len<.05)return null;
 const ux=(q.e-p.e)/len,uz=(q.s-p.s)/len;
 return {r,index:i,start,p,q,ux,uz,len,angle:Math.atan2(uz,ux)};
}
/** Check both actual road miter stations. Straight neighbors guarantee that
 * the analytical tangent sections equal the builder's existing cross-sections. */
function straight(l:Leg,c:ResolvedChunkCorridor):boolean{
 const {r,index,start,ux,uz}=l;
 for(const j of [index,index+1]){
  const p=r.pts[j];
  const node=c.junctions.get(p.key);
  if(c.bridgeAbutments.has(p.key)||node?.continuation||roadSharedSection(node,r.road.id)?.halfW!==undefined||Math.abs((r.medianLaneProfile?.halfWidths[j]??r.halfW)-r.halfW)>1e-7)return false;
  if(j===0||j===r.pts.length-1)continue;
  const a=r.pts[j-1],b=r.pts[j+1],dx=b.e-p.e,dz=b.s-p.s,ex=p.e-a.e,ez=p.s-a.s;
  const la=Math.hypot(dx,dz),lb=Math.hypot(ex,ez);
  if(la<.05||lb<.05||(dx*ex+dz*ez)/(la*lb)<1-1e-10)return false;
  // Also reject a coincident U-turn or incompatible direction.
  if(Math.abs((dx*ux+dz*uz)/la)<1-1e-10)return false;
 }
 return !(r.pts.length>=4&&Math.hypot(r.pts[0].e-r.pts.at(-1)!.e,r.pts[0].s-r.pts.at(-1)!.s)<2.2);
}
function eligible(l:Leg,c:ResolvedChunkCorridor,left:boolean,t:number):boolean{
 const {r,index,start,p,q,len}=l;
 if(r.isFootway||r.road.bridge||r.roundabout||r.segInRoundaboutZone[index]||r.segIsCulvert[index]||
    p.overCanal||q.overCanal||roadSurfaceFinish(r.road)==='unpaved'||isAlbertContinuousApron(r.road)||
    [NORTH_FRONT_BEFORE,NORTH_FRONT_AFTER].includes(r.road.id)||!straight(l,c))return false;
 if((c.junctions.get(q.key)?.count??1)>=2||Math.abs(q.y-p.y)/len>.04)return false;
 if((left?r.leftEdgeMode[index]:r.rightEdgeMode[index])!=='sidewalk')return false;
 const cuts=left?r.leftSidewalkBreaks[index]:r.rightSidewalkBreaks[index];
 const oldTrim=Math.min(len*.42,(c.junctions.get(p.key)?.maxHalfW??r.halfW)*.95);
 if(t<oldTrim||t<.1||t>len-.15)return false;
 const u=start?t/len:1-t/len;
 // Keep a positive actual sidewalk on the far side of the tangent. Refuse
 // any cut at the seam or within the newly occupied corner-side interval
 // unless the cut is the ordinary shared-junction exclusion near the node.
 return !cuts.some(([a,b])=>start?(b>u-1e-7&&a<u+.15/len):(a<u+1e-7&&b>u-.15/len));
}
export function planSidewalkCorners(c:ResolvedChunkCorridor,chunk:NarcoChunkData,lat:number,lon:number,my:number,mx:number,
 ownsRoad:(id:string)=>boolean,ownsJunction:(key:string)=>boolean):CornerPlans{
 const corners:CornerPlan[]=[],trims=new Map<string,number>(),nodes=new Map<string,Leg[]>(),segments:Leg[]=[];
 // Index actual incident rays once, retaining nonqualifying legs in the
 // angular ordering so no return can jump over a third road.
 for(const r of c.roads)for(let i=0;i+1<r.pts.length;i++){
  const a=legAt(r,i,true),b=legAt(r,i,false);if(!a||!b)continue;
  segments.push(a);
  if(r.isFootway)continue;
  for(const l of [a,b])if((c.junctions.get(l.p.key)?.count??1)>=2){
   const list=nodes.get(l.p.key)??[];list.push(l);nodes.set(l.p.key,list);
  }
 }
 // Conservative raw building/bridge bounds; exact building reconstruction
 // is a separate subsystem. Bounding rejection is intentionally one-sided.
 const boxes=chunk.buildings.filter(b=>b.footprint.length>=3).map(b=>{
  const xs=b.footprint.map(p=>(p[1]-lon)*mx),zs=b.footprint.map(p=>(lat-p[0])*my);
  return {minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
 });
 for(const [nodeKey,legs] of nodes){
  const node=c.junctions.get(nodeKey)!;
  if(node.insideRoundabout||c.bridgeAbutments.has(nodeKey)||!ownsJunction(nodeKey)||legs.length<2||legs.length>4||
     legs.some(l=>!ownsRoad(l.r.road.id)||Math.hypot(l.p.e-node.e,l.p.s-node.s)>1e-5))continue;
  legs.sort((a,b)=>a.angle-b.angle);
  for(let i=0;i<legs.length;i++){
   const a=legs[i],b=legs[(i+1)%legs.length];
   if(a.r.road.id===b.r.road.id||sw(a)!==sw(b))continue;
   const theta=(b.angle-a.angle+2*Math.PI)%(2*Math.PI);
   if(theta<85*Math.PI/180||theta>95*Math.PI/180)continue;
   // Offset both road edges into the adjacent land sector. The circle center
   // is their intersection, so the inner arc is tangent to both actual edges.
   const na={x:-a.uz,z:a.ux},nb={x:b.uz,z:-b.ux},d=na.x*nb.z-na.z*nb.x;
   const ha=a.r.halfW+R,hb=b.r.halfW+R;
   const x=(ha*nb.z-hb*na.z)/d,z=(na.x*hb-nb.x*ha)/d;
   const ta=x*a.ux+z*a.uz,tb=x*b.ux+z*b.uz;
   const leftA=!a.start,leftB=b.start;
   if(!eligible(a,c,leftA,ta)||!eligible(b,c,leftB,tb))continue;
   const ya=mix(a.p.y,a.q.y,ta/a.len)+a.r.layerY,yb=mix(b.p.y,b.q.y,tb/b.len)+b.r.layerY;
   if(Math.abs(ya-yb)>.08||Math.abs(a.p.y+a.r.layerY-b.p.y-b.r.layerY)>.02)continue;
   const cx=node.e+x,cz=node.s+z,pad=R+.05;
   // Intersection of the two actual road-edge lines, before the radius
   // offset. The small road apron lies between this point and the inner arc.
   const sx=(a.r.halfW*nb.z-b.r.halfW*na.z)/d,sz=(na.x*b.r.halfW-nb.x*a.r.halfW)/d;
   const sa=sx*a.ux+sz*a.uz,sb=sx*b.ux+sz*b.uz;
   const syA=mix(a.p.y,a.q.y,sa/a.len)+a.r.layerY,syB=mix(b.p.y,b.q.y,sb/b.len)+b.r.layerY;
   // Larger obstacle envelope covers both the curb arc and its road-facing
   // wedge. Do not change existing curb admission when the apron is unsafe.
   const apronPad=Math.max(pad,Math.hypot(x-sx,z-sz)+.05);
   // Conservative finite envelope rejection: no unknown obstacles can be
   // covered by a return. Existing participating ribbons alone are exempt.
   if(segments.some(s=>!((s.r===a.r&&s.index===a.index)||(s.r===b.r&&s.index===b.index))&&
      dist(cx,cz,s.p,s.q)<pad+obstacleReach(s,c)))continue;
   if(c.waterwaySegments.some(w=>pointToSegmentDist2D(cx,cz,w.a.e,w.a.s,w.b.e,w.b.s).dist<pad+w.halfW+1))continue;
   if((c.dividerCandidates??[]).some(m=>pointToSegmentDist2D(cx,cz,m.ax,m.az,m.bx,m.bz).dist<pad+m.widthM/2))continue;
   if(c.roundabouts.some(r=>Math.hypot(cx-r.info.cx,cz-r.info.cz)<pad+r.outerRadiusM))continue;
   if(c.measuredPavements?.some(p=>Math.min(...p.ring.map(v=>v.x))<=cx+pad&&Math.max(...p.ring.map(v=>v.x))>=cx-pad&&Math.min(...p.ring.map(v=>v.z))<=cz+pad&&Math.max(...p.ring.map(v=>v.z))>=cz-pad))continue;
   if(boxes.some(q=>q.minX<=cx+pad&&q.maxX>=cx-pad&&q.minZ<=cz+pad&&q.maxZ>=cz-pad))continue;
   if(chunk.roads.some(r=>r.bridge&&r.coords.some((p,j)=>j>0&&pointToSegmentDist2D(cx,cz,(r.coords[j-1][1]-lon)*mx,(lat-r.coords[j-1][0])*my,(p[1]-lon)*mx,(lat-p[0])*my).dist<pad+r.width/2+2)))continue;
   const ka=key(a.r.road.id,a.index,a.start,leftA),kb=key(b.r.road.id,b.index,b.start,leftB);
   if(trims.has(ka)||trims.has(kb))continue;
   const sweep=Math.PI-theta,count=arcSegmentCount(R,sweep,.005,12,128),angle=Math.atan2(-na.z,-na.x),width=sw(a);
   const sections:Section[]=Array.from({length:count+1},(_,j)=>{
    const t=j/count,rad=angle-sweep*t,ux=Math.cos(rad),uz=Math.sin(rad),y=mix(ya,yb,t);
    return {inner:{x:cx+R*ux,y,z:cz+R*uz},outer:{x:cx+(R-width)*ux,y:y+STEP,z:cz+(R-width)*uz}};
   });
   // Use exact algebraic tangent endpoints, not rounded angle reconstruction.
   sections[0]={inner:{x:a.p.e+a.ux*ta+na.x*a.r.halfW,y:ya,z:a.p.s+a.uz*ta+na.z*a.r.halfW},outer:{x:a.p.e+a.ux*ta+na.x*(a.r.halfW+width),y:ya+STEP,z:a.p.s+a.uz*ta+na.z*(a.r.halfW+width)}};
   sections[count]={inner:{x:b.p.e+b.ux*tb+nb.x*b.r.halfW,y:yb,z:b.p.s+b.uz*tb+nb.z*b.r.halfW},outer:{x:b.p.e+b.ux*tb+nb.x*(b.r.halfW+width),y:yb+STEP,z:b.p.s+b.uz*tb+nb.z*(b.r.halfW+width)}};
   // Additional conservative apron guard. Existing emitted road and sidewalk
   // triangles are clipped separately by the mesh emitter; other features
   // must clear the full sector envelope, not merely the original arc.
   const apronSafe=sa>=0&&sa<=ta&&sb>=0&&sb<=tb&&Math.abs(syA-syB)<=.01&&
    !c.waterwaySegments.some(w=>pointToSegmentDist2D(cx,cz,w.a.e,w.a.s,w.b.e,w.b.s).dist<apronPad+w.halfW+1)&&
    !(c.dividerCandidates??[]).some(m=>pointToSegmentDist2D(cx,cz,m.ax,m.az,m.bx,m.bz).dist<apronPad+m.widthM/2)&&
    !c.roundabouts.some(r=>Math.hypot(cx-r.info.cx,cz-r.info.cz)<apronPad+r.outerRadiusM)&&
    !c.measuredPavements?.some(p=>Math.min(...p.ring.map(v=>v.x))<=cx+apronPad&&Math.max(...p.ring.map(v=>v.x))>=cx-apronPad&&Math.min(...p.ring.map(v=>v.z))<=cz+apronPad&&Math.max(...p.ring.map(v=>v.z))>=cz-apronPad)&&
    !boxes.some(q=>q.minX<=cx+apronPad&&q.maxX>=cx-apronPad&&q.minZ<=cz+apronPad&&q.maxZ>=cz-apronPad)&&
    !chunk.roads.some(r=>r.bridge&&r.coords.some((p,j)=>j>0&&pointToSegmentDist2D(cx,cz,(r.coords[j-1][1]-lon)*mx,(lat-r.coords[j-1][0])*my,(p[1]-lon)*mx,(lat-p[0])*my).dist<apronPad+r.width/2+2));
   const apron:CornerApron|undefined=apronSafe?{nodeKey,sharp:{x:node.e+sx,y:(syA+syB)/2,z:node.s+sz},finishes:[roadSurfaceFinish(a.r.road),roadSurfaceFinish(b.r.road)],radiusM:Math.hypot(x,z)+apronPad}:undefined;
   trims.set(ka,ta);trims.set(kb,tb);corners.push({key:nodeKey+'_'+i,sections,left:true,width,apron});
  }
 }
 return {corners,trim:(id,i,start,left,fallback)=>trims.get(key(id,i,start,left))??fallback};
}

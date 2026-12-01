/**
 * File: src/planet/medianEndCaps.ts — exposed median ends and rounded solid mesh.
 * L3 geometry; owns no data/terrain, caller owns buffer and collider list.
 * Depends on chunkCorridorTypes.ts, chunkGeometryUtils.ts, roadSurfaceTriangles.ts,
 * pedestrianDeckSupport.ts, ribbonBoundaryJoin.ts, arcTessellation.ts. Consumers chunkCorridorTopology.ts/chunkMedianGeometry.ts.
 * Local metres; deterministic. Rounded caps remain inside original strip extent,
 * follow grade, and emit exact top triangles. v0.1.60 ribbonBoundaryJoin.ts
 * supplies shared cross-sections at unambiguous coincident same-owner joins.
 * No survey or full curved island union. Tests median-boundary-continuity.ts,
 * ribbon-boundary-join.ts.
 * v0.1.61: adaptive 5mm horizontal cap chord error; grass terminates inside its
 * own extent when the neighboring median has no grass. Tests adaptive-median-caps.ts.
 * v0.1.63 medianStationJoin.ts reconciles conservative envelopes at an exact
 * source station; only uncut, unambiguous matching endpoints qualify.
 * Tests median-station-continuity.ts. Knowledge world-reconstruction.md;
 * v0.1.67 medianSpanLengthPolicy.ts culls isolated short spans after joins;
 * reject consumed grass inset. Tests short-median-continuity.ts.
 * v0.1.68 medianTaperProfile.ts provides owner-frame variable lateral width;
 * tests narrow-median-taper.ts; CHANGELOG v0.1.68.
 * v0.1.83 cap lengths follow each local endpoint width, not maximum profile width.
 * v0.1.91 polygon emitter triangulates the full outline rather than a center fan.
 * v0.1.90 medianPolygonMesh.ts subtracts actual road/core polygons after
 * constructing the finite outline, sharing concrete and turf topology.
 * v0.1.89 medianWayContinuation.ts verifies opposing source-ID seams using
 * existing vehicle continuation nodes; cut endpoints remain excluded.
 * v0.1.99 distinguish turf ownership from a narrowed shared concrete section;
 * both wide endpoint profiles can share a narrower inset seam without caps.
 * Tests median-turf-seams.ts. v0.1.98 prune dangling short source components to a fixed point before
 * assigning exposed caps; no seam may refer to an omitted neighbor.
 * v0.1.95 query source-coordinate buckets for directed owner-ID changes;
 * exact mapped continuation, reciprocal uniqueness and common section required.
 * v0.1.87 corroborated widening divider ends use at most 0.45m longitudinal
 * rounding rather than shrinking broad terminals into long elliptical wedges.
 */
import {emitClippedMedianPolygon} from './medianPolygonMesh.ts';
import {medianOwnerStationKey,medianContinuationVerifier} from './medianWayContinuation.ts';
import {medianWidthAt} from './medianTaperProfile.ts';
import {canEmitMedianSpan} from './medianSpanLengthPolicy.ts';
import {medianStationKey,planMedianStationJoin} from './medianStationJoin.ts';
import {arcSegmentCount} from './arcTessellation.ts';
import {planRibbonBoundaryJoin,ribbonJoinEdge,type RibbonBoundaryJoin} from './ribbonBoundaryJoin.ts';
import {pushQuadUV,type PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {MedianStripSpec,JunctionNodeInfo} from './chunkCorridorTypes.ts';
import type {RoadSurfacePoint,createRoadSurfaceProjector} from './roadSurfaceTriangles.ts';
import type {DeckTriangle} from './pedestrianDeckSupport.ts';
export function markExposedMedianEnds(medians:MedianStripSpec[],junctions?:ReadonlyMap<string,JunctionNodeInfo>):MedianStripSpec[]{
 const verifies=junctions?medianContinuationVerifier(junctions):undefined;
 type Endpoint={m:MedianStripSpec;x:number;z:number;end:boolean};
 const grid=new Map<string,Endpoint[]>();
 const stations=new Map<string,Endpoint[]>();
 const sourceGrid=new Map<string,Endpoint[]>();
 const key=(x:number,z:number)=>Math.floor(x/.5)+'_'+Math.floor(z/.5);
 const endpoints:Endpoint[]=[];
 for(const m of medians)for(const end of [false,true]){
  const x=end?m.bx:m.ax,z=end?m.bz:m.az,k=key(x,z),bucket=grid.get(k)??[],p={m,x,z,end};
  bucket.push(p);grid.set(k,bucket);endpoints.push(p);
  const st=end?m.endStation:m.startStation;
  if(st){
   const k=verifies?medianOwnerStationKey(m,st):medianStationKey(m,st),list=stations.get(k)??[];list.push(p);stations.set(k,list);
   // The owning carriageway station, not the independently offset median
   // center, is the stable coordinate at a mapped way split.
   if(verifies){const sk=key(st.e,st.s),bucket=sourceGrid.get(sk)??[];bucket.push(p);sourceGrid.set(sk,bucket);}
  }
 }
 const eligible=(p:Endpoint):Endpoint[]=>{
  // Provenanced spans must agree on the exact station, including the
  // opposing way and lateral side. Legacy fixtures keep the old 2mm gate.
  const st=p.end?p.m.endStation:p.m.startStation;
  if(st){
   const candidates=new Set(stations.get(verifies?medianOwnerStationKey(p.m,st):medianStationKey(p.m,st))??[]);
   // Source coordinates only discover candidates; the verifier authorizes
   // a join. Neighbor buckets handle exact stations on a cell boundary.
   if(verifies)for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const q of sourceGrid.get(key(st.e+dx*.5,st.s+dz*.5))??[]){
    if(q.m.roadId!==p.m.roadId)candidates.add(q);
   }
   return [...candidates].filter(q=>{
    const other=q.end?q.m.endStation:q.m.startStation;
    if(q.m===p.m||q.end===p.end||!other)return false;
    // Always verify in end -> start order, including reciprocal checks.
    return !verifies||(p.end?verifies(p.m,st,q.m,other):verifies(q.m,other,p.m,st));
   });
  }
  // A clipped tapered endpoint is not an archival legacy seam.
  if(p.m.taper)return [];
  const found:Endpoint[]=[];
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const q of grid.get(key(p.x+dx*.5,p.z+dz*.5))??[]){
   // Never connect across different road ownership or a finite clipped gap.
   if(!q.m.taper&&!(q.end?q.m.endStation:q.m.startStation)&&q.m!==p.m&&q.m.roadId===p.m.roadId&&q.m.roadName===p.m.roadName&&q.end!==p.end&&Math.hypot(q.x-p.x,q.z-p.z)<=.002)found.push(q);
  }return [...new Set(found)];
 };
 const starts=new Map<MedianStripSpec,RibbonBoundaryJoin>(),ends=new Map<MedianStripSpec,RibbonBoundaryJoin>();
 const asEnd=(p:Endpoint)=>({x:p.x,z:p.z,y:p.end?p.m.yEnd:p.m.yStart,ux:p.m.bx-p.m.ax,uz:p.m.bz-p.m.az,widthM:p.m.widthM});
 for(const p of endpoints){
  if(!p.end)continue;
  const options=eligible(p);if(options.length!==1)continue;
  const q=options[0];if(eligible(q).length!==1)continue;
  // Both segments use the very same join object, regardless of emit order.
  const verified=Boolean(verifies&&p.m.endStation&&q.m.startStation&&verifies(p.m,p.m.endStation,q.m,q.m.startStation));
  const join=p.m.endStation?planMedianStationJoin(p.m,q.m,verified,verified&&p.m.roadId!==q.m.roadId):planRibbonBoundaryJoin(asEnd(p),asEnd(q));
  if(join){ends.set(p.m,join);starts.set(q.m,join);}
 }
 // Remove short components that cannot satisfy their required joins.
 // A queue propagates lost seams to neighbors in linear graph work; a
 // rejected micro span must not leave an open cap on its surviving neighbor.
 const owners=new Map<RibbonBoundaryJoin,{m:MedianStripSpec;end:boolean}[]>();
 for(const [map,end] of [[starts,false],[ends,true]] as const)for(const [m,j] of map){
  const list=owners.get(j)??[];list.push({m,end});owners.set(j,list);
 }
 const valid=(m:MedianStripSpec)=>canEmitMedianSpan({...m,startJoin:starts.get(m),endJoin:ends.get(m)});
 const queue=medians.filter(m=>!valid(m)),removed=new Set<MedianStripSpec>();
 for(let i=0;i<queue.length;i++){
  const m=queue[i];if(removed.has(m)||valid(m))continue;
  removed.add(m);
  for(const map of [starts,ends]){const j=map.get(m);if(!j)continue;
   for(const p of owners.get(j)??[]){
    (p.end?ends:starts).delete(p.m);
    if(p.m!==m&&!removed.has(p.m)&&!valid(p.m))queue.push(p.m);
   }
   owners.delete(j);
  }
 }
 // A narrow common concrete section does not imply either neighboring
 // span is bare. Classify turf from both actual endpoint profiles, and
 // require a positive inset width. The shared result is reciprocal.
 const turfJoins=new Set<RibbonBoundaryJoin>();
 for(const [join,pair] of owners){
  if(pair.length===2&&join.widthM>.42&&pair.every(p=>!removed.has(p.m)&&medianWidthAt(p.m,p.end?1:0)>=1.65))turfJoins.add(join);
 }
 return medians.filter(m=>!removed.has(m)).map(m=>{
  const startJoin=starts.get(m),endJoin=ends.get(m);
  return {...m,startJoin,endJoin,startTurfJoin:!!startJoin&&turfJoins.has(startJoin),endTurfJoin:!!endJoin&&turfJoins.has(endJoin),roundStart:!startJoin,roundEnd:!endJoin};
 });
}
export function emitRoundedMedian(buf:PosNormUvBuf,m:MedianStripSpec,width:number,offset:number,height:number,project:ReturnType<typeof createRoadSurfaceProjector>):DeckTriangle[]{
 const len=Math.hypot(m.bx-m.ax,m.bz-m.az),ux=(m.bx-m.ax)/len,uz=(m.bz-m.az)/len,nx=-uz,nz=ux;
 const r=width/2,inset=(m.widthM-width)/2;
 // Tapered concrete and turf share the same owner frame. Its normal differs
 // from the skewed centerline normal; retain its exact lateral frame.
 const lateralNx=m.taper?.nx??nx,lateralNz=m.taper?.nz??nz;
 const radiusAt=(t:number)=>Math.max(0,medianWidthAt(m,t/len)/2-inset);
 // A narrower neighboring median may share concrete but have no grass.
 // Terminate the inset independently rather than omitting its exposed wall.
 const roundStart=!!m.roundStart||(inset>0&&!!m.startJoin&&!(m.startTurfJoin??(m.startJoin.widthM>=1.65)));
 const roundEnd=!!m.roundEnd||(inset>0&&!!m.endJoin&&!(m.endTurfJoin??(m.endJoin.widthM>=1.65)));
 const start=roundStart?inset:0,end=roundEnd?len-inset:len;
 // A short grass remnant may be fully consumed by its two end insets.
 if(end-start<=1e-6)return [];
 // A narrow nose must not inherit the broad end's longitudinal radius.
 const capLimit=m.wideningDivider ? .45 : Infinity;
 const capStart=Math.min(radiusAt(start),(end-start)/2,capLimit),capEnd=Math.min(radiusAt(end),(end-start)/2,capLimit);
 const pieces=arcSegmentCount(Math.max(r,capStart,capEnd),Math.PI,.005,12,128);
 // Parametric half-ellipse scales lateral width inside the finite taper.
 const p=(t:number,l:number):RoadSurfacePoint=>{
  const lateral=m.taper?l/r*radiusAt(t):l;
  return {x:m.ax+ux*t+lateralNx*lateral,z:m.az+uz*t+lateralNz*lateral,y:m.yStart+(m.yEnd-m.yStart)*t/len+offset+height/2};
 };
 const ring:RoadSurfacePoint[]=[];
 // Inward half-ellipses; no end extends outside the original finite strip.
 if(roundStart){for(let i=0;i<=pieces;i++){const a=Math.PI*i/pieces;ring.push(p(start+capStart-capStart*Math.sin(a),r*Math.cos(a)));}}
 else if(m.startJoin)ring.push(ribbonJoinEdge(m.startJoin,1,inset,offset+height/2),ribbonJoinEdge(m.startJoin,-1,inset,offset+height/2));
 else ring.push(p(start,r),p(start,-r));
 // Store the actual edge index: an adaptive start cap changes ring length.
 const endEdge=ring.length;
 if(roundEnd){for(let i=0;i<=pieces;i++){const a=Math.PI*i/pieces;ring.push(p(end-capEnd+capEnd*Math.sin(a),-r*Math.cos(a)));}}
 else if(m.endJoin)ring.push(ribbonJoinEdge(m.endJoin,-1,inset,offset+height/2),ribbonJoinEdge(m.endJoin,1,inset,offset+height/2));
 else ring.push(p(end,-r),p(end,r));
 const center=p((start+end)/2,0),triangles:DeckTriangle[]=[];
 if(m.polygonClips?.length){
  // The actual joined edges are exempt from perimeter walls, not clipping.
  const internal:(readonly[RoadSurfacePoint,RoadSurfacePoint])[]=[];
  if(!roundStart&&m.startJoin)internal.push([ring[0],ring[1]]);
  if(!roundEnd&&m.endJoin)internal.push([ring[endEdge],ring[endEdge+1]]);
  return emitClippedMedianPolygon(buf,ring,m.polygonClips,inset,height,internal,project);
 }
 for(let i=0;i<ring.length;i++){
  let a=ring[i],b=ring[(i+1)%ring.length];
  if(Math.hypot(a.x-b.x,a.z-b.z)<1e-8)continue;
  // Orient top triangles upward; normals follow actual longitudinal grade.
  if((a.z-center.z)*(b.x-center.x)-(a.x-center.x)*(b.z-center.z)<0)[a,b]=[b,a];
  const nx=(a.y-center.y)*(b.z-center.z)-(a.z-center.z)*(b.y-center.y);
  const ny=(a.z-center.z)*(b.x-center.x)-(a.x-center.x)*(b.z-center.z);
  const nz=(a.x-center.x)*(b.y-center.y)-(a.y-center.y)*(b.x-center.x),n=Math.hypot(nx,ny,nz);
  if(n<1e-9)continue;
  for(const q of [center,a,b]){buf.pos.push(q.x,q.y,q.z);buf.norm.push(nx/n,ny/n,nz/n);buf.uv.push(q.x/8,q.z/8);}
  triangles.push(project(center,a,b,b)[0]);
  // Omit buried internal end walls where the two visible ribbons meet.
  const internal=(i===0&&!roundStart&&!!m.startJoin)||(i===endEdge&&!roundEnd&&!!m.endJoin);
  if(!internal)pushQuadUV(buf,a.x,a.y-height,a.z,a.x,a.y,a.z,b.x,b.y,b.z,b.x,b.y-height,b.z);
 }
 return triangles;
}

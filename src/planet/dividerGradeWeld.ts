/**
 * File: src/planet/dividerGradeWeld.ts — continuous divider grade interfaces.
 * L3 pure finite geometry; transient boundary subdivisions and shared heights.
 * Depends on finiteBoundsIndex.ts, finitePolygonDifference.ts,
 * dividerFaceContact.ts, medianPolygonBudget.ts, dividerAreaPlan.ts (type),
 * roadSurfaceTriangles.ts (type). Consumers dividerAreaPlan.ts, dividerAreaLayerMesh.ts and dividerTurfPlan.ts.
 * Public compatibleReservationGrade, weldDividerFaces, faceCenter, faceHeightAt.
 * Local east/up/south metres; deterministic, no IO/source/terrain mutation.
 * Actual shared carriageway ownership permits the existing 35cm grade band;
 * unrelated faces retain 3cm. Caller requires positive-length contact.
 * Split finite compatible shared edges; only locally edge-connected incident
 * planes define one common height. Distant component connectivity is not
 * local height evidence. No gap filling, surveyed crossfall or relocation.
 * Convex centroid fan retains every boundary subdivision. Incompatible
 * multi-height contact or impossible height query fails explicitly.
 * v0.1.114 uses metre-space edge projection for numerical contact witnesses;
 * thin faces no longer depend on a dimensionless barycentric tolerance.
 * Uncommitted: preserve tiny finite original edges after sidewalk clipping;
 * do not collapse a positive-area residual at the weld tolerance.
 * v0.1.115 shares finite contact membership with dividerFaceContact.ts.
 * Tests divider-local-weld.ts and divider-area-reconstruction.ts; knowledge core-dependencies.md,
 * recording-audit-register.md; CHANGELOG v0.1.112 candidate.
 */
import {FiniteBoundsIndex} from './finiteBoundsIndex.ts';
import {dividerContactPoints,pointInFiniteDividerFace} from './dividerFaceContact.ts';
import {type XZ} from './finitePolygonDifference.ts';
import type {MedianPolygonBudget} from './medianPolygonBudget.ts';
import type {DividerFace} from './dividerAreaPlan.ts';
import type {RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';
type HeightAt=(f:DividerFace,p:XZ)=>number;
const EPS=1e-6;
const cross=(a:XZ,b:XZ,p:XZ)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
/** Shared physical reservation cells are not separate elevated islands. */
export function compatibleReservationGrade(a:DividerFace,b:DividerFace,points:readonly XZ[],heightAt:HeightAt):boolean{
 const shared=a.source.dividerBoundaryOwners?.some(id=>b.source.dividerBoundaryOwners?.includes(id))??false;
 const tolerance=shared?.35:.03;
 return points.length>0&&points.every(p=>Math.abs(heightAt(a,p)-heightAt(b,p))<=tolerance);
}
/** Split only at actual finite contact points on this original edge. */
function splitEdge(a:P,b:P,points:readonly XZ[]):XZ[]{
 const dx=b.x-a.x,dz=b.z-a.z,ls=dx*dx+dz*dz;
 // A short but finite source edge can bound a narrow positive-area
 // residual. Do not discard its original vertex at the weld tolerance.
 if(ls<EPS*EPS)return [{x:a.x,z:a.z}];
 const len=Math.sqrt(ls),ts=[0];
 for(const p of points){
  const t=((p.x-a.x)*dx+(p.z-a.z)*dz)/ls;
  if(t>EPS/len&&t<1-EPS/len&&Math.abs(cross(a,b,p))/len<=EPS)ts.push(t);
 }
 const out:XZ[]=[];let prior=-Infinity;
 for(const t of ts.sort((u,v)=>u-v))if((t-prior)*len>EPS){out.push({x:a.x+dx*t,z:a.z+dz*t});prior=t;}
 return out;
}
/** Store actual compatible positive-length contacts once per spatial pair.
 * A global component can loop around a point or a separate grade layer. Its
 * membership alone does not establish a weld at every coincident vertex. */
function localGradeContacts(group:readonly DividerFace[],index:FiniteBoundsIndex<DividerFace>,heightAt:HeightAt,budget:MedianPolygonBudget){
 const ordinal=new Map(group.map((f,i)=>[f,i]));
 const contacts=new Map(group.map(f=>[f,[] as XZ[]])),links=new Map(group.map(f=>[f,new Set<DividerFace>()]));
 for(const f of group){
  const near=index.query({minX:f.minX-EPS,maxX:f.maxX+EPS,minZ:f.minZ-EPS,maxZ:f.maxZ+EPS});
  budget.charge(near.length);
  for(const q of near){
   if(ordinal.get(q)!>=ordinal.get(f)!)continue;
   // Use the component planner's existing positive-length threshold.
   budget.charge(f.ring.length*q.ring.length);
   const contact=dividerContactPoints(f.ring,q.ring);
   // Retain all finite subdivision witnesses, including point-only contacts,
   // so a T-junction never loses a vertex needed by another incident face.
   contacts.get(f)!.push(...contact);contacts.get(q)!.push(...contact);
   if(contact.length<2||!contact.some(p=>Math.hypot(p.x-contact[0].x,p.z-contact[0].z)>1e-7))continue;
   if(!compatibleReservationGrade(f,q,contact,heightAt))continue;
   links.get(f)!.add(q);links.get(q)!.add(f);
  }
 }
 return {contacts,links};
}
/** Weld only through compatible contacts incident to this actual vertex.
 * All members of a local connected set use the same source heights; a
 * remote path through the component cannot bridge an incompatible point. */
export function weldDividerFaces(group:readonly DividerFace[],heightAt:HeightAt,budget:MedianPolygonBudget):DividerFace[]{
 if(group.length<2)return [...group];
 const index=new FiniteBoundsIndex(group),{contacts,links}=localGradeContacts(group,index,heightAt,budget);
 return group.map(f=>{
  const near=index.query({minX:f.minX-EPS,maxX:f.maxX+EPS,minZ:f.minZ-EPS,maxZ:f.maxZ+EPS});budget.charge(near.length);
  const outline=f.ring.flatMap((a,i)=>splitEdge(a,f.ring[(i+1)%f.ring.length],contacts.get(f)!));
  budget.charge(outline.length*near.length);
  const ring=outline.map(p=>{
   const incident=new Set(near.filter(q=>pointInFiniteDividerFace(p,q.ring)));
   if(!incident.has(f))throw Error('Missing divider grade witness '+f.source.roadId);
   // Traverse only edges whose two faces contain the current point. Convex
   // intersection membership makes this a local, not component-wide, link.
   const reached=new Set([f]),queue=[f];
   for(let i=0;i<queue.length;i++){
    const neighbors=links.get(queue[i])!;budget.charge(neighbors.size);
    for(const q of neighbors)if(incident.has(q)&&!reached.has(q)){reached.add(q);queue.push(q);}
   }
   // Keep deterministic source ordering for the shared arithmetic result.
   const heights=near.filter(q=>reached.has(q)).map(q=>heightAt(q,p));
   if(!heights.length||heights.some(y=>!Number.isFinite(y)))throw Error('Missing divider grade witness '+f.source.roadId);
   if(Math.max(...heights)-Math.min(...heights)>.35+EPS)throw Error('Conflicting shared divider grades '+f.source.roadId);
   return {...p,y:heights.reduce((sum,y)=>sum+y,0)/heights.length};
  });
  return {...f,ring};
 });
}
/** A convex centroid fan retains every collinear boundary subdivision. */
export function faceCenter(ring:readonly P[]):P{
 if(ring.length<3)throw Error('Invalid divider face');
 return ring.reduce((s,p)=>({x:s.x+p.x/ring.length,y:s.y+p.y/ring.length,z:s.z+p.z/ring.length}),{x:0,y:0,z:0});
}
/** Use the exact same piecewise planar height field as the mesh emitter. */
export function faceHeightAt(f:DividerFace,p:XZ):number{
 const a=faceCenter(f.ring);
 // First query the actual emitted triangles. Use signed barycentric
 // membership without a dimensionless boundary expansion.
 for(let i=0;i<f.ring.length;i++){
  const b=f.ring[i],c=f.ring[(i+1)%f.ring.length],det=cross(a,b,c);
  if(det===0)continue;
  const u=cross(a,p,c)/det,v=cross(a,b,p)/det;
  if(u>=0&&v>=0&&u+v<=1)return a.y+u*(b.y-a.y)+v*(c.y-a.y);
 }
 // Polygon contact witnesses are accepted within a metric tolerance.
 // A 0.1 micrometre displacement can be a large barycentric fraction on
 // an extremely thin residual. Project only to the finite exterior edge
 // within the existing one-micrometre weld tolerance, not an infinite
 // source plane. A genuinely outside query still fails explicitly.
 let closest=EPS*EPS,edgeHeight:number|undefined;
 for(let i=0;i<f.ring.length;i++){
  const b=f.ring[i],c=f.ring[(i+1)%f.ring.length];
  const dx=c.x-b.x,dz=c.z-b.z,ls=dx*dx+dz*dz;
  if(ls===0)continue;
  const t=Math.max(0,Math.min(1,((p.x-b.x)*dx+(p.z-b.z)*dz)/ls));
  const d=(p.x-b.x-t*dx)**2+(p.z-b.z-t*dz)**2;
  if(d<=closest){closest=d;edgeHeight=b.y+(c.y-b.y)*t;}
 }
 if(edgeHeight!==undefined)return edgeHeight;
 throw Error('Divider height query outside finite face '+f.source.roadId);
}

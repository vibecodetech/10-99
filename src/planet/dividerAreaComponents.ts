/**
 * File: src/planet/dividerAreaComponents.ts — connected physical area finish ownership.
 * L3 pure topology; transient component membership, no mesh, IO, persistence,
 * source edits, legacy caps or inferred strip finishing. Depends on
 * finiteBoundsIndex.ts, dividerFaceContact.ts, finitePolygonDifference.ts,
 * medianPolygonBudget.ts and dividerAreaPlan.ts (face type only).
 * Consumers dividerAreaPlan.ts and dividerTurfPlan.ts. Public dividerAreaComponents, landscapedComponents.
 * v0.1.112 caller supplies same-reservation grade compatibility; final
 * shared boundary vertex welding is owned by dividerGradeWeld.ts.
 * Local metres. Components require actual positive-length contact and grade
 * agreement, not proximity. Deterministic; bounded contact queries charged to
 * caller budget. Landscape is a provisional component-level material policy:
 * at least 0.693m² of surviving area whose source width is >=1.65m corroborates
 * a landscaped island. Narrow necks in the same component remain landscaped
 * where exterior curb clearance permits. Separate narrow concrete components
 * and tiny threshold slivers remain concrete. No survey or arbitrary gap fill.
 * Tests tests/divider-area-reconstruction.ts; core-dependencies.md,
 * recording-audit-register.md; CHANGELOG v0.1.104-alpha candidate.
 */
import {FiniteBoundsIndex} from './finiteBoundsIndex.ts';
import {dividerContactPoints} from './dividerFaceContact.ts';
import {signedPolygonArea,type XZ} from './finitePolygonDifference.ts';
import type {MedianPolygonBudget} from './medianPolygonBudget.ts';
import type {DividerFace} from './dividerAreaPlan.ts';
type HeightAt=(face:DividerFace,p:XZ)=>number;
type GradeCompatible=(a:DividerFace,b:DividerFace,contact:readonly XZ[])=>boolean;
const EPS=1e-7,WIDTH=1.65,MIN_AREA=WIDTH*.42;
/** A single shared point is not a physical passage between landscaped areas. */
export function dividerAreaComponents(faces:readonly DividerFace[],budget:MedianPolygonBudget,heightAt:HeightAt,
 compatible:GradeCompatible=(a,b,contact)=>contact.every(p=>Math.abs(heightAt(a,p)-heightAt(b,p))<=.03)):DividerFace[][]{
 const entries=faces.map((f,ordinal)=>({...f,ordinal})),index=new FiniteBoundsIndex(entries);
 const parent=entries.map((_,i)=>i);
 const root=(i:number):number=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
 for(const f of entries){
  // The broad phase must admit the same numerical finite contact tolerance
  // as dividerContactPoints; exact AABB rejection otherwise splits a seam.
  const near=index.query({minX:f.minX-EPS,maxX:f.maxX+EPS,minZ:f.minZ-EPS,maxZ:f.maxZ+EPS});budget.charge(near.length);
  for(const q of near){
   if(q.ordinal>=f.ordinal||root(q.ordinal)===root(f.ordinal))continue;
   const contact=dividerContactPoints(f.ring,q.ring);
   if(contact.length<2||!contact.some(p=>Math.hypot(p.x-contact[0].x,p.z-contact[0].z)>EPS))continue;
   if(compatible(f,q,contact))parent[root(f.ordinal)]=root(q.ordinal);
  }
 }
 const groups=new Map<number,DividerFace[]>();
 for(const [i,f] of faces.entries()){const k=root(i),g=groups.get(k)??[];g.push(f);groups.set(k,g);}
 return [...groups.values()];
}
/** Count only positive surviving area that independently meets the existing
 * width evidence threshold. Clip the face in its affine source chart; this
 * does not slice the emitted material or create a new internal perimeter. */
function wideEvidenceArea(f:DividerFace):number{
 const m=f.source,a=m.taper?.startWidthM??m.widthM,b=m.taper?.endWidthM??m.widthM;
 if(Math.max(a,b)<WIDTH)return 0;
 if(Math.min(a,b)>=WIDTH)return Math.abs(signedPolygonArea(f.ring));
 const dx=m.bx-m.ax,dz=m.bz-m.az,len=Math.hypot(dx,dz),nx=m.taper?.nx??-dz/len,nz=m.taper?.nz??dx/len;
 const det=dx*nz-dz*nx;
 if(Math.abs(det)<=EPS)throw Error('Degenerate divider finish frame '+m.roadId);
 const distance=(p:XZ)=>a+(b-a)*((p.x-m.ax)*nz-(p.z-m.az)*nx)/det-WIDTH;
 const out:XZ[]=[];let p=f.ring[f.ring.length-1],dp=distance(p);
 for(const q of f.ring){
  const dq=distance(q);
  if((dp>=0)!==(dq>=0)){const t=dp/(dp-dq);out.push({x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t});}
  if(dq>=0)out.push(q);
  p=q;dp=dq;
 }
 return Math.abs(signedPolygonArea(out));
}
/** Apply material once to each complete physical component. A genuine road
 * opening or grade separation creates separate components; a narrow internal
 * station does not create another grass island or transverse curb. */
export function landscapedComponents(groups:readonly DividerFace[][]):DividerFace[][]{
 return groups.filter(g=>g.reduce((sum,f)=>sum+wideEvidenceArea(f),0)>=MIN_AREA-EPS);
}

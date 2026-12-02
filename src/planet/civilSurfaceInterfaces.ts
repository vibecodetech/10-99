/**
 * File: src/planet/civilSurfaceInterfaces.ts — finite physical surface adjacency.
 * L3 pure local geometry; transient polygon edges, no mesh, grade, source IO,
 * or persistence. Depends on civilFootprintGeometry.ts. Consumer civilPhysicalMesh.ts.
 * Public splitCivilSurfaceInterfaces, CivilInterfacePlan. East/south metres;
 * deterministic source order. Convex disjoint clockwise input cells. Split
 * T-junctions at actual finite contacts; numerical tolerance 0.1 micrometre.
 * Do not bridge physically separate polygons. Reject non-manifold/shared
 * same-direction edges and ambiguous contacts. Bounded local work; not a
 * general polygon union or global network reconciler.
 * Tests civil-physical-surfaces.ts; knowledge notes/continuation.md. Staged.
 */
import {civilArea,type CivilXZ} from './civilFootprintGeometry.ts';
export type CivilInterface={a:CivilXZ;b:CivilXZ;owner:number;neighbor:number|null};
export type CivilInterfacePlan={rings:CivilXZ[][];interfaces:CivilInterface[]};
type Edge={a:CivilXZ;b:CivilXZ;owner:number;index:number};
const EPS=1e-7;
const distance=(a:CivilXZ,b:CivilXZ)=>Math.hypot(a.x-b.x,a.z-b.z);
const near=(a:CivilXZ,b:CivilXZ)=>distance(a,b)<=EPS;
/** A finite segment parameter is valid only near its actual line and ends. */
function station(e:Edge,p:CivilXZ):number|null{
 const dx=e.b.x-e.a.x,dz=e.b.z-e.a.z,len=Math.hypot(dx,dz);
 const x=p.x-e.a.x,z=p.z-e.a.z,t=(x*dx+z*dz)/(len*len);
 if(t< -EPS/len||t>1+EPS/len||Math.abs(dx*z-dz*x)/len>EPS)return null;
 return Math.max(0,Math.min(1,t));
}
const sample=(e:Edge,t:number):CivilXZ=>t===0?e.a:t===1?e.b:{x:e.a.x+(e.b.x-e.a.x)*t,z:e.a.z+(e.b.z-e.a.z)*t};
/** Split every edge using finite vertices from other cells. Preserve the
 * original polygon and its orientation; never extrapolate beyond an edge. */
export function splitCivilSurfaceInterfaces(input:readonly (readonly CivilXZ[])[]):CivilInterfacePlan{
 const edges:Edge[]=[],rings:CivilXZ[][]=input.map(()=>[]);
 let work=0;
 const charge=()=>{if(++work>8_000_000)throw Error('Civil surface interface work budget exceeded');};
 for(const [owner,ring] of input.entries()){
  if(ring.length<3||ring.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.z))||civilArea(ring)>=-1e-9)
   throw Error('Invalid civil physical cell '+owner);
  for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length],c=ring[(i+2)%ring.length];
   if(distance(a,b)<=EPS)throw Error('Collapsed civil surface edge '+owner);
   if((b.x-a.x)*(c.z-b.z)-(b.z-a.z)*(c.x-b.x)>1e-9)throw Error('Nonconvex civil surface cell '+owner);
   edges.push({a,b,owner,index:i});
  }
 }
 const pieces:Edge[]=[],canonical:CivilXZ[]=[];
 // Canonicalize only sub-micrometre coincident vertices before Float32
 // conversion, avoiding cracks at a representable coordinate near zero.
 const vertex=(p:CivilXZ):CivilXZ=>{
  for(const q of canonical){charge();if(near(p,q))return q;}
  canonical.push(p);return p;
 };
 for(const e of edges){
  const ts=[0,1],len=distance(e.a,e.b);
  for(const f of edges){
   charge();if(e.owner===f.owner)continue;
   // Both endpoints may subdivide an existing finite edge. A point contact
   // creates a vertex, not an inferred common length or shared surface.
   for(const p of [f.a,f.b]){const t=station(e,p);if(t!==null)ts.push(t);}
  }
  const ordered=ts.sort((a,b)=>a-b).filter((t,i,all)=>i===0||(t-all[i-1])*len>EPS);
  if(ordered.at(-1)!==1)ordered[ordered.length-1]=1;
  for(let i=1;i<ordered.length;i++){
   const a=vertex(sample(e,ordered[i-1])),b=vertex(sample(e,ordered[i]));
   if(distance(a,b)<=EPS)throw Error('Collapsed split civil edge');
   rings[e.owner].push(a);pieces.push({a,b,owner:e.owner,index:e.index});
  }
 }
 // Match full finite opposing pieces after subdivision, not rounded line
 // keys. More than two incident cells is an invalid physical partition.
 const interfaces:CivilInterface[]=[],matched=new Set<number>();
 for(const [i,e] of pieces.entries()){
  if(matched.has(i))continue;
  let partner:number|null=null;
  for(let j=i+1;j<pieces.length;j++){
   charge();const f=pieces[j];if(e.owner===f.owner)continue;
   const reverse=near(e.a,f.b)&&near(e.b,f.a),same=near(e.a,f.a)&&near(e.b,f.b);
   if(!reverse&&!same)continue;
   if(same||partner!==null||matched.has(j))throw Error('Non-manifold civil surface interface');
   partner=j;
  }
  if(partner!==null)matched.add(partner);
  interfaces.push({a:e.a,b:e.b,owner:e.owner,neighbor:partner===null?null:pieces[partner].owner});
 }
 return {rings,interfaces};
}

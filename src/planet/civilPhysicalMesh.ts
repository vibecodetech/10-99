/**
 * File: src/planet/civilPhysicalMesh.ts — graded native surface mesh/support.
 * L3 construction, owns returned transient mesh triangles and support;
 * no source acquisition, terrain policy, permanent storage, renderer lifetime,
 * vehicle collision barrier or grade inference. Depends on civilSurfaceInterfaces.ts,
 * civilFootprintGeometry.ts, civilRefugeGrade.ts (types). Consumer pending native
 * surface adapter. Public buildCivilPhysicalMesh, CivilPhysicalMesh.
 * Local east/up/south metres; Float32 top coordinates are authoritative for
 * both rendering and support. Upward top winding; exterior/step walls only
 * along finite exposed interfaces, never a wall across a same-grade seam.
 * Shared T-junction subdivisions prevent cracks. Caller provides finite
 * outside grade; unknown outside means no claimed exterior wall construction.
 * Deterministic. Reject collapsed GPU triangles, invalid height and overlapping
 * non-manifold partitions; no general overlap or survey validation here.
 * Tests civil-physical-surfaces.ts; knowledge notes/continuation.md. Staged.
 */
import {civilArea,type CivilXZ} from './civilFootprintGeometry.ts';
import {splitCivilSurfaceInterfaces} from './civilSurfaceInterfaces.ts';
import type {CivilGradedCell,CivilSurfaceRole} from './civilRefugeGrade.ts';
export type CivilVertex=CivilXZ&{y:number};
export type CivilMeshTriangle=readonly [CivilVertex,CivilVertex,CivilVertex];
export type CivilTop={sourceId:string;role:CivilSurfaceRole;material:string;triangle:CivilMeshTriangle};
export type CivilWall={sourceId:string;material:string;triangle:CivilMeshTriangle};
export type CivilPhysicalMesh={tops:CivilTop[];walls:CivilWall[];unknownExteriorEdges:number;higherExteriorEdges:number};
const EPS=1e-6;
const point=(p:CivilXZ,y:number):CivilVertex=>{
 if(![p.x,p.z,y].every(Number.isFinite))throw Error('Nonfinite civil physical vertex');
 const q={x:Math.fround(p.x),z:Math.fround(p.z),y:Math.fround(y)};
 if(![q.x,q.y,q.z].every(Number.isFinite))throw Error('Civil physical vertex exceeds Float32');return q;
};
const mix=(a:CivilVertex,b:CivilVertex,t:number):CivilVertex=>point({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},a.y+(b.y-a.y)*t);
/** Preserve every subdivided boundary edge. Fan only convex cells; one
 * center sample plus shared endpoints defines the actual piecewise plane. */
export function buildCivilPhysicalMesh(cells:readonly CivilGradedCell[],outsideGrade?:(p:CivilXZ,source:CivilGradedCell)=>number|null):CivilPhysicalMesh{
 const {rings,interfaces}=splitCivilSurfaceInterfaces(cells.map(c=>c.ring));
 const tops:CivilTop[]=[],walls:CivilWall[]=[];let unknownExteriorEdges=0,higherExteriorEdges=0;
 for(const [i,cell] of cells.entries()){
  const ring=rings[i],center=ring.reduce((p,q)=>({x:p.x+q.x/ring.length,z:p.z+q.z/ring.length}),{x:0,z:0});
  const c=point(center,cell.heightAt(center));
  for(let j=0;j<ring.length;j++){
   const a=ring[j],b=ring[(j+1)%ring.length],triangle=[c,point(a,cell.heightAt(a)),point(b,cell.heightAt(b))] as const;
   // A real double-precision cell must not register phantom support if
   // its rendered triangle collapses at the current Float32 origin.
   if(civilArea(triangle)>=-1e-9)throw Error('Collapsed civil physical top '+cell.sourceId);
   tops.push({sourceId:cell.sourceId,role:cell.role,material:cell.material,triangle});
  }
 }
 /** Emit a vertical step once, oriented outward from its higher owner.
  * A crossing grade difference is split at zero before this helper. */
 function wall(source:CivilGradedCell,hiA:CivilVertex,hiB:CivilVertex,loA:CivilVertex,loB:CivilVertex){
  // Raised grass or paving is not evidence of its retaining-wall finish.
  // Fail before returning a partial mesh if the actual step material is unknown.
  if(!source.wallMaterial?.trim())throw Error('Civil step wall material unresolved '+source.sourceId);
  const material=source.wallMaterial;
  const add=(triangle:CivilMeshTriangle)=>{
   const [a,b,c]=triangle,ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
   if(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)<=1e-9)return;
   walls.push({sourceId:source.sourceId,material,triangle});
  };
  add([loA,loB,hiB]);add([loA,hiB,hiA]);
 }
 for(const e of interfaces){
  const owner=cells[e.owner],neighbor=e.neighbor===null?null:cells[e.neighbor];
  const a=point(e.a,owner.heightAt(e.a)),b=point(e.b,owner.heightAt(e.b));
  const ya=neighbor?neighbor.heightAt(e.a):outsideGrade?.(e.a,owner)??null;
  const yb=neighbor?neighbor.heightAt(e.b):outsideGrade?.(e.b,owner)??null;
  if(ya===null||yb===null){unknownExteriorEdges++;continue;}
  const c=point(e.a,ya),d=point(e.b,yb),da=a.y-c.y,db=b.y-d.y;
  if(Math.abs(da)<=EPS&&Math.abs(db)<=EPS)continue;
  // A lower outside terrain is supported; a higher unrelated outside surface
  // must not acquire invented vertical geometry owned by this native polygon.
  const emit=(u:CivilVertex,v:CivilVertex,w:CivilVertex,x:CivilVertex)=>{
   if(u.y+v.y>=w.y+x.y)wall(owner,u,v,w,x);
   else if(neighbor)wall(neighbor,x,w,v,u);
   else higherExteriorEdges++;
  };
  if(da*db<0){const t=da/(da-db),p=mix(a,b,t),q=mix(c,d,t);
   emit(a,p,c,q);emit(p,b,q,d);
  }else emit(a,b,c,d);
 }
 return {tops,walls,unknownExteriorEdges,higherExteriorEdges};
}

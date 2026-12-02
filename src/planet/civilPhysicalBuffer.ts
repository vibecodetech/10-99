/**
 * File: src/planet/civilPhysicalBuffer.ts — render and support adapter.
 * L3 pure batch assembly; owns returned buffers and structural strip records.
 * Depends on civilPhysicalMesh.ts and civilFootprintGeometry.ts. Consumer
 * pending native surface integration; structural contracts chunkGeometryUtils.ts,
 * roadSurfaceTriangles.ts and worldCollisionSystem.ts. Public packCivilPhysicalMesh.
 * East/up/south metres, geographic [lat,lon,ASL] using existing chunk inverse
 * projection, radius supplied by caller. Same Float32 top triangles feed
 * both GPU and support; walls never register walkable support. No barrier,
 * materials allocation, terrain mutation, survey, runtime ownership or IO.
 * Deterministic; invalid buffers/material keys/projection reject explicitly.
 * Tests civil-physical-surfaces.ts; knowledge notes/continuation.md. Staged.
 */
import {civilArea} from './civilFootprintGeometry.ts';
import type {CivilPhysicalMesh,CivilMeshTriangle,CivilVertex} from './civilPhysicalMesh.ts';
export type CivilBuffer={pos:number[];norm:number[];uv:number[]};
export type CivilGeoVertex=readonly[number,number,number];
export type CivilGeoTriangle=readonly[CivilGeoVertex,CivilGeoVertex,CivilGeoVertex];
export type CivilPhysicalStrip={lat1:number;lon1:number;lat2:number;lon2:number;halfWidthM:number;startElevM:number;endElevM:number;kind:'road'|'sidewalk'|'median';roadName:string;roadWidthM:number;triangles:CivilGeoTriangle[]};
export type CivilPhysicalChart={lat:number;lon:number;my:number;mx:number;radiusM:number};
export type CivilPhysicalBatch={buffers:Map<string,CivilBuffer>;strips:CivilPhysicalStrip[]};
/** Each triangle has its own actual normal, including sloping ramps. */
function append(buf:CivilBuffer,t:CivilMeshTriangle,wall=false){
 const [a,b,c]=t,ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
 const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,len=Math.hypot(nx,ny,nz);
 if(!Number.isFinite(len)||len<=1e-9)throw Error('Degenerate civil physical buffer triangle');
 // Vertical faces need height-dependent UVs; horizontal XZ projection
 // would collapse their texture onto a line. Choose the stable major axis.
 const useX=Math.abs(nz)>=Math.abs(nx);
 for(const p of t){buf.pos.push(p.x,p.y,p.z);buf.norm.push(nx/len,ny/len,nz/len);
  buf.uv.push(wall?(useX?p.x:p.z)/8:p.x/8,wall?p.y/8:p.z/8);}
}
/** No analytic strip support: every registered top uses exact rendered
 * triangles. The existing collision broad phase indexes their tips. */
export function packCivilPhysicalMesh(mesh:CivilPhysicalMesh,chart:CivilPhysicalChart):CivilPhysicalBatch{
 if(![chart.lat,chart.lon,chart.my,chart.mx,chart.radiusM].every(Number.isFinite)||chart.my<=0||chart.mx<=0||chart.radiusM<=0)
  throw Error('Invalid civil physical chart');
 const buffers=new Map<string,CivilBuffer>(),strips:CivilPhysicalStrip[]=[],groups=new Map<string,CivilPhysicalStrip>();
 const buffer=(material:string)=>{if(!material.trim())throw Error('Empty civil surface material');let b=buffers.get(material);if(!b){b={pos:[],norm:[],uv:[]};buffers.set(material,b);}return b;};
 const geo=(p:CivilVertex):CivilGeoVertex=>[chart.lat-p.z/chart.my,chart.lon+p.x/chart.mx,p.y+(p.x*p.x+p.z*p.z)/(2*chart.radiusM)];
 for(const top of mesh.tops){
  if(civilArea(top.triangle)>=-1e-9)throw Error('Invalid civil support winding');
  append(buffer(top.material),top.triangle);
  const [a,b,c]=top.triangle,tri=[geo(a),geo(b),geo(c)] as const;
  const kind=top.role==='refuge'?'sidewalk':top.role;
  const key=JSON.stringify([top.sourceId,kind]);let strip=groups.get(key);
  // Representative station fields remain for diagnostics. Exact triangle
  // vertices, not these scalar fields, own the collision extent and height.
  if(!strip){strip={lat1:tri[0][0],lon1:tri[0][1],lat2:tri[1][0],lon2:tri[1][1],halfWidthM:0,startElevM:tri[0][2],endElevM:tri[1][2],kind,roadName:top.sourceId,roadWidthM:0,triangles:[]};groups.set(key,strip);strips.push(strip);}
  strip.triangles.push(tri);
 }
 for(const wall of mesh.walls)append(buffer(wall.material),wall.triangle,true);
 return {buffers,strips};
}

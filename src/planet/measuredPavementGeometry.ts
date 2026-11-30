/**
 * File: src/planet/measuredPavementGeometry.ts — exact pavement polygon triangles.
 * L3 mesh and collision emission. Caller owns buffers and registry, no IO.
 * Depends on three ShapeUtils, measuredCorridorPavements.ts, roadSurfaceTriangles.ts,
 * chunkGeometryUtils.ts, pedestrianDeckSupport.ts, worldCollisionSystem.ts.
 * Consumer chunkRoadBuilder.ts. Metres / WGS84 degrees. Deterministic.
 * Public emitMeasuredPavement. Triangulate finite concave ring, register same
 * triangles as emitted, no idealized support outside polygon. No survey,
 * parcel mutation, hydraulic engineering or material-specific collision.
 * Tests measured-princess-margaret.ts; CHANGELOG v0.1.52-alpha. Candidate.
 */
import {ShapeUtils,Vector2} from 'three';
import {createRoadSurfaceVertexProjector} from './roadSurfaceTriangles.ts';
import type {MeasuredPavement} from './measuredCorridorPavements.ts';
import type {PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {SurfaceStripCollider} from './worldCollisionSystem.ts';
import type {DeckTriangle} from './pedestrianDeckSupport.ts';
export function emitMeasuredPavement(p:MeasuredPavement,buf:PosNormUvBuf,strips:SurfaceStripCollider[],lat:number,lon:number,my:number,mx:number){
 const ring=p.ring,indices=ShapeUtils.triangulateShape(ring.map(v=>new Vector2(v.x,v.z)),[]);
 if(!indices.length)throw Error('Untriangulable measured pavement '+p.id);
 const project=createRoadSurfaceVertexProjector(lat,lon,my,mx),triangles:DeckTriangle[]=[];
 for(const [i,j,k] of indices){
  const a=ring[i];let b=ring[j],c=ring[k];
  if((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)>0)[b,c]=[c,b];
  const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,len=Math.hypot(nx,ny,nz);
  if(len<1e-8)continue;
  // Metre-based UVs; exact support shares the three emitted vertices.
  for(const v of [a,b,c]){buf.pos.push(v.x,v.y,v.z);buf.norm.push(nx/len,ny/len,nz/len);buf.uv.push(v.x/8,v.z/8);}
  triangles.push([project(a),project(b),project(c)]);
 }
 if(!triangles.length)throw Error('Empty measured pavement '+p.id);
 const a=project(ring[0]),b=project(ring[1]);
 strips.push({lat1:a[0],lon1:a[1],lat2:b[0],lon2:b[1],halfWidthM:0,
  startElevM:a[2],endElevM:b[2],kind:'road',roadName:p.name,roadWidthM:0,triangles});
}

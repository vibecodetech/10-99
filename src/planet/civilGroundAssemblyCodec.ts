/**
 * File: src/planet/civilGroundAssemblyCodec.ts — native ground asset conversion.
 * L2 construction serialization and L3 pure local projection. Depends on
 * ../world/civilGroundAssembly.ts, civilPhysicalMesh.ts, civilPhysicalBuffer.ts,
 * civilFootprintGeometry.ts. Consumer civilGroundReplacement.ts; tests
 * civil-ground-replacement.ts. Public encodeCivilGroundMesh, decodeCivilGroundMesh,
 * groundLocal, groundGeo. Units WGS84 degrees, ASL metres, local east/up/south.
 * Deterministic; review-owned metadata separate from actual geometry. No IO,
 * source acquisition, surveying, chunk ownership, or automatic admission.
 * Explicitly reject unknown exterior grades, unsupported materials, invalid
 * geographic points and collapsed projected triangles. Staged; notes/continuation.md.
 */
import type {CivilGroundAssembly,CivilGroundMaterial,CivilGroundVertex,CivilGroundTop,CivilGroundWall} from '../world/civilGroundAssembly.ts';
import type {CivilPhysicalMesh,CivilMeshTriangle,CivilVertex} from './civilPhysicalMesh.ts';
import type {CivilPhysicalChart} from './civilPhysicalBuffer.ts';
import {civilArea} from './civilFootprintGeometry.ts';
const materials=new Set<string>(['asphalt','unpaved','concreteRoad','curb','redCurb','yellowCurb','turf']);
const wallMaterials=new Set<string>(['curb','redCurb','yellowCurb']);
const roles=new Set<string>(['road','sidewalk','median','refuge']);
export function requireGroundChart(c:CivilPhysicalChart):void{
 if(![c.lat,c.lon,c.my,c.mx,c.radiusM].every(Number.isFinite)||Math.abs(c.lat)>90||Math.abs(c.lon)>180||c.my<=0||c.mx<=0||c.radiusM<=0)throw Error('Invalid civil ground chart');
}
/** Use the same curvature-adjusted inverse as roadSurfaceTriangles.ts. */
export function groundGeo(p:CivilVertex,c:CivilPhysicalChart):CivilGroundVertex{
 return [c.lat-p.z/c.my,c.lon+p.x/c.mx,p.y+(p.x*p.x+p.z*p.z)/(2*c.radiusM)];
}
export function groundLocal(p:CivilGroundVertex,c:CivilPhysicalChart):CivilVertex{
 if(p.length!==3||!p.every(Number.isFinite)||Math.abs(p[0])>90||Math.abs(p[1])>180)throw Error('Invalid geographic civil ground vertex');
 const x=(p[1]-c.lon)*c.mx,z=(c.lat-p[0])*c.my;
 return {x:Math.fround(x),z:Math.fround(z),y:Math.fround(p[2]-(x*x+z*z)/(2*c.radiusM))};
}
/** Only finite known material batches may reach actual engine buffers. */
function topMaterial(s:string,role:string):CivilGroundMaterial{
 if(!materials.has(s)||!roles.has(role)||role==='road'&&s==='turf'||role==='road'&&wallMaterials.has(s))throw Error('Unsupported civil top material/role '+s+' / '+role);
 return s as CivilGroundMaterial;
}
function wallMaterial(s:string):CivilGroundWall['material']{
 if(!wallMaterials.has(s))throw Error('Unsupported civil wall material '+s);
 return s as CivilGroundWall['material'];
}
function validateTop(t:CivilMeshTriangle):void{
 if(!t.every(p=>[p.x,p.y,p.z].every(Number.isFinite))||civilArea(t)>=-1e-9)throw Error('Collapsed or reversed civil ground top');
}
function validateWall(t:CivilMeshTriangle):void{
 const [a,b,c]=t,ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
 if(!t.every(p=>[p.x,p.y,p.z].every(Number.isFinite))||Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)<=1e-9||Math.abs(civilArea(t))>1e-9)throw Error('Invalid vertical civil ground wall');
}
/** Export only a complete physical mesh. Metadata must be independently
 * reviewed; successful encoding is not evidence of survey or acceptance. */
export function encodeCivilGroundMesh(mesh:CivilPhysicalMesh,chart:CivilPhysicalChart,meta:Omit<CivilGroundAssembly,'schema'|'tops'|'walls'>):CivilGroundAssembly{
 requireGroundChart(chart);
 if(mesh.unknownExteriorEdges||mesh.higherExteriorEdges)throw Error('Civil ground exterior unresolved');
 const triangle=(t:CivilMeshTriangle)=>t.map(p=>groundGeo(p,chart)) as unknown as CivilGroundTop['triangle'];
 const tops=mesh.tops.map(t=>{validateTop(t.triangle);return {...t,material:topMaterial(t.material,t.role),triangle:triangle(t.triangle)};});
 const walls=mesh.walls.map(w=>{validateWall(w.triangle);return {...w,material:wallMaterial(w.material),triangle:triangle(w.triangle)};});
 return {...meta,schema:1,tops,walls};
}
/** Project persisted triangles, not centreline approximations. Rendering
 * and collision use these exact Float32 coordinates in the current chart. */
export function decodeCivilGroundMesh(asset:CivilGroundAssembly,chart:CivilPhysicalChart):CivilPhysicalMesh{
 requireGroundChart(chart);
 const local=(t:CivilGroundTop['triangle'])=>{
  if(t.length!==3)throw Error('Invalid civil ground triangle cardinality');
  return t.map(p=>groundLocal(p,chart)) as unknown as CivilMeshTriangle;
 };
 const tops=asset.tops.map(t=>{const triangle=local(t.triangle);validateTop(triangle);return {...t,material:topMaterial(t.material,t.role),triangle};});
 const walls=asset.walls.map(w=>{const triangle=local(w.triangle);validateWall(triangle);return {...w,material:wallMaterial(w.material),triangle};});
 return {tops,walls,unknownExteriorEdges:0,higherExteriorEdges:0};
}

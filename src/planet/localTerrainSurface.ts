/**
 * File: src/planet/localTerrainSurface.ts — resident dry terrain triangle query.
 * L3 physical presentation adapter; owns a bounded indirect BVH and scratch ray,
 * not source elevations, water classification, infrastructure collision or GPU state.
 * Depends on three, three-mesh-bvh, localTerrainFrame.ts, terrainBoundaryMesh.ts.
 * Consumer: localEnvironment.ts; WorldCollisionSystem receives its nullable query.
 * Public LocalTerrainSurface; WGS84 degrees, legacy positive-up metres, ENU chart.
 * Exact resident Float32 triangles, all-dry vertex admission, front-side hits and barycentric shader grid
 * coordinates. Indirect index preserves rendering topology. Version mismatch or
 * out-of-core/masked hit declines admission; caller retains raw fallback.
 * Deterministic for a completed mesh; no persistence or asynchronous work.
 * CPU parity only; mixed wet/dry triangles, wet beds, coarse overlap, LOD seams
 * and GPU precision remain open. Never turn wet interpolation into dry-ground authority.
 * Tests local-terrain-surface.ts; unified-construction.md, geodesy-physics.md,
 * R222 accepts bounded conforming vertices from terrainBoundaryMesh.ts.
 * See artifacts/r222-terrain-audit.md. CHANGELOG R96; candidate implementation.
 */
import {BufferAttribute,BufferGeometry,FrontSide,Ray,Vector3} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import type {LocalTerrainFrame} from './localTerrainFrame.ts';
import {MAX_BOUNDARY_VERTICES} from './terrainBoundaryMesh.ts';

export class LocalTerrainSurface {
  private readonly position:BufferAttribute;
  private readonly grid:BufferAttribute;
  private readonly version:number;
  private readonly dry:Uint8Array;
  private readonly index:MeshBVH;
  private readonly topY:number;
  private readonly base=new Vector3();
  private readonly up=new Vector3();
  private readonly ray=new Ray();

  constructor(private readonly geometry:BufferGeometry,private readonly frame:LocalTerrainFrame,dryVertices:Uint8Array){
    const position=geometry.getAttribute('position'),grid=geometry.getAttribute('aMicroXZ');
    const bounds=geometry.boundingBox;
    // Only the already validated bounded micro-terrain mesh can own this query.
    if(!(position instanceof BufferAttribute)||!(grid instanceof BufferAttribute)||
       position.count!==grid.count||position.count>MAX_BOUNDARY_VERTICES||
       position.itemSize!==3||grid.itemSize!==2||!geometry.index||!bounds||!Number.isFinite(bounds.max.y))
      throw new Error('Invalid resident local terrain geometry');
    if(dryVertices.length!==position.count||dryVertices.some(v=>v!==0&&v!==1))throw new RangeError('Invalid resident terrain classification');
    this.dry=dryVertices.slice();
    this.position=position;this.grid=grid;this.version=position.version;this.topY=bounds.max.y+1;
    // Do not reorder the visible mesh's index buffer to accelerate physical queries.
    this.index=new MeshBVH(geometry,{indirect:true});
  }

  elevation(lat:number,lon:number,coreRadiusM:number,isMasked:(eastM:number,southM:number)=>boolean):number|null{
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||
       !Number.isFinite(coreRadiusM)||coreRadiusM<0)throw new RangeError('Invalid local terrain query');
    // A partially rebuilt or replaced position attribute must never use old BVH bounds.
    if(coreRadiusM<=1||this.geometry.getAttribute('position')!==this.position||this.position.version!==this.version)return null;
    this.frame.point(lat,lon,0,this.base);
    this.frame.point(lat,lon,1000,this.up);
    this.up.sub(this.base).normalize();
    // Reject distant/antipodal charts before casting. The mesh occupies a
    // bounded 620 m square and the visible cutout owns only its local core.
    if(this.up.y<.999||Math.hypot(this.base.x,this.base.z)>1000)return null;
    // Along the queried WGS84 normal, positive distance is geodetic height;
    // start strictly above the completed mesh even on high or negative terrain.
    const startHeight=(this.topY-this.base.y)/this.up.y;
    this.ray.origin.copy(this.base).addScaledVector(this.up,startHeight);
    this.ray.direction.copy(this.up).negate();
    const hit=this.index.raycastFirst(this.ray,FrontSide);
    if(!hit)return null;
    const face=hit.face,b=hit.barycoord;
    if(!face||!b)throw new Error('Resident terrain hit lacks triangle coordinates');
    // A raw dry query near a water boundary can still hit a triangle spanning
    // wet-bed vertices. Decline that unresolved shoreline, not its raw land role.
    if(!this.dry[face.a]||!this.dry[face.b]||!this.dry[face.c])return null;
    // Shader clipping uses interpolated immutable grid coordinates; the coarse
    // cutout uses projected tangent coordinates. Admit only their common core.
    const x=this.grid.getX(face.a)*b.x+this.grid.getX(face.b)*b.y+this.grid.getX(face.c)*b.z;
    const z=this.grid.getY(face.a)*b.x+this.grid.getY(face.b)*b.y+this.grid.getY(face.c)*b.z;
    if(Math.hypot(x,z)>=coreRadiusM||Math.hypot(hit.point.x,hit.point.z)>=coreRadiusM||isMasked(x,z))return null;
    const height=startHeight-hit.distance;
    if(!Number.isFinite(height))throw new Error('Nonfinite resident terrain hit');
    return height;
  }
}

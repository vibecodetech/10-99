/**
 * File: src/planet/chunkGeodeticProjection.ts — Layer 3 render projection.
 * Purpose: convert legacy chunk-builder metre offsets into true WGS84 ENU
 * geometry, preserving each vertex's source coordinate and physical elevation.
 * Responsibilities: point, buffer and instance translation conversion.
 * Non-responsibilities: source relocation, terrain sampling, collision ownership,
 * vertical datum migration or normal/material authoring.
 * State: immutable anchor/frame and reusable scratch ECEF point.
 * Depends on: ../constants.ts, ../geodesy/wgs84.ts, three BufferGeometry/Matrix4.
 * Depended on by: narcoChunk3dManager.ts; tests/geodetic-bridge-traversal.ts.
 * Public surface: ChunkGeodeticProjection.point, geometry, matrix.
 * Units: legacy east/up/south metres; WGS84 degrees; ECEF and ENU metres.
 * Invariants: invert the builders' original local offset and mean-radius drop;
 * never apply twice, never mutate shared instance matrices, no network.
 * Lifecycle: once per emitted geometry/instance, not per frame.
 * Failure/limits: builder vertices that used centerline rather than individual
 * curvature drops retain small height approximation; authored smooth normals
 * are retained (subdegree local distortion), not a surveyed datum correction.
 * Tests/knowledge: tests/geodetic-bridge-traversal.ts;
 * .aistudio/knowledge/belize_city_reference_reconstruction/artifacts/research.md.
 * Status: Implemented, pending exact-build automated and owner validation.
 */
import type {BufferGeometry,Matrix4,Vector3} from 'three';
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import {geodeticToEcef,getEnuBasis} from '../geodesy/wgs84.ts';

export class ChunkGeodeticProjection {
  private readonly anchor;
  private readonly basis;
  private readonly scratch={x:0,y:0,z:0};
  constructor(private readonly lat:number,private readonly lon:number,
    private readonly metersPerLat:number,private readonly metersPerLon:number){
    // Exact ECEF anchor and basis match setEnuQuaternion in the chunk manager.
    this.anchor=geodeticToEcef(lat,lon,0);
    this.basis=getEnuBasis(lat,lon);
  }
  point(e:number,y:number,s:number,out:{x:number;y:number;z:number}):void{
    // Undo the legacy flat construction mapping; it is not an ENU projection.
    const lat=this.lat-s/this.metersPerLat,lon=this.lon+e/this.metersPerLon;
    const alt=y+(e*e+s*s)/(2*WGS84_MEAN_RADIUS);
    const p=geodeticToEcef(lat,lon,alt,this.scratch);
    const x=p.x-this.anchor.x,dy=p.y-this.anchor.y,z=p.z-this.anchor.z;
    const {east,north,up}=this.basis;
    out.x=x*east.x+dy*east.y+z*east.z;
    out.y=x*up.x+dy*up.y+z*up.z;
    out.z=-(x*north.x+dy*north.y+z*north.z);
  }
  geometry(geo:BufferGeometry):void{
    // All owned buffers use the same source-coordinate convention, including
    // diagnostic lines; recalculate bounds after the nonlinear transform.
    const pos=geo.getAttribute('position');
    if(!pos)return;
    const p={x:0,y:0,z:0};
    for(let i=0;i<pos.count;i++){
      this.point(pos.getX(i),pos.getY(i),pos.getZ(i),p);
      pos.setXYZ(i,p.x,p.y,p.z);
    }
    pos.needsUpdate=true;
    geo.computeBoundingBox();geo.computeBoundingSphere();
  }
  matrix(input:Matrix4,out:Matrix4):Matrix4{
    // Instance meshes are shared; transform only their anchor translation.
    out.copy(input);
    const a=input.elements,p={x:0,y:0,z:0};
    this.point(a[12],a[13],a[14],p);
    out.setPosition(p.x,p.y,p.z);
    return out;
  }
}

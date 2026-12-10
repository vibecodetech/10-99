/**
 * File: src/planet/roadSurfaceTriangles.ts — road/sidewalk support conversion.
 * Purpose: derive geographic support triangles from the emitted top quad.
 * Owns no state; does not emit meshes or alter source widths.
 * Depends on ../constants.ts, ./pedestrianDeckSupport.ts.
 * Consumers: chunkRoadBuilder.ts, chunkRoadMarkings.ts (types), junctionPadGeometry.ts,
 * roadPaintDrape.ts (types), tests/road-surface-parity.ts. Public vertex and quad projectors.
 * Contract: chunk x=east, z=south, y=curvature-adjusted elevation (metres);
 * inverse matches ChunkGeodeticProjection; vertices return WGS84 degrees and
 * altitude metres. Quad diagonal matches pushQuadUV. Deterministic.
 * Limit: local interpolation, not a volumetric obstacle or survey.
 * Tests: tests/road-surface-parity.ts. Knowledge: artifacts/dump-truck.md.
 * Status: implemented, validation pending.
 */
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import type {DeckTriangle,DeckVertex} from './pedestrianDeckSupport.ts';
export type RoadSurfacePoint = {x:number;y:number;z:number};
export type RoadSurfaceQuad = readonly [RoadSurfacePoint,RoadSurfacePoint,RoadSurfacePoint,RoadSurfacePoint];
export function createRoadSurfaceVertexProjector(lat:number,lon:number,my:number,mx:number){
  // Undo the chunk projection and curvature drop used by the rendered vertices.
  return (p:RoadSurfacePoint):DeckVertex=>[
    lat-p.z/my,lon+p.x/mx,p.y+(p.x*p.x+p.z*p.z)/(2*WGS84_MEAN_RADIUS)
  ];
}
export function createRoadSurfaceProjector(lat:number,lon:number,my:number,mx:number){
  const vertex=createRoadSurfaceVertexProjector(lat,lon,my,mx);
  return (a:RoadSurfacePoint,b:RoadSurfacePoint,c:RoadSurfacePoint,d:RoadSurfacePoint):readonly DeckTriangle[]=>{
    const va=vertex(a),vb=vertex(b),vc=vertex(c),vd=vertex(d);
    return [[va,vb,vc],[va,vc,vd]];
  };
}

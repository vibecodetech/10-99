/**
 * File: src/planet/microTerrainGrid.ts — shared native local terrain grid creation.
 * L3; owns initial PlaneGeometry topology and immutable east/south coordinates.
 * Depends on three. Consumers localEnvironment.ts and tests/player-terrain-patch-review.ts.
 * Public createMicroTerrainGrid, MICRO_TERRAIN_HALF_SIZE_M, MAX_MICRO_TERRAIN_VERTICES.
 * Metres; physical extent 620 m square; 64/128 segments according to renderer capability.
 * Same grid order, positions, colors and indices as the former inline construction.
 * Deterministic; allocates caller-owned geometry only, caller disposes it. No IO,
 * geographical sampling, GPU upload, hydrology, collision or authority changes.
 * R67 register and local-terrain-scale.ts/player-terrain-patch-review.ts. Implemented.
 */
import {PlaneGeometry,BufferAttribute} from 'three';
export const MICRO_TERRAIN_HALF_SIZE_M=310;
export const MAX_MICRO_TERRAIN_VERTICES=129*129;
/** Preserve immutable metre-space coordinates before the first projected rebuild. */
export function createMicroTerrainGrid(isSoftwareGl:boolean):PlaneGeometry{
 const segs=isSoftwareGl?64:128,span=2*MICRO_TERRAIN_HALF_SIZE_M;
 const geometry=new PlaneGeometry(span,span,segs,segs);geometry.rotateX(-Math.PI/2);
 const positions=geometry.getAttribute('position'),grid=new Float32Array(positions.count*2);
 // Immutable chart inputs are independent of the later projected position attribute.
 for(let i=0;i<positions.count;i++){grid[i*2]=positions.getX(i);grid[i*2+1]=positions.getZ(i);}
 geometry.setAttribute('aMicroXZ',new BufferAttribute(grid,2));
 geometry.setAttribute('color',new BufferAttribute(new Float32Array(positions.count*3),3));
 return geometry;
}

/**
 * File: src/planet/microTerrainGeometry.ts — local terrain mesh writer.
 * Purpose: rebuild sampled WGS84 terrain vertices on a stable physical grid.
 * Responsibilities: sample each immutable grid position, seat terrain beneath
 * registered infrastructure, emit positions/colors/normals/bounds.
 * Non-responsibilities: chart selection, shader masks, terrain persistence,
 * terrain datum conversion, collision construction or scheduling.
 * Layer/state: L3; mutates caller-owned BufferGeometry only.
 * Depends on: localTerrainFrame.ts, three BufferGeometry, src/types.ts.
 * Consumers: localEnvironment.ts; tests/local-terrain-scale.ts.
 * Public: rebuildMicroTerrainGeometry. Units: metres, degrees, RGB.
 * Contract: aMicroXZ remains immutable; no cumulative projection; raw
 * negative terrain retained; infrastructure support only caps dry terrain.
 * Determinism: fixed grid and callbacks yield same positions/colors.
 * Failure: malformed grid or nonfinite elevation fails explicitly.
 * Tests: tests/local-terrain-scale.ts; knowledge planetary-continuity.md,
 * geodesy-physics.md; CHANGELOG.md v0.1.36-alpha. CI pending.
 */
import type {BufferGeometry} from 'three';
import type {TerrainSample} from '../types.ts';
import {LocalTerrainFrame} from './localTerrainFrame.ts';

export function rebuildMicroTerrainGeometry(geometry:BufferGeometry,frame:LocalTerrainFrame,
 sampleTerrain:(lat:number,lon:number)=>TerrainSample,
 supportElevation?:(lat:number,lon:number)=>number|null):void{
 const pos=geometry.getAttribute('position'),col=geometry.getAttribute('color');
 const grid=geometry.getAttribute('aMicroXZ');
 if(!pos||!col||!grid||grid.itemSize!==2||pos.count!==grid.count||col.count!==grid.count)
  throw new Error('Invalid immutable micro-terrain grid');
 const projected={x:0,y:0,z:0};
 for(let i=0;i<pos.count;i++){
  // Both terrain sampling and visible output use the same physical chart.
  const coord=frame.coordinate(grid.getX(i),grid.getY(i));
  const sample=sampleTerrain(coord.latDeg,coord.lonDeg);
  let elev=sample.elevationMeters;
  if(!Number.isFinite(elev))throw new Error('Nonfinite micro-terrain elevation');
  if(supportElevation&&elev>-.25){
   const support=supportElevation(coord.latDeg,coord.lonDeg);
   if(support!==null){
    if(!Number.isFinite(support))throw new Error('Nonfinite infrastructure support');
    // Preserve the existing 8 cm visual seating policy, not a terrain datum change.
    elev=Math.min(elev,support-.08);
   }
  }
  frame.point(coord.latDeg,coord.lonDeg,elev,projected);
  pos.setXYZ(i,projected.x,projected.y,projected.z);
  col.setXYZ(i,sample.colorR,sample.colorG,sample.colorB);
 }
 pos.needsUpdate=true;col.needsUpdate=true;
 geometry.computeVertexNormals();
 geometry.computeBoundingBox();geometry.computeBoundingSphere();
}

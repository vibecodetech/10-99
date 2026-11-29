/**
 * File: src/planet/localCanalMask.ts — local terrain mask.
 * Purpose: rasterize actual visible canal footprints into a local terrain cutout.
 * Responsibility: remove coarse micro-terrain fragments from narrow constructed channels.
 * Dependencies: chunkCorridorTypes.ts, localTerrainFrame.ts, Three.js canvas texture.
 * Consumer: localEnvironment.ts; owns canvas/texture, not channel geometry.
 * Units: WGS84 degrees, ENU metres, raster pixels. No permanent writes.
 * Non-responsibilities: hydraulic simulation, actual surveyed bank outlines.
 * v0.1.36: use the same local chart as terrain vertices; far segments clipped
 * by canvas, local finite ribbon approximation remains.
 * v0.1.48 canalMaskFootprint.ts removes the extra bank margin; tests/storey-mask-repair.ts.
 * Tests: tests/local-terrain-scale.ts chart mapping; visual mask parity pending.
 * Knowledge: planetary-continuity.md; CHANGELOG.md. Status: CI pending.
 * Invariants: no mask for unrendered canals, no whole-cell removal, no external calls.
 * Limitations: local patch only; texture resolution ~0.30 m at 620 m extent.
 */
import * as THREE from 'three';
import {canalMaskFootprint} from './canalMaskFootprint.ts';
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import type {LocalTerrainFrame} from './localTerrainFrame.ts';
export class LocalCanalMask{
 readonly canvas=document.createElement('canvas');
 readonly texture:THREE.CanvasTexture;
 constructor(){
  this.canvas.width=this.canvas.height=2048;
  this.texture=new THREE.CanvasTexture(this.canvas);
  this.texture.minFilter=THREE.NearestFilter;this.texture.magFilter=THREE.NearestFilter;
  this.texture.generateMipmaps=false;this.texture.flipY=false;
 }
 rebuild(segs:readonly ResolvedWaterwaySegment[],frame:LocalTerrainFrame,half:number):void{
  const c=this.canvas.getContext('2d');if(!c)return;
  const n=this.canvas.width,scale=n/(2*half);
  c.fillStyle='#000';c.fillRect(0,0,n,n);c.fillStyle='#fff';
  const a={x:0,y:0,z:0},b={x:0,y:0,z:0};
  for(const s of segs){
   // Mask anchors are geographic source endpoints projected to the same
   // physical plane as the terrain grid, not a second degrees-to-metres chart.
   frame.point(s.a.lat,s.a.lon,0,a);frame.point(s.b.lat,s.b.lon,0,b);
   const ax=a.x,az=a.z,bx=b.x,bz=b.z;
   // Do not discard extra terrain under absent coping at crossing/bank breaks.
   // The mask uses the finite wet width rather than an expanded bank margin.
   const ring=canalMaskFootprint(ax,az,bx,bz,s.halfW);if(!ring)continue;
   c.beginPath();
   ring.forEach(([x,z],i)=>{
    const px=(x+half)*scale,py=(z+half)*scale;
    if(i===0)c.moveTo(px,py);else c.lineTo(px,py);
   });
   c.closePath();c.fill();
  }
  this.texture.needsUpdate=true;
 }
 dispose(){this.texture.dispose();}
}

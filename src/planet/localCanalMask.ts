/**
 * File: src/planet/localCanalMask.ts — local terrain mask.
 * Purpose: rasterize actual visible canal footprints into a local terrain cutout.
 * Responsibility: remove coarse micro-terrain fragments from narrow constructed channels.
 * Dependencies: chunkCorridorTypes.ts, localTerrainFrame.ts, Three.js canvas texture.
 * Consumer: localEnvironment.ts; owns canvas/texture and CPU discard bitset, not channel geometry.
 * R96: detached raster publication and exact nearest-red CPU mask; depends on canalMaskPixels.ts.
 * Failure: missing 2D context, draw or readback failure preserves previous texture/pixels.
 * Tests: tests/local-canal-mask-transaction.ts; no GPU parity claim.
 * Units: WGS84 degrees, ENU metres, raster pixels. No permanent writes.
 * Non-responsibilities: hydraulic simulation, actual surveyed bank outlines.
 * v0.1.36: use the same local chart as terrain vertices; far segments clipped
 * by canvas, local finite ribbon approximation remains.
 * v0.1.48 canalMaskFootprint.ts removes the extra bank margin; tests/storey-mask-repair.ts.
 * Tests: tests/local-terrain-scale.ts chart mapping; visual mask parity pending.
 * Knowledge: planetary-continuity.md; CHANGELOG.md. R233 implemented via canalMaskSections.ts.
 * See tests/canal-bank-seams.ts, r233-audit.md. Coverage extends to solid wall centres only.
 * Invariants: no mask for unrendered canals, no whole-cell removal, no external calls.
 * Limitations: local patch only; texture resolution ~0.30 m at 620 m extent.
 */
import * as THREE from 'three';
import {CanalMaskPixels} from './canalMaskPixels.ts';
import {canalMaskSections} from './canalMaskSections.ts';
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import type {LocalTerrainFrame} from './localTerrainFrame.ts';
export class LocalCanalMask{
 private publishedCanvas=document.createElement('canvas');
 private pixels:CanalMaskPixels|null=null;
 get canvas():HTMLCanvasElement{return this.publishedCanvas;}
 readonly texture:THREE.CanvasTexture;
 constructor(){
  this.canvas.width=this.canvas.height=2048;
  this.texture=new THREE.CanvasTexture(this.canvas);
  this.texture.minFilter=THREE.NearestFilter;this.texture.magFilter=THREE.NearestFilter;
  this.texture.generateMipmaps=false;this.texture.flipY=false;
 }
 rebuild(segs:readonly ResolvedWaterwaySegment[],frame:LocalTerrainFrame,half:number):void{
  if(!Number.isFinite(half)||half<=0)throw new RangeError('Invalid canal mask extent');
  // Draw into a detached raster; a failed segment or readback cannot alter
  // the image or CPU discard decisions used by the currently published patch.
  const candidate=document.createElement('canvas');
  const n=candidate.width=candidate.height=2048,scale=n/(2*half);
  const c=candidate.getContext('2d');if(!c)throw new Error('Canal mask requires a 2D context');
  c.fillStyle='#000';c.fillRect(0,0,n,n);c.fillStyle='#fff';
  // Rasterize the wet ribbon and only the concrete that actually exists.
  for(const ring of canalMaskSections(segs,frame)){
   c.beginPath();
   ring.forEach(([x,z],i)=>{
    const px=(x+half)*scale,py=(z+half)*scale;
    if(i===0)c.moveTo(px,py);else c.lineTo(px,py);
   });
   c.closePath();c.fill();
  }
  // Empty masks require no RGBA readback. A nonempty raster is packed before publication.
  const pixels=segs.length?new CanalMaskPixels(n,half,c.getImageData(0,0,n,n).data):null;
  this.publishedCanvas=candidate;this.pixels=pixels;
  this.texture.image=candidate;this.texture.needsUpdate=true;
 }
 /** CPU mirror of the current shader discard mask. */
 isMasked(eastM:number,southM:number):boolean{return this.pixels?.contains(eastM,southM)??false;}
 dispose(){this.texture.dispose();}
}

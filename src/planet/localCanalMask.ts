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
 * R235 adds canalTerrainGrade.ts field with shared polygon publication;
 * requireMaskedGrade fails explicitly if the exact raster has no grade owner.
 * R236 exposes bounded dry transition and finite edge discovery from the same
 * grade index, no second geometry owner. terrainConstraintIntersection.ts (type).
 * See tests/local-canal-mask-transaction.ts, r235-audit.md and r236-audit.md.
 * Invariants: no mask for unrendered canals, no whole-cell removal, no external calls.
 * Limitations: local patch only; texture resolution ~0.30 m at 620 m extent.
 * R237 integration and dependencies in artifacts/r237-audit.md and CHANGELOG.md.
 */
import * as THREE from 'three';
import {CanalMaskPixels} from './canalMaskPixels.ts';
import {canalGradeSections} from './canalMaskSections.ts';
import {CanalTerrainGradeField} from './canalTerrainGrade.ts';
import type {ConstraintTriangle} from './terrainConstraintIntersection.ts';
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import type {LocalTerrainFrame} from './localTerrainFrame.ts';
export class LocalCanalMask{
 private publishedCanvas=document.createElement('canvas');
 private pixels:CanalMaskPixels|null=null;
 private gradeField:CanalTerrainGradeField|null=null;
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
  // Raster and grade index derive from the same detached polygon snapshot.
  const sections=[...canalGradeSections(segs,frame)];
  const grades=new CanalTerrainGradeField(sections,half,n);
  for(const {ring} of sections){
   c.beginPath();
   ring.forEach(([x,z],i)=>{
    const px=(x+half)*scale,py=(z+half)*scale;
    if(i===0)c.moveTo(px,py);else c.lineTo(px,py);
   });
   c.closePath();c.fill();
  }
  // Empty masks require no RGBA readback. A nonempty raster is packed before publication.
  const pixels=segs.length?new CanalMaskPixels(n,half,c.getImageData(0,0,n,n).data):null;
  this.publishedCanvas=candidate;this.pixels=pixels;this.gradeField=grades;
  this.texture.image=candidate;this.texture.needsUpdate=true;
 }
 /** CPU mirror of the current shader discard mask. */
 isMasked(eastM:number,southM:number):boolean{return this.pixels?.contains(eastM,southM)??false;}
 /** Only an actual masked location may acquire a hidden land-sheet grade.
  * An unmatched covered pixel is an invalid ownership transaction, not dry land. */
 requireMaskedGrade(eastM:number,southM:number):number{
  if(!this.isMasked(eastM,southM))throw Error('Canal grade requested outside mask');
  const grade=this.gradeField?.gradeAt(eastM,southM)??null;
  if(grade===null)throw Error('Masked canal vertex has no finite grade owner');
  return grade;
 }
 /** Finite edge refinement uses the same published polygon index, not raster sampling. */
 touchesBoundary(triangle:ConstraintTriangle):boolean{return this.gradeField?.touchesBoundary(triangle)??false;}
 /** Only exterior dry samples may consume this compact grade constraint. */
 landTransitionAt(eastM:number,southM:number){return this.gradeField?.landTransitionAt(eastM,southM)??null;}
 dispose(){this.texture.dispose();this.gradeField=null;}
}

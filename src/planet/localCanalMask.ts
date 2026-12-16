/**
 * R248 exposes finite rings from the existing atomic grade snapshot, not a second mask.
 * R242 exposes continuous bed constraint for localEnvironment.ts. Texture still owns ocean exclusion, not ground visibility.
 * src/planet/localCanalMask.ts — transient L3 channel cutout publication.
 * LocalCanalMask owns a stable R8 texture and CPU field for ./localEnvironment.ts
 * and its ocean handoff. No hydraulic simulation, authored width or terrain edits.
 * Dependencies below map WGS84 to local east/south metres and finite ASL grades.
 * rebuild prepares detached state, throws before publication on invalid inputs.
 * Queries share one generation. dispose releases texture and query state.
 * Deterministic, no external data. GPU precision and subpixel corners limited.
 * Implemented R239 replacing R96 nearest canvas. tests/local-canal-mask-transaction.ts,
 * tests/canal-edge-continuity.ts, artifacts/r239-audit.md, CHANGELOG.md.
 */
import {buildCanalDistance} from './canalMaskDistance.ts';
import * as THREE from 'three';
import {CanalMaskPixels} from './canalMaskPixels.ts';
import {canalGradeSections} from './canalMaskSections.ts';
import {CanalTerrainGradeField} from './canalTerrainGrade.ts';
import type {ConstraintTriangle} from './terrainConstraintIntersection.ts';
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import type {LocalTerrainFrame} from './localTerrainFrame.ts';
const SIDE=2048;
export class LocalCanalMask{
 private pixels:CanalMaskPixels|null=null;
 private gradeField:CanalTerrainGradeField|null=null;
 readonly texture=new THREE.DataTexture(new Uint8Array(SIDE*SIDE),SIDE,SIDE,THREE.RedFormat);
 constructor(){
  // R8 data stays linear. Minification must use the same contour as magnification.
  this.texture.minFilter=this.texture.magFilter=THREE.LinearFilter;
  this.texture.generateMipmaps=false;
  this.texture.flipY=false;
  this.texture.needsUpdate=true;
 }
 rebuild(segs:readonly ResolvedWaterwaySegment[],frame:LocalTerrainFrame,half:number):void{
  if(!Number.isFinite(half)||half<=0)throw new RangeError('Invalid canal mask extent');
  // Build one snapshot for support, terrain refinement and both renderers.
  const sections=[...canalGradeSections(segs,frame)];
  const grades=new CanalTerrainGradeField(sections,half,SIDE);
  const data=buildCanalDistance(sections,SIDE,half);
  const pixels=new CanalMaskPixels(SIDE,half,data);
  // Keep shader references stable. Failed builds cannot mutate previous bytes.
  this.texture.image={data,width:SIDE,height:SIDE};
  this.pixels=pixels;
  this.gradeField=grades;
  this.texture.needsUpdate=true;
 }
 /** Geometry constraint: never discard the underlying terrain. */
 bedAt(eastM:number,southM:number,raw:number){return this.gradeField?.bedAt(eastM,southM,raw)??null;}
 /** CPU mirror of the current ocean exclusion and conservative dry support mask. */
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
 /** Same transactional snapshot supplies actual breakline rings to the mesh. */
 boundaryRings(triangle:ConstraintTriangle){return this.gradeField?[...this.gradeField.boundaryRings(triangle)]:[];}
 /** Only exterior dry samples may consume this compact grade constraint. */
 landTransitionAt(eastM:number,southM:number){return this.gradeField?.landTransitionAt(eastM,southM)??null;}
 dispose(){this.texture.dispose();this.pixels=null;this.gradeField=null;}
}

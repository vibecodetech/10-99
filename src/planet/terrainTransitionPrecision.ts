/**
 * src/planet/terrainTransitionPrecision.ts — L3 finite edge bracket.
 * Pure numeric topology helper; depends on no runtime modules. Caller
 * terrainBoundaryMesh.ts owns all sampled vertices and shared indices.
 * Consumers tests/terrain-transition-precision.ts. Chart metres/labels.
 * Does not remove triangles, infer multiple contours or change classification.
 * Finite-feature edges use 2 mm tolerance (14 iterations maximum); ordinary
 * edges retain 53.6 mm and eight iterations. Float32 chart limits enforced.
 * R247 candidate. See artifacts/r247-surface-precision-audit.md and CHANGELOG.md.
 */
type Point=readonly [number,number];
type Labelled={label:number};
export function terrainTransitionBracket<T extends Labelled>(
 a:Point,b:Point,leftLabel:number,probe:(x:number,z:number)=>T,finiteFeature:boolean
):{a:Point;b:Point;left?:T;right?:T}{
 if(![...a,...b,leftLabel].every(Number.isFinite))throw RangeError('Invalid terrain transition bracket');
 const tolerance=finiteFeature?.002:.0536,limit=finiteFeature?14:8;
 let left:T|undefined,right:T|undefined;
 // Preserve the shared Float32 chart. Never append duplicate rounded points.
 for(let step=0;step<limit&&(a[0]-b[0])**2+(a[1]-b[1])**2>tolerance**2;step++){
  const x=Math.fround((a[0]+b[0])/2),z=Math.fround((a[1]+b[1])/2);
  if((x===a[0]&&z===a[1])||(x===b[0]&&z===b[1]))break;
  const sample=probe(x,z);
  if(sample.label===leftLabel){a=[x,z];left=sample;}
  else{b=[x,z];right=sample;}
 }
 return {a,b,left,right};
}

/**
 * File: src/planet/terrainBoundarySubdivision.ts — conforming transition subdivision.
 * L3 CPU topology. Owns triangle index passes and edge sharing, no source,
 * collision, shading, elevation or GPU allocations. Pure except midpoint callback.
 * Public subdivideBoundaries. No imports. Caller ./terrainBoundaryMesh.ts owns
 * vertex storage and stable material labels. Dimensionless indices and counts.
 * Deterministic cyclic winding. Each pass is admitted as a whole before sampling.
 * A dense patch keeps its last complete subdivision to bound subsequent search.
 * R236: optional finite feature predicate marks homogeneous triangles before
 * midpoint sampling. Caller terrainBoundaryMesh.ts supplies indexed canal boundaries.
 * Exceptions abort detached construction; budget still bounds unresolved features.
 * Tests tests/terrain-feature-refinement.ts; r236-audit.md. Implemented.
 * Tests tests/terrain-boundary-mesh.ts and tests/coastal-building-ground.ts.
 * R222 implemented. See artifacts/r222-terrain-audit.md and CHANGELOG.md.
 * R237 integration and dependencies in artifacts/r237-audit.md and CHANGELOG.md.
 */
export function subdivideBoundaries(input:ArrayLike<number>,rounds:number,labels:readonly number[],
 midpoint:(a:number,b:number)=>number,featureTouches?:(a:number,b:number,c:number)=>boolean):ArrayLike<number>{
 let triangles=input;
 // Reserve the complete remaining transition budget. No per-cell early
 // exits are permitted, since those would leave hanging edges at the limit.
 for(let pass=0;pass<rounds;pass++){
  const stride=labels.length;
  const key=(a:number,b:number)=>Math.min(a,b)*stride+Math.max(a,b);
  const marked=new Map<number,number>();
  for(let k=0;k<triangles.length;k+=3){
   const a=triangles[k],b=triangles[k+1],c=triangles[k+2];
   // Sampled labels alone miss narrow channels entirely inside one triangle.
   if(labels[a]===labels[b]&&labels[b]===labels[c]&&!featureTouches?.(a,b,c))continue;
   marked.set(key(a,b),-1);marked.set(key(b,c),-1);marked.set(key(c,a),-1);
  }
  // The next pass may use seven vertices per input plus two center fans
  // per input vertex at triple junctions. Keep a separate base-grid cap.
  if(!marked.size||stride+marked.size>24576)break;
  for(const edge of marked.keys())marked.set(edge,midpoint(Math.floor(edge/stride),edge%stride));
  const out:number[]=[];
  // Rotate a partly marked triangle to start at a split edge. New edges
  // belong to both incident faces, even when the neighbor is homogeneous.
  function emit(a:number,b:number,c:number,p:number,q?:number,r?:number){
   if(q===undefined&&r===undefined)out.push(a,p,c,p,b,c);
   else if(q!==undefined&&r!==undefined)out.push(a,p,r,p,b,q,r,q,c,p,q,r);
   else if(q!==undefined)out.push(p,b,q,a,p,q,a,q,c);
   else if(r!==undefined)out.push(a,p,r,p,b,c,p,c,r);
  }
  for(let k=0;k<triangles.length;k+=3){
   const a=triangles[k],b=triangles[k+1],c=triangles[k+2];
   const p=marked.get(key(a,b)),q=marked.get(key(b,c)),r=marked.get(key(c,a));
   if(p!==undefined)emit(a,b,c,p,q,r);
   else if(q!==undefined)emit(b,c,a,q,r,p);
   else if(r!==undefined)emit(c,a,b,r,p,q);
   else out.push(a,b,c);
  }
  triangles=out;
 }
 return triangles;
}

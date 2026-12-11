/**
 * File: src/planet/terrainGridTopology.ts — sampled wet/dry grid connectivity.
 * L3 mesh topology; owns main-grid indices, not source sampling, elevations,
 * collision, skirts, winding correction or storage. No imports; consumers:
 * terrainTile.ts and tests/terrain-grid-topology.ts. Grid indices and booleans.
 * Deterministic for a fixed sampler; only checkerboard cells request a center
 * query. Retain legacy diagonal everywhere else; preserve edge connectivity
 * and fixed index count. Scratch flags occupy the existing normal attribute
 * before normal computation; caller must overwrite them before publication.
 * Not constrained coastline triangulation: features between samples may vanish.
 * Fail explicitly on incompatible buffer layout. No IO or persistent mutation.
 * KB r183-terrain-topology-audit.md; CHANGELOG v0.1.142-alpha baseline. Candidate.
 */
/** Emit both triangles per cell; center classification resolves saddle ambiguity. */
export function writeTerrainGridIndices(indices:Uint32Array,segments:number,wetScratch:Float32Array,centerWet:(row:number,col:number)=>boolean):number {
  const side=segments+1;
  if(!Number.isSafeInteger(segments)||segments<1||indices.length!==segments*segments*6||wetScratch.length<side*side*3)
    throw new RangeError('Invalid terrain grid topology buffers');
  let ptr=0;
  for(let row=0;row<segments;row++)for(let col=0;col<segments;col++){
    const a=row*side+col,b=a+1,c=a+side,d=c+1;
    const aw=wetScratch[a*3]===1,bw=wetScratch[b*3]===1,cw=wetScratch[c*3]===1,dw=wetScratch[d*3]===1;
    // Only opposite-corner pairs create an ambiguous wet/dry connection.
    const alternate=aw===dw&&bw===cw&&aw!==bw&&centerWet(row,col)===bw;
    if(alternate){
      // Connect b-c when the center belongs to their class; same winding.
      indices[ptr++]=a;indices[ptr++]=b;indices[ptr++]=c;
      indices[ptr++]=b;indices[ptr++]=d;indices[ptr++]=c;
    }else{
      // Preserve the original a-d triangulation in every other case.
      indices[ptr++]=a;indices[ptr++]=b;indices[ptr++]=d;
      indices[ptr++]=a;indices[ptr++]=d;indices[ptr++]=c;
    }
  }
  return ptr;
}

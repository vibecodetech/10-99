/**
 * File: src/planet/oceanPatchTopology.ts — polar water mesh index ownership.
 * L3 presentation; owns outward-facing triangle indices, not vertices, wave
 * physics, bathymetry, shoreline classification, IO or scene lifecycle.
 * Dependencies: none. Consumer: src/planet/oceanSystem.ts.
 * Public: buildOceanIndices. Ring/sector counts are unitless; positions use
 * east/up/south metres. Ring zero contains coincident center vertices.
 * Invariant: every nondegenerate triangle faces positive up; omit the
 * collapsed half of each center quad. Deterministic, no external state.
 * Failure: reject invalid or excessive mesh dimensions before allocation.
 * Tests: tests/ocean-patch-topology.ts. KB: r224-video-audit.md; R224 staging.
 */
export function buildOceanIndices(rings:number, sectors:number):Uint32Array {
  if(!Number.isInteger(rings)||!Number.isInteger(sectors)||rings<1||sectors<3||
     (rings+1)*(sectors+1)>1_000_000)throw new RangeError('Invalid ocean topology dimensions');
  // Ring zero shares a position; emit just one nondegenerate fan triangle.
  const stride=sectors+1;
  const indices=new Uint32Array(sectors*(rings*2-1)*3);
  let cursor=0;
  for(let ring=0;ring<rings;ring++){
    for(let sector=0;sector<sectors;sector++){
      const a=ring*stride+sector,b=a+1,c=a+stride,d=c+1;
      // East/up/south is right-handed. Reverse the legacy downward winding.
      if(ring!==0){indices[cursor++]=a;indices[cursor++]=b;indices[cursor++]=c;}
      indices[cursor++]=b;indices[cursor++]=d;indices[cursor++]=c;
    }
  }
  return indices;
}

/**
 * File: src/geospatial/globalLandMaskQuery.ts — indexed global land/water query.
 * L2 read-only source classification; no height synthesis, acquisition, renderer,
 * persistence or IO. Depends on caller's immutable admitted index; consumers
 * globalLandMask.ts, tests/global-land-mask.ts. Degrees; angular distance capped
 * at 4 degrees, not surveyed metre distance. Deterministic bounded cell search.
 * At poles and dateline use limiting parity; invalid input fails explicitly.
 * Does not resolve inland waterways or exact canal widths. Source generalization
 * remains; no world-scale alteration. Knowledge artifacts/r178-orbit-audit.md;
 * R179: preserve representable non-seam coordinates and visit nearest cells first.
 * Tests tests/global-land-mask-precision.ts via tests/global-land-mask.ts.
 * Knowledge artifacts/r179-land-query-audit.md; CHANGELOG v0.1.141-alpha (baseline).
 * Status: uncommitted scoped repair; hosted and GPU validation pending.
 */
export interface GlobalLandMaskIndex{
 readonly vertices:ReadonlyArray<number>|Float64Array;
 readonly offsets:ReadonlyArray<number>|Uint32Array;
 readonly edges:ReadonlyArray<number>|Uint32Array;
 readonly inside:string;
}
// Central cells generally contain the closest shoreline; retain the full bounded
// neighborhood but tighten the existing conservative distance bound sooner.
const CELL_OFFSETS = [0, -1, 1, -2, 2] as const;

export function queryGlobalLandMask(index:GlobalLandMaskIndex,latDeg:number,lonDeg:number){
  // Admit finite geodetic input and normalize longitude at the periodic seam.
  if(!Number.isFinite(latDeg)||Math.abs(latDeg)>90||!Number.isFinite(lonDeg))throw new RangeError('Invalid global land coordinate');
  // Reduce only by the period, without adding 180/360 to an already small
  // coordinate. The old shifted modulo rounded valid binary64 points across
  // exact source boundaries (including Greenwich and the antimeridian).
  const wrapped=lonDeg%360;
  const lon=wrapped>=180?wrapped-360:wrapped< -180?wrapped+360:wrapped;
  // Pole and seam closure edges are not physical shorelines. Evaluate the
  // limiting interior side for parity, preserving canonical seam identity.
  const x=lon===-180?-180+1e-10:lon;
  // Only the exact poles require the limiting convention; preserve all other
  // admitted latitudes rather than clamping a finite strip of the source.
  const y=latDeg===-90?-90+1e-10:latDeg===90?90-1e-10:latDeg;
  const col=Math.min(179,Math.floor((x+180)/2)),row=Math.min(89,Math.floor((y+90)/2)),cell=row*180+col;
  const cx=-179+col*2,cy=-89+row*2,{vertices,offsets,edges}=index;
  let inside=index.inside[cell]==='1';
  // Start at the precomputed source classification of this cell centre.
  // Count crossings along the vertical leg, then along the horizontal leg.
  // Half-open edge admission avoids double-counting shared polygon vertices.
  for(let j=offsets[cell];j<offsets[cell+1];j++){
    const i=edges[j]*2,a=vertices[i],b=vertices[i+1],c=vertices[i+2],d=vertices[i+3];
    if((a>cx)!==(c>cx)){
      const cross=b+(d-b)*(cx-a)/(c-a);
      if((cross>cy)!==(cross>y))inside=!inside;
    }
    if((b>y)!==(d>y)){
      const cross=a+(c-a)*(y-b)/(d-b);
      if((cross>cx)!==(cross>x))inside=!inside;
    }
  }
  // Distance is a bounded angular approximation, not an ellipsoidal survey.
  // The existing fallback height bands saturate by 3.8 degrees. Cap at 4
  // degrees to bound work globally, including the middle of the Pacific.
  let best=16;
  for(const dy of CELL_OFFSETS){
    const rr=row+dy;if(rr<0||rr>=90)continue;
    const minY=-90+rr*2,maxY=minY+2,oy=y<minY?minY-y:y>maxY?y-maxY:0;
    if(oy*oy>best)continue;
    for(const dx of CELL_OFFSETS){
      const unwrapped=col+dx,cc=(unwrapped+180)%180,minX=-180+unwrapped*2,maxX=minX+2;
      const ox=x<minX?minX-x:x>maxX?x-maxX:0;
      if(ox*ox+oy*oy>best)continue;
      const localX=x-360*Math.floor(unwrapped/180),id=rr*180+cc;
      for(let j=offsets[id];j<offsets[id+1];j++){
        const i=edges[j]*2,a=vertices[i],b=vertices[i+1],c=vertices[i+2],d=vertices[i+3];
        // Artificial seam and pole closures are required for parity but are
        // not a coast. Do not create false distance minima there.
        if((a===c&&Math.abs(a)===180)||(Math.abs(b)>89.999999&&Math.abs(d)>89.999999))continue;
        const ex=c-a,ey=d-b,len=ex*ex+ey*ey;
        const t=len===0?0:Math.max(0,Math.min(1,((localX-a)*ex+(y-b)*ey)/len));
        const dist=(a+t*ex-localX)**2+(b+t*ey-y)**2;
        if(dist<best)best=dist;
      }
    }
  }
  const distance=Math.sqrt(best);
  return {signedDistDeg:inside?distance:-distance,isLand:inside,distanceCapped:best===16,continent:inside?'Land':'Ocean'};
}

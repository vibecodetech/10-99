/**
 * File: src/world/nativeTerrainBilinear.ts — validity-aware native interpolation.
 * L2 research; owns numerical weighting only. Depends on finite, bounded native
 * indices from caller and a node callback returning source-datum metres/null.
 * Consumers maskedRegionalHeightfield.ts, regionalHeightfieldMosaic.ts,
 * maskedRegionalHeightfieldMosaic.ts. Public sampleNativeTerrainBilinear.
 * Zero-weight nodes are not read; nonzero-weight missing nodes invalidate result.
 * No fill, renormalization, coordinate conversion, cache, I/O ownership or rendering.
 * Deterministic; propagates node errors. Existing arithmetic order preserved.
 * Tests tests/masked-regional-heightfield.ts, masked-terrain-query-batch.ts,
 * regional-heightfield-mosaic.ts, masked-regional-heightfield-mosaic.ts.
 * R47/R50/R54/R55 registers, world-reconstruction.md. Experimental.
 */
export function sampleNativeTerrainBilinear(x:number,y:number,node:(row:number,col:number)=>number|null):number|null{
 const r=Math.floor(y),k=Math.floor(x),fx=x-k,fy=y-r;
 // Read exactly the contributing corners; never borrow a missing elevation.
 const a=node(r,k);if(a===null)return null;
 const b=fx===0?a:node(r,k+1);if(b===null)return null;
 if(fy===0)return a*(1-fx)+b*fx;
 const d=node(r+1,k);if(d===null)return null;
 const e=fx===0?d:node(r+1,k+1);if(e===null)return null;
 return (a*(1-fx)+b*fx)*(1-fy)+(d*(1-fx)+e*fx)*fy;
}

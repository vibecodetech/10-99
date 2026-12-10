/**
 * File: src/world/asyncNativeTerrainBilinear.ts — bounded asynchronous native corner access.
 * L2 research; depends on nativeTerrainBilinear.ts; consumers asyncMaskedRegionalHeightfield.ts,
 * asyncGeoidUndulationGrid.ts, asyncMaskedRegionalHeightfieldMosaic.ts, asyncNativeTerrainBatch.ts. Exports
 * nativeTerrainCorners, interpolateNativeTerrainCorners, sampleAsyncNativeTerrainBilinear.
 * Native index units and source metres; sequential nonzero-weight corner reads, null short circuit.
 * Owns no I/O, cache, coordinates, scheduling or physics; arithmetic remains in shared scalar helper.
 * Propagates errors/cancellation; caller supplies validated coordinates and cancellation check.
 * Tests authenticated-terrain-range.ts, async-geoid-normalization.ts; R60 register. Experimental.
 */
import {sampleNativeTerrainBilinear} from './nativeTerrainBilinear.ts';
/** Enumerate exactly the corners used by the scalar weighting contract, in its read order. */
export function nativeTerrainCorners(x:number,y:number):[number,number][]{
 const r=Math.floor(y),k=Math.floor(x),corners:[number,number][]=[[r,k]];
 if(x!==k)corners.push([r,k+1]);
 if(y!==r){corners.push([r+1,k]);if(x!==k)corners.push([r+1,k+1]);}
 return corners;
}
/** Evaluate already acquired ordered corners using the unchanged scalar arithmetic. */
export function interpolateNativeTerrainCorners([x,y]:readonly [number,number],values:readonly number[]):number|null{
 let index=0;
 return sampleNativeTerrainBilinear(x,y,()=>{
  const value=values[index++];if(value===undefined)throw new Error('Unresolved native corner');return value;
 });
}
/** Preserve scalar short-circuit and cancellation order while awaiting nodes. */
export async function sampleAsyncNativeTerrainBilinear(x:number,y:number,node:(r:number,c:number)=>Promise<number|null>,check:()=>void){
 const values:number[]=[];
 for(const [row,col] of nativeTerrainCorners(x,y)){check();const v=await node(row,col);check();if(v===null)return null;values.push(v);}
 return interpolateNativeTerrainCorners([x,y],values);
}

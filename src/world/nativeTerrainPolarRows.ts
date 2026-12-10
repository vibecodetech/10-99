/**
 * File: src/world/nativeTerrainPolarRows.ts — bounded exact-pole admission.
 * L2 research; owns enumeration and budget of native rows at ±90°; no I/O,
 * interpolation, storage, vertical transformation or physical authority.
 * Direct consumers regionalHeightfield.ts, maskedTerrainLayout.ts,
 * nativeTerrainMosaicGrid.ts and maskedTerrainResolutionTiers.ts; masked
 * synchronous/asynchronous readers consume the layout polarRows contract.
 * Public NativePole, MAX_NATIVE_TERRAIN_NODES, nativePoleRows, nativePoleRow,
 * nativePoleNodeChecks. WGS84 degrees, native integer row/column.
 * A physical pole has one height/mask regardless of longitude. Every stored
 * representation in a reader must be checked; no approximate polar snapping.
 * Pole work is bounded by the existing 100M-node native pack contract; R78
 * removes the separate 16384-node cap. RHE2 readers validate contiguous tile rows.
 * Deterministic, no state. Tests terrain-polar-ownership.ts, terrain-polar-bulk.ts; R77/R78 registers,
 * world-reconstruction.md. Experimental only.
 */
type PolarMeta={readonly bounds:readonly [number,number,number,number];readonly width:number;readonly height:number};
export type NativePole=90|-90;
export const MAX_NATIVE_TERRAIN_NODES=100_000_000;
/** Exact geographic endpoints only; near-pole sample centres are distinct. */
export function nativePoleRows(meta:PolarMeta):readonly {pole:NativePole;row:number}[]{
 const rows:{pole:NativePole;row:number}[]=[];
 if(meta.bounds[1]===90)rows.push({pole:90,row:0});
 if(meta.bounds[0]===-90)rows.push({pole:-90,row:meta.height-1});
 return rows;
}
/** The exact pole is represented by the first native column of its row. */
export function nativePoleRow(meta:PolarMeta,lat:number):number|null{
 if(lat===90&&meta.bounds[1]===90)return 0;
 if(lat===-90&&meta.bounds[0]===-90)return meta.height-1;
 return null;
}
/** Preflight all pole rows before reading any payload; no dense global grid. */
export function nativePoleNodeChecks(meta:PolarMeta,fail:(message:string)=>never){
 const rows=nativePoleRows(meta);
 if(!Number.isSafeInteger(meta.width)||!Number.isSafeInteger(meta.height)||meta.width<2||meta.height<2||meta.width*meta.height>MAX_NATIVE_TERRAIN_NODES)return fail('polar validation budget exceeded');
 return rows;
}

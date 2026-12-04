/**
 * File: src/world/nativeTerrainResolutionOverlap.ts — bounded nested lattice overlap.
 * L2/L3 experimental; owns geometric pairing of coincident native coarse/fine
 * sample nodes in a compact common longitude chart. No source admission, height
 * reads, datum changes, weighting, resampling, rendering or physical authority.
 * Depends on maskedTerrainLayout.ts (metadata), nativeTerrainLongitudeChart.ts
 * (placement supplied by caller); consumer maskedTerrainResolutionTiers.ts.
 * Public planNativeResolutionOverlap, nativeResolutionOverlapNodes, nativeSpacing.
 * WGS84 sample-centre degrees; native integer row/column. Fine-to-coarse ratios
 * must be integral and strictly increasing on both axes; overlapping lattices
 * must share phase. Every coincident coarse node is compared by consumers.
 * No assumed interpolation agreement between shared nodes; disjoint coverage
 * does not certify a seam. Deterministic; nonnested overlap, excessive or
 * unrepresentable phase fails explicitly. R73 register, terrain-mixed-resolution.ts.
 */
import type {MaskedHeightfieldMeta} from './maskedTerrainLayout.ts';

type Pack={readonly meta:MaskedHeightfieldMeta};
type Interval=readonly [number,number];
export type NativeResolutionOverlap<P>={fine:P;coarse:P;rowOffset:number;colOffset:number;rowRatio:number;colRatio:number;r0:number;r1:number;c0:number;c1:number;count:number};
const fail=(message:string):never=>{throw new RangeError('RHE2 resolution tiers: '+message);};
const ALIGN_EPS=1e-9;
/** Native axes retain original sample centres, not nominal raster pixel edges. */
export function nativeSpacing(m:MaskedHeightfieldMeta):readonly [number,number]{
 return [(m.bounds[3]-m.bounds[2])/(m.width-1),(m.bounds[1]-m.bounds[0])/(m.height-1)];
}
/** Limit admission to exact representable integer ratios and phase. */
function alignedIndex(value:number):number{
 const i=Math.round(value);
 if(!Number.isSafeInteger(i)||Math.abs(i-value)>ALIGN_EPS)return fail('non-nested grid ratio or phase');
 return i;
}
/** Preflight one cross-tier pair. Ratios are checked even for disjoint packs. */
export function planNativeResolutionOverlap<P extends Pack>(fine:P,coarse:P,place:(interval:Interval)=>Interval):NativeResolutionOverlap<P>|null{
 const f=fine.meta,c=coarse.meta,[fx,fy]=nativeSpacing(f),[cx,cy]=nativeSpacing(c);
 const colRatio=alignedIndex(cx/fx),rowRatio=alignedIndex(cy/fy);
 if(colRatio<2||rowRatio<2)return fail('priority requires strictly finer nested grids on both axes');
 const [fs,fn,fw,fe]=f.bounds,[cs,cn,cw,ce]=c.bounds;
 const [fwest,feast]=place([fw,fe]),[cwest,ceast]=place([cw,ce]);
 // A tiny representational mismatch is admitted by the same strict phase
 // gate, not used as a geographic tolerance or resampling halo.
 const eps=4*Number.EPSILON*Math.max(1,Math.abs(fwest),Math.abs(feast),Math.abs(cwest),Math.abs(ceast),Math.abs(fn),Math.abs(cn));
 if(Math.max(fs,cs)>Math.min(fn,cn)+eps||Math.max(fwest,cwest)>Math.min(feast,ceast)+eps)return null;
 const rowOffset=alignedIndex((fn-cn)/fy),colOffset=alignedIndex((cwest-fwest)/fx);
 // Coarse indices whose exact corresponding fine indices are inside both packs.
 const r0=Math.max(0,Math.ceil(-rowOffset/rowRatio)),r1=Math.min(c.height-1,Math.floor((f.height-1-rowOffset)/rowRatio));
 const c0=Math.max(0,Math.ceil(-colOffset/colRatio)),c1=Math.min(c.width-1,Math.floor((f.width-1-colOffset)/colRatio));
 if(r1<r0||c1<c0)return fail('overlapping tiers have no coincident native nodes');
 const count=(r1-r0+1)*(c1-c0+1);
 if(!Number.isSafeInteger(count))return fail('unrepresentable overlap');
 return {fine,coarse,rowOffset,colOffset,rowRatio,colRatio,r0,r1,c0,c1,count};
}
/** Enumerate bounded coarse nodes once; paired fine nodes remain native indices. */
export function* nativeResolutionOverlapNodes<P>(pairs:readonly NativeResolutionOverlap<P>[]){
 for(const p of pairs)for(let r=p.r0;r<=p.r1;r++)for(let c=p.c0;c<=p.c1;c++)yield {fine:p.fine,coarse:p.coarse,fineRow:p.rowOffset+r*p.rowRatio,fineCol:p.colOffset+c*p.colRatio,coarseRow:r,coarseCol:c};
}

/**
 * File: src/world/maskedTerrainMosaicOwnership.ts — shared masked native mosaic admission.
 * L2/L3 research; owns canonical source order, same-product compatibility, native
 * placement, bounded overlap plan and owner selection. No payload I/O, cache,
 * scheduling, datum conversion, resampling, rendering or physical integration.
 * Depends on maskedTerrainLayout.ts, nativeTerrainMosaicGrid.ts, nativeTerrainMosaicOwnership.ts; consumers
 * maskedRegionalHeightfieldMosaic.ts, asyncMaskedRegionalHeightfieldMosaic.ts.
 * R73: canonicalMaskedMosaicPacks and MAX_MASKED_OVERLAP_NODES also serve
 * maskedTerrainResolutionTiers.ts, preserving source compatibility across tiers.
 * Exports MAX_MASKED_MOSAIC_PACKS, maskedMosaicFailure, planMaskedMosaic,
 * maskedMosaicOverlapNodes. R72 exposes explicit bounded longitude chart; conventional geographic bounds remain.
 * Native indices and WGS84 degrees; <=64 packs,
 * <=1M duplicated-node comparisons, no dense union. R77 compares exact-pole pack representatives. Strict identical mask/value
 * policy is enforced by consumers before publishing any sampler. Source SHA order
 * independent of arrival; strict grid phase remains conservative at fine spacing.
 * Explicit RangeError for incompatibility, unknown identity or budget violation.
 * Tests masked-regional-heightfield-mosaic.ts, async-masked-terrain-mosaic.ts;
 * R55/R64 register, world-reconstruction.md, CHANGELOG.md. Experimental.
 */
import type {MaskedHeightfieldMeta} from './maskedTerrainLayout.ts';
import {placeNativeTerrainPacks} from './nativeTerrainMosaicGrid.ts';

import {planNativeMosaicOwnership,type NativeMosaicIntersection} from './nativeTerrainMosaicOwnership.ts';

export const MAX_MASKED_MOSAIC_PACKS=64;
export const MAX_MASKED_OVERLAP_NODES=1_000_000;
export const maskedMosaicFailure=(message:string):never=>{throw new RangeError('RHE2 mosaic: '+message);};
type Pack={readonly meta:MaskedHeightfieldMeta};


/** Preserve the same-product/datum policy across every admitted resolution. */
export function canonicalMaskedMosaicPacks<P extends Pack>(input:readonly P[]):P[]{
 if(!Array.isArray(input)||!input.length||input.length>MAX_MASKED_MOSAIC_PACKS)return maskedMosaicFailure('invalid pack count');
 const packs=[...input].sort((a,b)=>a.meta.sourceSha256<b.meta.sourceSha256?-1:a.meta.sourceSha256>b.meta.sourceSha256?1:0);
 const first=packs[0].meta,ids=packs.map(p=>p.meta.sourceSha256);
 if(new Set(ids).size!==ids.length)return maskedMosaicFailure('duplicate source identity');
 for(const {meta:m} of packs){
  if(m.productId!==first.productId||m.surfaceKind!==first.surfaceKind||m.verticalDatum!==first.verticalDatum||m.horizontalCrs!==first.horizontalCrs||m.verticalUnit!==first.verticalUnit||m.sourceRegistration!==first.sourceRegistration||m.attribution!==first.attribution||m.admission!=='research-only')return maskedMosaicFailure('incompatible source contract');
 }
 return packs;
}

/** Validate all pairwise work before admitting any explicit overlap node reads. */
export function planMaskedMosaic<P extends Pack>(input:readonly P[]){
 const packs=canonicalMaskedMosaicPacks(input),first=packs[0].meta,ids=packs.map(p=>p.meta.sourceSha256);
 const {placements,bounds,longitudeChart,locate,period,polarRows}=placeNativeTerrainPacks(packs,maskedMosaicFailure);
 // R74/R75: preflight physical endpoint aliases with the ordinary pairs.
 const {intersections,compared,owner}=planNativeMosaicOwnership(placements,period,MAX_MASKED_OVERLAP_NODES,maskedMosaicFailure,polarRows);
 const metadata=Object.freeze({bounds,longitudeChart,horizontalCrs:first.horizontalCrs,verticalUnit:first.verticalUnit,verticalDatum:first.verticalDatum,surfaceKind:first.surfaceKind,productId:first.productId,sourceSha256:Object.freeze(ids),admission:'research-only' as const});
 return {placements,intersections,compared,locate,owner,metadata};
}

/** Walk bounded overlap blocks lazily; retain the existing tile-local order. */
export function* maskedMosaicOverlapNodes<P extends Pack>(intersections:readonly NativeMosaicIntersection<P>[]){
 for(const {p,q,r0,r1,c0,c1} of intersections){
  const block=Math.min(p.pack.meta.tileCells,q.pack.meta.tileCells);
  for(let y=r0;y<=r1;y+=block)for(let x=c0;x<=c1;x+=block){
   for(let r=y;r<=Math.min(r1,y+block-1);r++)for(let c=x;c<=Math.min(c1,x+block-1);c++)yield {p,q,r,c};
  }
 }
}

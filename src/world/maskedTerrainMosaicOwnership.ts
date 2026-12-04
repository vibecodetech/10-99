/**
 * File: src/world/maskedTerrainMosaicOwnership.ts — shared masked native mosaic admission.
 * L2/L3 research; owns canonical source order, same-product compatibility, native
 * placement, bounded overlap plan and owner selection. No payload I/O, cache,
 * scheduling, datum conversion, resampling, rendering or physical integration.
 * Depends on maskedTerrainLayout.ts, nativeTerrainMosaicGrid.ts; consumers
 * maskedRegionalHeightfieldMosaic.ts, asyncMaskedRegionalHeightfieldMosaic.ts.
 * Exports MAX_MASKED_MOSAIC_PACKS, maskedMosaicFailure, planMaskedMosaic,
 * maskedMosaicOverlapNodes. Native indices and WGS84 degrees; <=64 packs,
 * <=1M duplicated-node comparisons, no dense union. Strict identical mask/value
 * policy is enforced by consumers before publishing any sampler. Source SHA order
 * independent of arrival; strict grid phase remains conservative at fine spacing.
 * Explicit RangeError for incompatibility, unknown identity or budget violation.
 * Tests masked-regional-heightfield-mosaic.ts, async-masked-terrain-mosaic.ts;
 * R55/R64 register, world-reconstruction.md, CHANGELOG.md. Experimental.
 */
import type {MaskedHeightfieldMeta} from './maskedTerrainLayout.ts';
import {placeNativeTerrainPacks,type NativePlacement} from './nativeTerrainMosaicGrid.ts';

export const MAX_MASKED_MOSAIC_PACKS=64;
const MAX_OVERLAP_NODES=1_000_000;
export const maskedMosaicFailure=(message:string):never=>{throw new RangeError('RHE2 mosaic: '+message);};
type Pack={readonly meta:MaskedHeightfieldMeta};
type Intersection<P>={p:NativePlacement<P>;q:NativePlacement<P>;r0:number;r1:number;c0:number;c1:number};

/** Validate all pairwise work before admitting any explicit overlap node reads. */
export function planMaskedMosaic<P extends Pack>(input:readonly P[]){
 if(!Array.isArray(input)||!input.length||input.length>MAX_MASKED_MOSAIC_PACKS)return maskedMosaicFailure('invalid pack count');
 // The source SHA order—not registration order—owns every shared native node.
 const packs=[...input].sort((a,b)=>a.meta.sourceSha256<b.meta.sourceSha256?-1:a.meta.sourceSha256>b.meta.sourceSha256?1:0);
 const first=packs[0].meta,ids=packs.map(p=>p.meta.sourceSha256);
 if(new Set(ids).size!==ids.length)return maskedMosaicFailure('duplicate source identity');
 for(const {meta:m} of packs){
  // Product/version, kind, reference, registration and attribution must agree.
  if(m.productId!==first.productId||m.surfaceKind!==first.surfaceKind||m.verticalDatum!==first.verticalDatum||m.horizontalCrs!==first.horizontalCrs||m.verticalUnit!==first.verticalUnit||m.sourceRegistration!==first.sourceRegistration||m.attribution!==first.attribution||m.admission!=='research-only')return maskedMosaicFailure('incompatible source contract');
 }
 const {placements,bounds,locate}=placeNativeTerrainPacks(packs,maskedMosaicFailure);
 const intersections:Intersection<P>[]=[];let compared=0;
 // The count includes every duplicated pair, even in a four-way overlap.
 for(let a=0;a<placements.length;a++)for(let b=a+1;b<placements.length;b++){
  const p=placements[a],q=placements[b];
  const r0=Math.max(p.row,q.row),r1=Math.min(p.lastRow,q.lastRow),c0=Math.max(p.col,q.col),c1=Math.min(p.lastCol,q.lastCol);
  if(r1<r0||c1<c0)continue;
  const count=(r1-r0+1)*(c1-c0+1);
  if(count>MAX_OVERLAP_NODES-compared)return maskedMosaicFailure('overlap comparison budget exceeded');
  compared+=count;intersections.push({p,q,r0,r1,c0,c1});
 }
 const owner=(row:number,col:number)=>placements.find(p=>row>=p.row&&row<=p.lastRow&&col>=p.col&&col<=p.lastCol);
 const metadata=Object.freeze({bounds,horizontalCrs:first.horizontalCrs,verticalUnit:first.verticalUnit,verticalDatum:first.verticalDatum,surfaceKind:first.surfaceKind,productId:first.productId,sourceSha256:Object.freeze(ids),admission:'research-only' as const});
 return {placements,intersections,compared,locate,owner,metadata};
}

/** Walk bounded overlap blocks lazily; retain the existing tile-local order. */
export function* maskedMosaicOverlapNodes<P extends Pack>(intersections:readonly Intersection<P>[]){
 for(const {p,q,r0,r1,c0,c1} of intersections){
  const block=Math.min(p.pack.meta.tileCells,q.pack.meta.tileCells);
  for(let y=r0;y<=r1;y+=block)for(let x=c0;x<=c1;x+=block){
   for(let r=y;r<=Math.min(r1,y+block-1);r++)for(let c=x;c<=Math.min(c1,x+block-1);c++)yield {p,q,r,c};
  }
 }
}

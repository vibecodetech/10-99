/**
 * File: src/world/maskedRegionalHeightfieldMosaic.ts — same-product RHE2 mosaic.
 * L2 research; owns canonical cross-pack node ownership and overlap admission.
 * Depends on maskedRegionalHeightfield.ts, maskedTerrainMosaicOwnership.ts, nativeTerrainMosaicGrid.ts,
 * nativeTerrainBilinear.ts, maskedTerrainResolutionTiers.ts and nativeTerrainResolutionOverlap.ts. Public createMaskedRegionalHeightfieldMosaic.
 * Consumers tests/masked-regional-heightfield-mosaic.ts and offline probes.
 * WGS84 regional sample-centre degrees (including bounded R72 antimeridian chart); declared datum metres or null.
 * One tile cache per pack, <=64 packs, <=64 MiB summed decoded cache payload,
 * <=1M overlap node pairs; no dense union allocation. Source identity sorting.
 * All duplicated nodes must agree exactly (including mask); no blending or fill.
 * Caller authenticates immutable ranges and independently reviews product metadata.
 * R56: retain checked horizontal CRS and metre unit for ellipsoidalTerrainSampler.ts.
 * R73: optional explicit nested resolution tiers, checked shared nodes and strict
 * stencil ownership; no automatic LOD or cross-tier blending.
 * R74/R75 check full-span endpoints and one-cell trimmed closure through shared
 * ownership; R77 validates cross-tier exact-pole representatives.
 * No multi-cell gap fill, datum transformation, async I/O,
 * production asset writes or renderer/physics integration. Throws on incompatibility,
 * corrupt read or budget violation; null for uncovered/nonzero-weight missing nodes.
 * Tests tests/masked-regional-heightfield-mosaic.ts; R55 register, world-reconstruction.md,
 * R64 shares ownership/overlap planning with asyncMaskedRegionalHeightfieldMosaic.ts.
 * CHANGELOG.md. Experimental, not production wired.
 */
import {openMaskedRegionalHeightfield,type TerrainRangeSource} from './maskedRegionalHeightfield.ts';
import type {NativePlacement} from './nativeTerrainMosaicGrid.ts';
import {sampleNativeTerrainBilinear} from './nativeTerrainBilinear.ts';
import {MAX_MASKED_MOSAIC_PACKS,maskedMosaicFailure as fail,maskedMosaicOverlapNodes} from './maskedTerrainMosaicOwnership.ts';

import {planMaskedTerrainTiers,captureResolutionTiers,type ResolutionTiers} from './maskedTerrainResolutionTiers.ts';
import {nativeResolutionOverlapNodes} from './nativeTerrainResolutionOverlap.ts';

type Pack=ReturnType<typeof openMaskedRegionalHeightfield>;
const MAX_CACHE_BYTES=64*1024*1024;
const readNode=(p:NativePlacement<Pack>,row:number,col:number)=>p.pack.node(row-p.row,col-p.col);

/** Assemble explicitly selected original/derived immutable packs, research only. */
export function createMaskedRegionalHeightfieldMosaic(input:readonly TerrainRangeSource[],resolutionTiers?:ResolutionTiers){
 const policy=captureResolutionTiers(resolutionTiers);
 if(!Array.isArray(input))return fail('invalid pack count');
 const count=input.length;if(!Number.isSafeInteger(count)||count<1||count>MAX_MASKED_MOSAIC_PACKS)return fail('invalid pack count');
 // Snapshot the bounded selection before caller-owned read callbacks; never
 // use a caller-supplied iterator or permit admission to expand while reading.
 const sources:TerrainRangeSource[]=[];for(let i=0;i<count;i++)sources.push(input[i]);
 // Construct our own readers so per-pack cache residency is enforceable.
 const packs:Pack[]=[];let cacheBytes=0;
 for(const source of sources){
  if(!source||typeof source!=='object'||typeof source.read!=='function')return fail('invalid range source');
  const pack=openMaskedRegionalHeightfield(source,1);packs.push(pack);
  const m=pack.meta;cacheBytes+=4*Math.min(m.tileCells,m.width)*Math.min(m.tileCells,m.height);
  if(cacheBytes>MAX_CACHE_BYTES)return fail('decoded tile cache budget exceeded');
 }
 const {metadata,plans,cross,polarCross,compared,select}=planMaskedTerrainTiers(packs,policy);
 // Exact Float32/mask equality, both within a native tier and at every shared
 // coarse/fine native node. This does not certify interpolated seam continuity.
 for(const plan of plans)for(const {p,q,r,c} of maskedMosaicOverlapNodes(plan.intersections)){
  if(readNode(p,r,c)!==readNode(q,r,c))fail('conflicting shared source node or validity mask');
 }
 for(const n of nativeResolutionOverlapNodes(cross))if(n.fine.node(n.fineRow,n.fineCol)!==n.coarse.node(n.coarseRow,n.coarseCol))fail('conflicting cross-resolution source node or validity mask');
 // Polar representatives are physically identical even across tier sectors.
 for(const n of polarCross)if(n.fine.node(n.fineRow,0)!==n.coarse.node(n.coarseRow,0))fail('conflicting cross-resolution polar source node or validity mask');
 const sample=(lat:number,lon:number):number|null=>{
  const q=select(lat,lon);if(q===null)return null;
  return sampleNativeTerrainBilinear(q.native[0],q.native[1],(row,col)=>{
   const p=plans[q.tier].owner(row,col);return p?readNode(p,row,col):null;
  });
 };
 return Object.freeze({...metadata,overlapComparisons:compared,cachePayloadLimitBytes:cacheBytes,sample});
}

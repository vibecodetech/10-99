/**
 * File: src/world/maskedRegionalHeightfieldMosaic.ts — same-product RHE2 mosaic.
 * L2 research; owns canonical cross-pack node ownership and overlap admission.
 * Depends on maskedRegionalHeightfield.ts, maskedTerrainMosaicOwnership.ts, nativeTerrainMosaicGrid.ts,
 * nativeTerrainBilinear.ts. Public createMaskedRegionalHeightfieldMosaic.
 * Consumers tests/masked-regional-heightfield-mosaic.ts and offline probes.
 * WGS84 nonwrapping sample-centre degrees; declared datum metres or null.
 * One tile cache per pack, <=64 packs, <=64 MiB summed decoded cache payload,
 * <=1M overlap node pairs; no dense union allocation. Source identity sorting.
 * All duplicated nodes must agree exactly (including mask); no blending or fill.
 * Caller authenticates immutable ranges and independently reviews product metadata.
 * R56: retain checked horizontal CRS and metre unit for ellipsoidalTerrainSampler.ts.
 * No antimeridian wrapping, mixed resolutions, datum transformation, async I/O,
 * production asset writes or renderer/physics integration. Throws on incompatibility,
 * corrupt read or budget violation; null for uncovered/nonzero-weight missing nodes.
 * Tests tests/masked-regional-heightfield-mosaic.ts; R55 register, world-reconstruction.md,
 * R64 shares ownership/overlap planning with asyncMaskedRegionalHeightfieldMosaic.ts.
 * CHANGELOG.md. Experimental, not production wired.
 */
import {openMaskedRegionalHeightfield,type TerrainRangeSource} from './maskedRegionalHeightfield.ts';
import type {NativePlacement} from './nativeTerrainMosaicGrid.ts';
import {sampleNativeTerrainBilinear} from './nativeTerrainBilinear.ts';
import {MAX_MASKED_MOSAIC_PACKS,maskedMosaicFailure as fail,planMaskedMosaic,maskedMosaicOverlapNodes} from './maskedTerrainMosaicOwnership.ts';

type Pack=ReturnType<typeof openMaskedRegionalHeightfield>;
const MAX_CACHE_BYTES=64*1024*1024;
const readNode=(p:NativePlacement<Pack>,row:number,col:number)=>p.pack.node(row-p.row,col-p.col);

/** Assemble explicitly selected original/derived immutable packs, research only. */
export function createMaskedRegionalHeightfieldMosaic(input:readonly TerrainRangeSource[]){
 if(!Array.isArray(input)||!input.length||input.length>MAX_MASKED_MOSAIC_PACKS)return fail('invalid pack count');
 // Construct our own readers so per-pack cache residency is enforceable.
 const packs:Pack[]=[];let cacheBytes=0;
 for(const source of input){
  if(!source||typeof source!=='object'||typeof source.read!=='function')return fail('invalid range source');
  const pack=openMaskedRegionalHeightfield(source,1);packs.push(pack);
  const m=pack.meta;cacheBytes+=4*Math.min(m.tileCells,m.width)*Math.min(m.tileCells,m.height);
  if(cacheBytes>MAX_CACHE_BYTES)return fail('decoded tile cache budget exceeded');
 }
 const {metadata,locate,owner,intersections}=planMaskedMosaic(packs);
 // Exact Float32/mask equality; no caller-declared error tolerance can hide conflict.
 for(const {p,q,r,c} of maskedMosaicOverlapNodes(intersections)){
  if(readNode(p,r,c)!==readNode(q,r,c))fail('conflicting shared source node or validity mask');
 }
 const node=(row:number,col:number):number|null=>{
  const p=owner(row,col);return p?readNode(p,row,col):null;
 };
 const sample=(lat:number,lon:number):number|null=>{
  const q=locate(lat,lon);return q===null?null:sampleNativeTerrainBilinear(q[0],q[1],node);
 };
 return Object.freeze({...metadata,cachePayloadLimitBytes:cacheBytes,sample});
}

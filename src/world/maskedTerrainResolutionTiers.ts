/**
 * File: src/world/maskedTerrainResolutionTiers.ts — explicit resolution-tier ownership.
 * L2/L3 research; owns caller-declared ordered source partitions, bounded
 * compatible native plans, shared-node validation plan and stencil ownership.
 * Depends on maskedTerrainLayout.ts, maskedTerrainMosaicOwnership.ts,
 * nativeTerrainLongitudeChart.ts, nativeTerrainResolutionOverlap.ts,
 * asyncNativeTerrainBilinear.ts (native corner enumeration only),
 * nativeTerrainPolarRows.ts (exact endpoint metadata).
 * Consumers maskedRegionalHeightfieldMosaic.ts, asyncMaskedRegionalHeightfieldMosaic.ts;
 * explicit terrainCatalogueSession.ts option. No I/O, transport, caching,
 * source discovery, automatic LOD, interpolation between tiers or physical installation.
 * Public ResolutionTiers, captureResolutionTiers, planMaskedTerrainTiers.
 * Source SHA identities, WGS84 degrees, native indices. At most 8 tiers, 64 packs,
 * 1M total overlap comparisons. Fine first by explicit reviewed selection;
 * same product/datum/registration; bounded compact regional chart, nested integer
 * spacing and phase for overlaps. Exact shared values/masks validated by consumers.
 * R77 exact polar representative pairs validated even across disjoint longitude sectors.
 * R75 single-tier metadata retains its actual periodic lookup chart; mixed tiers
 * remain compact-only. A partial higher-tier stencil blocks fallback; valid complete stencil is owned
 * even when a native value is missing. Outside a tier chart or zero owned
 * corners within it allow consideration of lower tiers. No extrapolation.
 * Deterministic, no permanent mutation. R73 register, terrain-mixed-resolution.ts.
 * Experimental; shared-node agreement is not seam, LOD or surveyed acceptance.
 */
import type {MaskedHeightfieldMeta} from './maskedTerrainLayout.ts';
import {canonicalMaskedMosaicPacks,planMaskedMosaic,MAX_MASKED_MOSAIC_PACKS,MAX_MASKED_OVERLAP_NODES,maskedMosaicFailure as fail} from './maskedTerrainMosaicOwnership.ts';
import {planNativeTerrainLongitudeChart} from './nativeTerrainLongitudeChart.ts';
import {planNativeResolutionOverlap,type NativeResolutionOverlap} from './nativeTerrainResolutionOverlap.ts';
import {nativeTerrainCorners} from './asyncNativeTerrainBilinear.ts';
import {nativePoleRows,nativePoleRow} from './nativeTerrainPolarRows.ts';

export type ResolutionTiers=readonly (readonly string[])[];
type Pack={readonly meta:MaskedHeightfieldMeta};
/** Capture an explicit ordered partition before asynchronous source admission. */
export function captureResolutionTiers(input:ResolutionTiers|undefined):ResolutionTiers|undefined{
 if(input===undefined)return undefined;
 if(!Array.isArray(input))return fail('invalid resolution tier count');
 const count=input.length;if(!Number.isSafeInteger(count)||count<2||count>8)return fail('invalid resolution tier count');
 const tiers:string[][]=[],seen=new Set<string>();
 for(let i=0;i<count;i++){
  const tier=input[i];if(!Array.isArray(tier))return fail('invalid resolution tier');
  const length=tier.length;if(!Number.isSafeInteger(length)||length<1||length>MAX_MASKED_MOSAIC_PACKS)return fail('invalid resolution tier');
  const ids:string[]=[];
  for(let j=0;j<length;j++){
   const id=tier[j];if(typeof id!=='string'||id.length!==64||!/^[a-f0-9]{64}$/.test(id)||seen.has(id)||seen.size>=MAX_MASKED_MOSAIC_PACKS)return fail('invalid resolution tier source identity');
   seen.add(id);ids.push(id);
  }
  tiers.push(ids);
 }
 return Object.freeze(tiers.map(t=>Object.freeze(t)));
}
/** Create all native plans and preflight total overlap work before payload reads. */
export function planMaskedTerrainTiers<P extends Pack>(input:readonly P[],selection?:ResolutionTiers){
 const packs=canonicalMaskedMosaicPacks(input),byId=new Map(packs.map(p=>[p.meta.sourceSha256,p]));
 const policy=captureResolutionTiers(selection),groups=policy?policy.map(ids=>ids.map(id=>{
  const p=byId.get(id);if(!p)return fail('unknown resolution tier source');return p;
 })): [packs];
 if(groups.reduce((n,g)=>n+g.length,0)!==packs.length)return fail('resolution tiers must partition every source');
 const plans=groups.map(planMaskedMosaic),first=plans[0].metadata;
 const longitude=planNativeTerrainLongitudeChart(packs.map(p=>[p.meta.bounds[2],p.meta.bounds[3]] as const));
 if(policy&&longitude.chart.eastDeg-longitude.chart.westDeg>=180)return fail('mixed-resolution chart must be regional');
 let compared=plans.reduce((n,p)=>n+p.compared,0);
 const cross:NativeResolutionOverlap<P>[]=[];
 const polarCross:{fine:P;coarse:P;fineRow:number;coarseRow:number}[]=[];
 if(compared>MAX_MASKED_OVERLAP_NODES)return fail('overlap comparison budget exceeded');
 // Require all cross-tier pairs to be nested in priority order. Never choose a
 // source just because it arrived earlier or has a smaller nominal pixel size.
 for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++)for(const f of groups[i])for(const c of groups[j]){
  // Disjoint longitude sectors can still share a physical pole. Native rows
  // are verified before tier admission; compare their canonical representatives.
  for(const {pole,row} of nativePoleRows(f.meta)){
   const coarseRow=nativePoleRow(c.meta,pole);if(coarseRow===null)continue;
   if(compared>=MAX_MASKED_OVERLAP_NODES)return fail('overlap comparison budget exceeded');
   compared++;polarCross.push({fine:f,coarse:c,fineRow:row,coarseRow});
  }
  const pair=planNativeResolutionOverlap(f,c,longitude.place);if(!pair)continue;
  if(pair.count>MAX_MASKED_OVERLAP_NODES-compared)return fail('overlap comparison budget exceeded');
  compared+=pair.count;cross.push(pair);
 }
 const bounds=Object.freeze([Math.min(...packs.map(p=>p.meta.bounds[0])),Math.max(...packs.map(p=>p.meta.bounds[1])),Math.min(...packs.map(p=>p.meta.bounds[2])),Math.max(...packs.map(p=>p.meta.bounds[3]))] as const);
 const metadata=Object.freeze({...first,bounds,longitudeChart:policy?longitude.chart:first.longitudeChart,sourceSha256:Object.freeze(packs.map(p=>p.meta.sourceSha256)),resolutionTiers:policy??null});
 /** Select one entire native stencil; a partial high-priority stencil is an
  * explicit coverage gap, not permission to fill it using a different lattice. */
 const select=(lat:number,lon:number)=>{
  for(let tier=0;tier<plans.length;tier++){
   const p=plans[tier],native=p.locate(lat,lon);if(native===null)continue;
   if(!policy)return {tier,native}; // Preserve existing single-grid query behavior.
   const corners=nativeTerrainCorners(native[0],native[1]);
   const owned=corners.filter(([r,c])=>p.owner(r,c)!==undefined).length;
   if(owned===0)continue;
   return owned===corners.length?{tier,native}:null;
  }
  return null;
 };
 return {plans,cross,polarCross,compared,metadata,select};
}

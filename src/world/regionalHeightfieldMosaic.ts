/**
 * File: src/world/regionalHeightfieldMosaic.ts — bounded native-grid research mosaic.
 * L2 research; owns immutable placement and overlap decisions for explicitly
 * selected same-product RHE1 packs. No fetching, resampling, datum conversion,
 * mixed-product blending, GPU/physics authority or asset mutation.
 * Depends on regionalHeightfield.ts (parsed pack contract), nativeTerrainMosaicGrid.ts,
 * nativeTerrainBilinear.ts (R55 shared placement and weighting). Consumers
 * tests/regional-heightfield-mosaic.ts and engineering source probes.
 * Public createRegionalHeightfieldMosaic, RegionalHeightfieldMosaic.
 * Units: WGS84 point-node degrees, declared datum metres, integer grid indices.
 * Deterministic canonical ownership by source SHA; shared nodes must agree
 * within encoding uncertainty. No extrapolation through missing nodes.
 * Bounds: 64 packs, one million overlap comparisons, ordinary regional
 * chart or bounded regional antimeridian chart (R72); R74 checks coincident
 * full-span endpoints through nativeTerrainMosaicOwnership.ts; R75 admits one-cell
 * trimmed periodic closure. R77 exact polar ownership uses validated source rows.
 * R49: stricter alignment than query snap; reject mixed source registration.
 * R56: retain horizontal CRS and metre unit only if all sources declare it;
 * consumer ellipsoidalTerrainSampler.ts. Legacy unknown units stay unknown.
 * Failure: explicit RangeError on incompatible sources or overlap budget;
 * null on missing coverage. No production admission. R47/R49/R52 registers,
 * world-reconstruction.md, CHANGELOG.md. Experimental.
 */
import type {RegionalHeightfield} from './regionalHeightfield.ts';
import {placeNativeTerrainPacks,type NativePlacement} from './nativeTerrainMosaicGrid.ts';
import type {NativeTerrainLongitudeChart} from './nativeTerrainLongitudeChart.ts';
import {sampleNativeTerrainBilinear} from './nativeTerrainBilinear.ts';
import {planNativeMosaicOwnership,type NativeMosaicIntersection} from './nativeTerrainMosaicOwnership.ts';

export interface RegionalHeightfieldMosaic {
 readonly bounds:readonly [number,number,number,number];
 readonly longitudeChart:NativeTerrainLongitudeChart;
 readonly horizontalCrs:'EPSG:4326';
 readonly verticalUnit?:'m';
 readonly verticalDatum:string;
 readonly surfaceKind:RegionalHeightfield['meta']['surfaceKind'];
 readonly sourceSha256:readonly string[];
 readonly admission:'research-only';
 sample(lat:number,lon:number):number|null;
}
type Placement=NativePlacement<RegionalHeightfield>;
const MAX_PACKS=64,MAX_OVERLAP_NODES=1_000_000;
const fail=(message:string):never=>{throw new RangeError('RHE1 mosaic: '+message);};

function readNode(p:Placement,row:number,col:number):number{
 return p.pack.node(row-p.row,col-p.col);
}
/** Check every duplicated native node, not merely one corner or a midpoint. */
function validateOverlaps(intersections:readonly NativeMosaicIntersection<RegionalHeightfield>[]):void{
 for(const {p,q,r0,r1,c0,c1} of intersections){
  // Shared source samples may quantize differently in separate packs. Use
  // their actual half-step uncertainty, never the source's survey accuracy.
  const tolerance=(p.pack.meta.step+q.pack.meta.step)/2;
  for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){
   const x=readNode(p,r,c),y=readNode(q,r,c);
   const roundoff=Number.EPSILON*8*Math.max(1,Math.abs(x),Math.abs(y));
   if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x-y)>tolerance+roundoff)fail('conflicting shared source node');
  }
 }
}

/** Explicitly assemble a reviewed set of parsed, same-product source packs. */
export function createRegionalHeightfieldMosaic(input:readonly RegionalHeightfield[]):RegionalHeightfieldMosaic{
 if(!input.length||input.length>MAX_PACKS)fail('invalid pack count');
 // Canonical order removes caller/stream arrival ordering from node ownership.
 const packs=[...input].sort((a,b)=>a.meta.sourceSha256<b.meta.sourceSha256?-1:a.meta.sourceSha256>b.meta.sourceSha256?1:0);
 const first=packs[0].meta,ids=packs.map(p=>p.meta.sourceSha256);
 if(new Set(ids).size!==ids.length)fail('duplicate source identity');
 // Attribution is only a conservative product-family gate, not independent
 // version/licence verification. Check the complete product contract before placement.
 // This avoids diagnosing different source kinds as a grid error just because the
 // first incompatible placement happens to be evaluated earlier.
 for(const {meta:m} of packs){
  if(m.surfaceKind!==first.surfaceKind||m.verticalDatum!==first.verticalDatum||m.horizontalCrs!==first.horizontalCrs||m.attribution!==first.attribution||(m.sourceRegistration??'Point')!==(first.sourceRegistration??'Point')||m.admission!=='research-only')fail('incompatible source contract');
 }
 const {placements,bounds,longitudeChart,locate,period,polarRows}=placeNativeTerrainPacks(packs,fail);
 const {intersections,owner}=planNativeMosaicOwnership(placements,period,MAX_OVERLAP_NODES,fail,polarRows);
 validateOverlaps(intersections);
 const node=(row:number,col:number):number|null=>{
  // Bounded 64-pack scan; no dense globe-wide allocation or fabricated halo.
  const p=owner(row,col);
  return p?readNode(p,row,col):null;
 };
 const sample=(lat:number,lon:number):number|null=>{
  const q=locate(lat,lon);
  return q===null?null:sampleNativeTerrainBilinear(q[0],q[1],node);
 };
 // Historical packs may omit unit evidence. Never upgrade unknown units at mosaic admission.
 const verticalUnit=packs.every(p=>p.meta.verticalUnit==='m')?'m' as const:undefined;
 return Object.freeze({bounds,longitudeChart,horizontalCrs:first.horizontalCrs,verticalUnit,verticalDatum:first.verticalDatum,surfaceKind:first.surfaceKind,sourceSha256:Object.freeze(ids),admission:'research-only',sample});
}

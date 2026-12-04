/**
 * File: src/world/nativeTerrainMosaicGrid.ts — common nonwrapping mosaic lattice.
 * L2 research; owns placement and union coordinate resolution, not source admission,
 * overlap payload validation, cache, resampling, datum conversion or rendering.
 * Depends on nativeTerrainAxis.ts; consumers regionalHeightfieldMosaic.ts and
 * maskedTerrainMosaicOwnership.ts (masked sync/async mosaics). Public placeNativeTerrainPacks, NativePlacement.
 * WGS84 sample-centre degrees; offsets are safe integer native grid indices.
 * Caller supplies canonical, compatible, bounded, parsed source list. Preserve the
 * strict RHE1 1e-9 index alignment gate, not the looser query snapping tolerance.
 * Axis contains handles representational endpoint roundoff, not physical extrapolation.
 * Deterministic; incompatible spacing/phase or unresolvable union throws RangeError.
 * Tests: tests/regional-heightfield-mosaic.ts, tests/masked-regional-heightfield-mosaic.ts.
 * R47/R49/R52/R55 registers, world-reconstruction.md, CHANGELOG.md. Experimental.
 */
import {nativeTerrainAxis} from './nativeTerrainAxis.ts';

type GridPack={readonly meta:{readonly bounds:readonly [number,number,number,number];readonly width:number;readonly height:number}};
export type NativePlacement<P>={pack:P;row:number;col:number;lastRow:number;lastCol:number};
const ALIGN_EPS=1e-9;

/** Place compatible grids without moving a native sample or inventing a halo. */
export function placeNativeTerrainPacks<P extends GridPack>(packs:readonly P[],fail:(message:string)=>never){
 // The alignment gate is intentionally tighter than query rounding. A shifted
 // pack can otherwise lose its own exact boundary to a missing neighboring node.
 const gridIndex=(value:number):number=>{
  const i=Math.round(value);
  if(!Number.isSafeInteger(i)||Math.abs(value-i)>ALIGN_EPS)return fail('incompatible native grid');
  return i;
 };
 if(!packs.length)return fail('invalid pack count');
 const first=packs[0].meta;
 const north=Math.max(...packs.map(p=>p.meta.bounds[1])),west=Math.min(...packs.map(p=>p.meta.bounds[2]));
 const south=Math.min(...packs.map(p=>p.meta.bounds[0])),east=Math.max(...packs.map(p=>p.meta.bounds[3]));
 const dx=(first.bounds[3]-first.bounds[2])/(first.width-1),dy=(first.bounds[1]-first.bounds[0])/(first.height-1);
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||dx<=0||dy<=0)return fail('invalid grid spacing');
 const placements:NativePlacement<P>[]=packs.map(pack=>{
  const m=pack.meta,[s,n,w,e]=m.bounds;
  const row=gridIndex((north-n)/dy),col=gridIndex((w-west)/dx);
  const lastRow=gridIndex((north-s)/dy),lastCol=gridIndex((e-west)/dx);
  if(lastRow-row!==m.height-1||lastCol-col!==m.width-1)return fail('incompatible native spacing');
  return {pack,row,col,lastRow,lastCol};
 });
 const bounds=Object.freeze([south,north,west,east] as const);
 const maxRow=gridIndex((north-south)/dy),maxCol=gridIndex((east-west)/dx);
 // Validate the representable union before exposing any lookup or reading overlaps.
 const xIndex=nativeTerrainAxis(west,east,maxCol+1),yIndex=nativeTerrainAxis(north,south,maxRow+1);
 const locate=(lat:number,lon:number):readonly [number,number]|null=>{
  if(!Number.isFinite(lat)||!Number.isFinite(lon))return fail('invalid query');
  // Reject genuinely outside geography; tolerate only affine endpoint roundoff.
  if(Math.abs(lat)>90||Math.abs(lon)>180||!yIndex.contains(lat)||!xIndex.contains(lon))return null;
  return [xIndex(lon),yIndex(lat)];
 };
 return {placements,bounds,locate};
}

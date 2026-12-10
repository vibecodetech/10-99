/**
 * File: src/world/geoidUndulationGrid.ts — reviewed global GTX/GUG1 geoid sampler.
 * L2 construction research; owns immutable, SHA-256-checked native grid bytes and
 * periodic native-node interpolation. Not a terrain surface or runtime streamer.
 * Depends on Web Crypto, DataView, geoidNativeLayout.ts, nativeTerrainBilinear.ts;
 * consumer ellipsoidalTerrainSampler.ts and tests/geoid-vertical-datum.ts.
 * Public GeoidDatum, GeoidGridReview, GeoidUndulationGrid, openGeoidUndulationGrid,
 * isOpenedGeoidUndulationGrid.
 * WGS84 degrees, metres, signed N = ellipsoid height minus gravity-related height.
 * Full native globe, south-to-north rows; unique periodic longitude nodes;
 * exact pole agreement; no missing samples or implicit datum inference.
 * R58: GUG1 magic declares complete finite values with no numeric sentinel;
 * legacy GTX retains its reserved NoData value.
 * R57: validate a single captured review snapshot, never re-read caller metadata.
 * Reviewed expected hash and attribution come from independent source evidence;
 * GTX itself has no datum identifier. Digest checks bytes, not publisher authority.
 * Deterministic queries; bounded <=40M samples; one immutable buffer copy at open;
 * no fetch, disk writes, transformation of source assets, rendering or physics.
 * Reject malformed, corrupt, mismatched, incomplete grids and nonfinite queries.
 * Tests: tests/geoid-vertical-datum.ts, R56/R57 actual EGM96 PROJ comparison evidence.
 * Knowledge: world-reconstruction.md, geodesy-physics.md, R56 register, CHANGELOG.md.
 * Status: experimental, offline only; actual EGM2008 research admission tested, no production consumer.
 */
import {sampleNativeTerrainBilinear} from './nativeTerrainBilinear.ts';

import {reviewGeoidGrid,parseGeoidNativeLayout,decodeGeoidNode,type GeoidGridReview} from './geoidNativeLayout.ts';
export type {GeoidDatum,GeoidGridReview} from './geoidNativeLayout.ts';
export interface GeoidUndulationGrid {
 readonly review:Readonly<GeoidGridReview>;
 readonly latitudeSpacingDeg:number;
 readonly longitudeSpacingDeg:number;
 sample(lat:number,lon:number):number;
}
const fail=(message:string):never=>{throw new RangeError('Geoid grid: '+message);};
// Reject structurally similar but unvalidated provider objects at the adapter boundary.
const openedGrids=new WeakSet<object>();
export function isOpenedGeoidUndulationGrid(grid:unknown):grid is GeoidUndulationGrid{
 return typeof grid==='object'&&grid!==null&&openedGrids.has(grid);
}

/** Admit only a reviewed, complete global grid; immutable snapshot precedes digest. */
export async function openGeoidUndulationGrid(input:ArrayBuffer,review:GeoidGridReview):Promise<GeoidUndulationGrid>{
 const verifiedReview=reviewGeoidGrid(review);
 if(!(input instanceof ArrayBuffer)||input.byteLength<40||input.byteLength>44+4*40_000_000)return fail('invalid grid extent');
 const bytes=input.slice(0),v=new DataView(bytes);
 const layout=parseGeoidNativeLayout(v,bytes.byteLength);
 const {rows,cols,dx,dy}=layout;
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(hash!==verifiedReview.gridSha256)return fail('grid checksum mismatch');
 const node=(r:number,c:number)=>decodeGeoidNode(v,layout.address(r,c),layout.complete);
 // Scan all samples once before exposing a sampler; never treat missing as zero.
 // +/-1000 m is a broad corruption guard, not a bound on geographical accuracy.
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
  const n=node(r,c);
  if((r===0||r===rows-1)&&n!==node(r,0))return fail('longitude-dependent pole');
 }
 const sample=(lat:number,lon:number):number=>{
  const [x,y]=layout.locate(lat,lon);
  // At a pole all longitudes are identical. The shared bilinear helper reads
  // only nonzero-weight corners, including the periodic last-to-first seam.
  const n=sampleNativeTerrainBilinear(x,y,(r,c)=>node(r,c%cols));
  if(n===null||!Number.isFinite(n))return fail('invalid interpolated undulation');
  return n;
 };
 const grid=Object.freeze({review:verifiedReview,latitudeSpacingDeg:dy,longitudeSpacingDeg:dx,sample});
 openedGrids.add(grid);return grid;
}

/**
 * File: src/world/geoidNativeLayout.ts — common GTX/GUG1 review and native lattice contract.
 * L2 research; owns metadata admission, header layout, periodic coordinates and node decoding.
 * Depends on nativeTerrainAxis.ts; consumers geoidUndulationGrid.ts, asyncGeoidUndulationGrid.ts,
 * terrainAssetCatalogue.ts (review) and scripts/verifyTerrainReleaseStage.mjs (header verification).
 * Exports GeoidDatum, GeoidGridReview, reviewGeoidGrid, parseGeoidNativeLayout, decodeGeoidNode.
 * WGS84 degrees; big-endian Float32 signed metre undulations; no I/O, cache, interpolation or mutation.
 * Immutable deterministic layout; rejects malformed sizes, metadata and invalid native values.
 * Full-grid semantic validation belongs to the construction reader; range reader checks queried values and poles.
 * Tests geoid-vertical-datum.ts, async-geoid-normalization.ts; R60 register, geodesy-physics.md.
 * Experimental research; no production consumer.
 */
import {nativeTerrainAxis} from './nativeTerrainAxis.ts';
export type GeoidDatum='EPSG:5773'|'EPSG:3855';
export interface GeoidGridReview {
 readonly verticalDatum:GeoidDatum;
 readonly horizontalCrs:'EPSG:4326';
 readonly unit:'m';
 readonly direction:'ellipsoid-minus-geoid';
 readonly gridSha256:string;
 readonly sourceSha256:string;
 readonly sourceUri:string;
 readonly attribution:string;
}
const fail=(message:string):never=>{throw new RangeError('Geoid grid: '+message);};
const HEADER_BYTES=40,MAX_NODES=40_000_000,GUG1_MAGIC=0x47554731;
const GTX_NODATA=Math.fround(-88.8888);
/** Capture exactly the reviewed fields before any asynchronous operations. */
export function reviewGeoidGrid(review:GeoidGridReview){
 if(!review||typeof review!=='object')return fail('invalid reviewed source contract');
 // Snapshot each required field exactly once before validating. Validating the
 // caller and then spreading it can admit different accessor-backed values,
 // including a different datum. Do not copy unrelated mutable properties.
 const verifiedReview=Object.freeze({verticalDatum:review.verticalDatum,horizontalCrs:review.horizontalCrs,
  unit:review.unit,direction:review.direction,gridSha256:review.gridSha256,sourceSha256:review.sourceSha256,
  sourceUri:review.sourceUri,attribution:review.attribution});
 if(!['EPSG:5773','EPSG:3855'].includes(verifiedReview.verticalDatum)||verifiedReview.horizontalCrs!=='EPSG:4326'||verifiedReview.unit!=='m'||verifiedReview.direction!=='ellipsoid-minus-geoid'||
 ![verifiedReview.gridSha256,verifiedReview.sourceSha256].every(v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v))||
 ![verifiedReview.sourceUri,verifiedReview.attribution].every(v=>typeof v==='string'&&v.trim().length>0))return fail('invalid reviewed source contract');
 return verifiedReview;
}
/** Decode the header against the complete declared asset extent, not the range length. */
export function parseGeoidNativeLayout(v:DataView,size:number){
 if(v.byteLength<40||!Number.isSafeInteger(size)||size<40||size>44+4*MAX_NODES)return fail('invalid grid extent');
 const complete=v.getUint32(0)===GUG1_MAGIC,offset=complete?4:0,header=HEADER_BYTES+offset;
 if(v.byteLength<header)return fail('truncated grid header');
 const south=v.getFloat64(offset),west=v.getFloat64(offset+8),dy=v.getFloat64(offset+16),dx=v.getFloat64(offset+24),rows=v.getInt32(offset+32),cols=v.getInt32(offset+36);
 // Native global GTX convention has both poles and exactly one sample per longitude.
 // The origin may be -180 or 0; other phases need a separately reviewed importer.
 if(south!==-90||(west!==-180&&west!==0)||!Number.isFinite(dx)||!Number.isFinite(dy)||dx<=0||dy<=0||rows<2||cols<2||rows*cols>MAX_NODES||
 Math.abs((rows-1)*dy-180)>1e-10||Math.abs(cols*dx-360)>1e-10||size!==header+4*rows*cols)return fail('unsupported global lattice or payload length');
 const yIndex=nativeTerrainAxis(-90,90,rows);
 // The shared periodic coordinate conversion retains the established scalar arithmetic.
 const locate=(lat:number,lon:number)=>{
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return fail('invalid geographic query');
  // Wrap the single unique longitude lattice at the antimeridian, not the terrain
  // pack itself. Use one period and handle a rounded full-period index as zero.
  const relative=lon-west;
  const wrapped=relative<0?relative+360:relative>=360?relative-360:relative;
  let x=wrapped/360*cols;
  if(x>=cols)x=0;
  const y=yIndex(lat);
  return [x,y] as const;
 };
 // Bounds-check native positions before calculating a byte address.
 const address=(r:number,c:number)=>{
  if(!Number.isInteger(r)||!Number.isInteger(c)||r<0||r>=rows||c<0||c>=cols)return fail('invalid native node');
  return header+4*(r*cols+c);
 };
 return Object.freeze({complete,header,rows,cols,dx,dy,locate,address});
}
/** Validate the exact decoded source value; GUG1 has no numeric NoData sentinel. */
export function decodeGeoidNode(v:DataView,offset:number,complete:boolean){
 const n=v.getFloat32(offset);
 if(!Number.isFinite(n)||(!complete&&n===GTX_NODATA)||Math.abs(n)>1000)return fail('missing or invalid undulation');
 return n;
}

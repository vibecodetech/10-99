/**
 * File: src/world/terrainVerticalContract.ts — shared sync/async height admission.
 * L2 research; owns validated metadata snapshot, datum/geoid compatibility and height arithmetic.
 * Depends on geoidNativeLayout.ts type contract and geodesy/physicalVerticalReference.ts; consumers ellipsoidalTerrainSampler.ts,
 * asyncEllipsoidalTerrainSampler.ts. Exports TerrainVerticalSource, TerrainVerticalReaderOf,
 * admitTerrainVerticalSource, validTerrainCoordinate, validateTerrainHeight, referenceTerrainHeight.
 * WGS84 degrees and positive-up metres; deterministic, no I/O, cache, rendering or physics.
 * Callers enforce the correct branded geoid reader; this module checks the captured review.
 * Null coverage remains null; rejects unsupported classifications, datums and nonfinite heights.
 * Tests geoid-vertical-datum.ts, async-geoid-normalization.ts; R60 register, geodesy-physics.md.
 * Experimental research only.
 */
import {normalizeReferencedHeight,type PhysicalVerticalDatum} from '../geodesy/physicalVerticalReference.ts';
import type {GeoidGridReview} from './geoidNativeLayout.ts';
export interface TerrainVerticalSource {
 readonly horizontalCrs:string;
 readonly verticalDatum:string;
 readonly verticalUnit?:'m';
 readonly surfaceKind:'DTM'|'DSM'|'bathymetry';
 readonly admission:'research-only';
}
export type TerrainVerticalReaderOf<T>=(TerrainVerticalSource|{readonly meta:TerrainVerticalSource})&{sample(lat:number,lon:number,signal?:AbortSignal):T};
const fail=(message:string):never=>{throw new RangeError('Terrain datum: '+message);};

/** Snapshot and validate shared metadata before either reader exposes a sampler. */
export function admitTerrainVerticalSource<T>(source:TerrainVerticalReaderOf<T>,geoid?:{readonly review:GeoidGridReview;sample:unknown}){
 // Consume a single reader with its own metadata; do not accept detached labels.
 if(!source||typeof source!=='object')return fail('invalid terrain reader');
 const method=source.sample;
 if(typeof method!=='function')return fail('invalid terrain reader');
 const supplied='meta' in source?source.meta:source;
 if(!supplied||typeof supplied!=='object')return fail('invalid terrain metadata');
 // Snapshot the exact values admitted, including accessor-backed caller metadata.
 const meta=Object.freeze({horizontalCrs:supplied.horizontalCrs,verticalUnit:supplied.verticalUnit,
  verticalDatum:supplied.verticalDatum,admission:supplied.admission,surfaceKind:supplied.surfaceKind});
 const sourceSample=method.bind(source);
 // A legacy untagged metre declaration or unsupported datum cannot be guessed.
 if(!meta||meta.horizontalCrs!=='EPSG:4326'||meta.verticalUnit!=='m'||meta.admission!=='research-only'||
 (meta.surfaceKind!=='DTM'&&meta.surfaceKind!=='DSM'))return fail('unsupported source height contract');
 const datum=meta.verticalDatum,kind=meta.surfaceKind;
 if(datum==='EPSG:4979'){
  if(geoid!==undefined)return fail('ellipsoidal source must not apply a geoid twice');
 }else if(datum==='EPSG:5773'||datum==='EPSG:3855'){
  if(!geoid||geoid.review.verticalDatum!==datum||geoid.review.horizontalCrs!=='EPSG:4326'||geoid.review.unit!=='m'||geoid.review.direction!=='ellipsoid-minus-geoid'||typeof geoid.sample!=='function')return fail('matching reviewed geoid required');
 }else return fail('unsupported vertical datum');
 const output=Object.freeze({horizontalCrs:'EPSG:4326' as const,verticalDatum:'EPSG:4979' as const,verticalUnit:'m' as const,surfaceKind:kind,admission:'research-only' as const,sourceVerticalDatum:datum as PhysicalVerticalDatum,geoidSha256:geoid?.review.gridSha256??null,geoidSourceSha256:geoid?.review.sourceSha256??null});
 return {sourceSample,output};
}
/** Keep the existing out-of-world versus malformed coordinate distinction. */
export function validTerrainCoordinate(lat:number,lon:number){
 if(!Number.isFinite(lat)||!Number.isFinite(lon))return fail('invalid geographic query');
 return Math.abs(lat)<=90&&Math.abs(lon)<=180;
}
/** Check source before a geoid lookup; do not replace missing values with zero. */
export function validateTerrainHeight(h:number|null){
 if(h!==null&&!Number.isFinite(h))return fail('nonfinite source height');return h;
}
/** Preserve source and signed geoid contribution at the physical construction boundary. */
export function referenceTerrainHeight(datum:PhysicalVerticalDatum,H:number,N?:number){
 return normalizeReferencedHeight(datum,H,N===undefined?null:N);
}

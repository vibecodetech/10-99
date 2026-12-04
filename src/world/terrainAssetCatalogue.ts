/**
 * File: src/world/terrainAssetCatalogue.ts — reviewed static geographical asset identities.
 * L2/L3 boundary; owns bounded schema admission and immutable trusted catalogue only.
 * Depends on authenticatedTerrainManifest.ts, geoidNativeLayout.ts, maskedTerrainLayout.ts.
 * Consumers terrainCatalogueSession.ts, terrainReviewSession.ts,
 * scripts/verifyTerrainReviewRelease.mjs, scripts/verifyTerrainReleaseStage.mjs,
 * scripts/stageTerrainCatalogue.mjs, tests/terrain-asset-catalogue.ts.
 * Public verifyTerrainAssetCatalogue, isTerrainAssetCatalogue, verifyCatalogueTerrainMetadata,
 * TerrainAssetCatalogue and TerrainAssetEntry. Bytes, SHA-256, WGS84 source metadata.
 * The independent expected catalogue hash is the trust anchor, never an in-file digest.
 * R68 stores exact authenticated byteLength for reusable review-selection validation.
 * No discovery, I/O, automatic source selection, permanent mutation, rendering or physics.
 * Only research-only assets; duplicate IDs, pack/manifest identities or unsupported source
 * contracts reject. Snapshot before asynchronous hashing; frozen entries and reviews.
 * R66 register, world-reconstruction.md, operations.md. Experimental; not game admission.
 */
import {sha256Hex} from './authenticatedTerrainManifest.ts';
import {reviewGeoidGrid,type GeoidGridReview} from './geoidNativeLayout.ts';
import type {MaskedHeightfieldMeta} from './maskedTerrainLayout.ts';

const MAX_BYTES=1048576,MAX_ENTRIES=128;
const fail=(why:string):never=>{throw new RangeError('Terrain asset catalogue: '+why);};
const hash=(s:unknown):s is string=>typeof s==='string'&&s.length===64&&/^[a-f0-9]{64}$/.test(s);
const extent=(n:unknown,max:number):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0&&n<=max;
const text=(s:unknown):s is string=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=2048;
function object(v:unknown):Record<string,unknown>{
 if(!v||typeof v!=='object'||Array.isArray(v))return fail('expected object');return v as Record<string,unknown>;
}
function keys(v:Record<string,unknown>,names:readonly string[]){
 if(Object.keys(v).length!==names.length||names.some(n=>!Object.hasOwn(v,n)))fail('unexpected or missing fields');
}
type Common=Readonly<{id:string;manifestSha256:string;manifestBytes:number;packSha256:string;packBytes:number}>;
export type TerrainAssetEntry=Common&(
 Readonly<{kind:'rhe2';sourceSha256:string;productId:string;surfaceKind:'DTM'|'DSM';verticalDatum:'EPSG:3855'|'EPSG:5773'|'EPSG:4979'}>|
 Readonly<{kind:'geoid';review:Readonly<GeoidGridReview>}>
);
export interface TerrainAssetCatalogue {
 readonly version:1;readonly admission:'research-only';readonly sha256:string;
 readonly byteLength:number;readonly entries:readonly TerrainAssetEntry[];
}
const admitted=new WeakSet<object>();
export function isTerrainAssetCatalogue(v:unknown):v is TerrainAssetCatalogue{
 return typeof v==='object'&&v!==null&&admitted.has(v);
}
/** Authenticate serialized catalogue first; validate and retain only explicit contract fields. */
export async function verifyTerrainAssetCatalogue(input:ArrayBuffer,expected:string):Promise<TerrainAssetCatalogue>{
 if(!(input instanceof ArrayBuffer)||!extent(input.byteLength,MAX_BYTES)||!hash(expected))return fail('invalid descriptor or trust anchor');
 const snapshot=input.slice(0);
 if(await sha256Hex(snapshot)!==expected)return fail('catalogue checksum mismatch');
 let parsed:unknown;try{parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(snapshot));}catch{return fail('invalid JSON');}
 const root=object(parsed);keys(root,['version','admission','entries']);
 if(root.version!==1||root.admission!=='research-only'||!Array.isArray(root.entries)||!extent(root.entries.length,MAX_ENTRIES))return fail('unsupported catalogue contract');
 const entries:TerrainAssetEntry[]=[],ids=new Set<string>(),manifests=new Set<string>(),packs=new Set<string>();
 for(const value of root.entries){
  const e=object(value),{id,manifestSha256,manifestBytes,packSha256,packBytes,kind}=e;
  if(typeof id!=='string'||id.trim()!==id||!/^[a-z0-9][a-z0-9-]{0,79}$/.test(id)||!hash(manifestSha256)||!hash(packSha256)||!extent(manifestBytes,MAX_BYTES)||!extent(packBytes,512*MAX_BYTES))return fail('invalid asset identity');
  if(ids.has(id)||manifests.has(manifestSha256)||packs.has(packSha256))return fail('duplicate asset identity');
  ids.add(id);manifests.add(manifestSha256);packs.add(packSha256);
  const common={id,manifestSha256,manifestBytes,packSha256,packBytes};
  const fields=['id','manifestSha256','manifestBytes','packSha256','packBytes','kind'];
  if(kind==='rhe2'){
   keys(e,[...fields,'sourceSha256','productId','surfaceKind','verticalDatum']);
   const {sourceSha256,productId,surfaceKind,verticalDatum}=e;
   if(!hash(sourceSha256)||!text(productId)||(surfaceKind!=='DTM'&&surfaceKind!=='DSM')||(verticalDatum!=='EPSG:3855'&&verticalDatum!=='EPSG:5773'&&verticalDatum!=='EPSG:4979'))return fail('unsupported terrain metadata');
   entries.push(Object.freeze({...common,kind,sourceSha256,productId,surfaceKind,verticalDatum}));
  }else if(kind==='geoid'){
   keys(e,[...fields,'review']);const r=object(e.review);
   keys(r,['verticalDatum','horizontalCrs','unit','direction','gridSha256','sourceSha256','sourceUri','attribution']);
   const review=reviewGeoidGrid(r as unknown as GeoidGridReview);
   if(review.gridSha256!==packSha256||!hash(review.sourceSha256)||!text(review.sourceUri)||!text(review.attribution))return fail('inconsistent geoid identity');
   entries.push(Object.freeze({...common,kind,review}));
  }else return fail('unknown asset kind');
 }
 const catalogue=Object.freeze({version:1 as const,admission:'research-only' as const,sha256:expected,byteLength:snapshot.byteLength,entries:Object.freeze(entries)});admitted.add(catalogue);return catalogue;
}
/** Cross-check the actual authenticated terrain header against the reviewed identity. */
export function verifyCatalogueTerrainMetadata(entry:TerrainAssetEntry,meta:MaskedHeightfieldMeta):void{
 if(entry.kind!=='rhe2'||entry.sourceSha256!==meta.sourceSha256||entry.productId!==meta.productId||entry.surfaceKind!==meta.surfaceKind||entry.verticalDatum!==meta.verticalDatum||meta.admission!=='research-only')fail('terrain header differs from reviewed catalogue');
}

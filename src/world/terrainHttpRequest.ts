/**
 * File: src/world/terrainHttpRequest.ts — shared exact-length project HTTP response handling.
 * L2/L3 boundary; depends on Fetch/URL/AbortController/ReadableStream. Consumers
 * httpTerrainRangeTransport.ts, httpTerrainChunkTransport.ts, terrainCatalogueSession.ts,
 * terrainReviewSession.ts. Public terrainHttpAssetUrl,
 * fetchExactTerrainBytes, fetchTerrainManifestBytes, fetchTerrainCatalogueBytes. Units bytes and milliseconds; same-origin /narco-world/ only.
 * Owns canonical URL admission, consistent requested extent, deadline, exact response status/headers/body and cleanup.
 * R66 permits Fetch-decoded coding only for full manifest or catalogue JSON objects; SHA verification follows.
 * No cache, retries, manifest parsing, geographical math or source mutation. Reject transformed binary/range,
 * redirected, short/oversized responses. Cooperative Fetch cancellation required; internal
 * browser buffers excluded from output bound. Tests/http-terrain-range.ts and
 * tests/http-terrain-chunks.ts, tests/terrain-asset-catalogue.ts; R62/R66 register, world-reconstruction.md. Experimental.
 */
const fail=(message:string):never=>{throw new RangeError('Terrain HTTP range: '+message);};
/** Require a canonical project asset path, never an arbitrary remote URL. */
export function terrainHttpAssetUrl(path:string,origin:string):string{
 // Disallow encoded traversal, query, fragment, empty segments and URL normalization.
 if(typeof path!=='string'||!path.startsWith('/narco-world/')||path.length>2048||
 !path.slice(1).split('/').every(p=>/^[A-Za-z0-9._-]+$/.test(p)&&p!=='.'&&p!=='..'))return fail('invalid project asset path');
 const base=new URL(origin);
 if(!['http:','https:'].includes(base.protocol)||origin!==base.origin||
 (typeof location!=='undefined'&&base.origin!==location.origin))return fail('invalid project origin');
 return new URL(path,base).href;
}

/** Consume at most the requested extent. Browser transport buffers are not counted here. */
async function collectBody(response:Response,length:number,signal:AbortSignal):Promise<ArrayBuffer>{
 const reader=response.body!.getReader(),output=new Uint8Array(length);let written=0,complete=false;
 try{
  // Read until EOF so a valid prefix followed by excess bytes is not admitted.
  while(true){
   signal.throwIfAborted();
   const {done,value}=await reader.read();signal.throwIfAborted();
   if(done)break;
   if(value.byteLength>length-written)return fail('oversized response body');
   output.set(value,written);written+=value.byteLength;
  }
  if(written!==length)return fail('truncated response body');
  complete=true;return output.buffer;
 }finally{
  // Cancel an unfinished body rather than silently consume the remainder.
  // A cleanup failure must not replace the original read/validation error.
  try{if(!complete)await reader.cancel();}catch{/* Fetch may already have aborted. */}
  finally{reader.releaseLock();}
 }
}

/** Cross-check the exact request and expected response extent, including total pack size. */
function validRangeContract(range:string,contentRange:string,length:number):boolean{
 const request=/^bytes=(0|[1-9]\d*)-(0|[1-9]\d*)$/.exec(range);
 const response=/^bytes (0|[1-9]\d*)-(0|[1-9]\d*)\/(0|[1-9]\d*)$/.exec(contentRange);
 // Require canonical integer extents rather than trusting unrelated caller-provided strings.
 if(!request||!response||request[1]!==response[1]||request[2]!==response[2])return false;
 const [start,end,total]=response.slice(1).map(Number);
 return [start,end,total].every(Number.isSafeInteger)&&start<=end&&end<total&&total<=512*1024*1024&&end-start+1===length;
}

/** Retrieve exact immutable object bytes or exact range bytes; caller supplies range contract. */
async function fetchTerrainBytes(url:string,length:number,timeoutMs:number,callerSignal:AbortSignal,expectedStatus:200|206,range?:string,contentRange?:string,descriptor:'manifest'|'catalogue'|false=false):Promise<ArrayBuffer>{
 callerSignal.throwIfAborted();
 // The shared exported helper is also a trust boundary; enforce the same canonical
 // asset path and bounded output even if a new consumer calls it directly.
 const parsed=new URL(url);
 if(url!==terrainHttpAssetUrl(parsed.pathname,parsed.origin)||!Number.isSafeInteger(length)||length<1||length>1048576||
 !Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>120000||![200,206].includes(expectedStatus)||
 (expectedStatus===206?(typeof range!=='string'||typeof contentRange!=='string'||!validRangeContract(range,contentRange,length)):(range!==undefined||contentRange!==undefined))||
 (descriptor&&(expectedStatus!==200||(descriptor==='manifest'?!/^\/narco-world\/terrain-packs\/[a-f0-9]{64}\/manifest\.json$/.test(parsed.pathname):parsed.pathname!=='/narco-world/terrain-packs/catalogue.json'))))return fail('invalid HTTP request contract');
 const deadline=new AbortController();
 const timer=setTimeout(()=>deadline.abort(new DOMException('Terrain HTTP range deadline exceeded','TimeoutError')),timeoutMs);
 const signal=AbortSignal.any([callerSignal,deadline.signal]);let response:Response|undefined;
 try{
  // Resolve global fetch at call time so the installed runtime network guard observes it.
  response=await fetch(url,{method:'GET',headers:range===undefined?{}:{Range:range},
   mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store',signal});
  signal.throwIfAborted();
  // Verify response identity and representation before reading any body bytes.
  if(response.redirected||response.url!==url||response.status!==expectedStatus)return fail(`expected direct ${expectedStatus} response`);
  if(response.headers.get('content-range')!==(contentRange??null))return fail('incorrect Content-Range');
  const encoding=response.headers.get('content-encoding')?.toLowerCase()??'identity';
  // Fetch exposes decoded bytes for supported full-object codings. A compressed
  // JSON manifest is safe only because the decoded extent and subsequent trusted
  // descriptor digest are checked. Never apply this policy to binary/range bytes.
  const coded=descriptor&&['gzip','br','deflate'].includes(encoding);
  if(encoding!=='identity'&&!coded)return fail('transformed response');
  const declared=response.headers.get('content-length');
  if(declared!==null&&(coded?(!/^[1-9]\d*$/.test(declared)||Number(declared)>2*1048576):declared!==String(length)))return fail('incorrect Content-Length');
  if(response.body===null)return fail('missing response body');
  return await collectBody(response,length,signal);
 }catch(error){
  // Abort and discard unfinished bodies while preserving the real error reason.
  const reason=signal.aborted?signal.reason:error;deadline.abort();
  try{if(response?.body&&!response.body.locked)await response.body.cancel();}catch{/* Already aborted or closed. */}
  throw reason;
 }finally{clearTimeout(timer);}
}

/** Exact identity-coded geographical chunk or partial range; no transformed bytes. */
export function fetchExactTerrainBytes(url:string,length:number,timeoutMs:number,callerSignal:AbortSignal,expectedStatus:200|206,range?:string,contentRange?:string):Promise<ArrayBuffer>{
 return fetchTerrainBytes(url,length,timeoutMs,callerSignal,expectedStatus,range,contentRange);
}
/** Full manifest JSON only; bounded decoded bytes must be authenticated by the caller. */
export function fetchTerrainManifestBytes(url:string,length:number,timeoutMs:number,callerSignal:AbortSignal):Promise<ArrayBuffer>{
 return fetchTerrainBytes(url,length,timeoutMs,callerSignal,200,undefined,undefined,'manifest');
}

/** Full catalogue JSON at one canonical path; caller verifies independently reviewed hash. */
export function fetchTerrainCatalogueBytes(url:string,length:number,timeoutMs:number,callerSignal:AbortSignal):Promise<ArrayBuffer>{
 return fetchTerrainBytes(url,length,timeoutMs,callerSignal,200,undefined,undefined,'catalogue');
}

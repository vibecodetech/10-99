/**
 * File: scripts/narco/replayTerrainReferenceObservations.mts — conditional terrain comparisons.
 * L2 research; owns source-relative residuals and missing coverage, not survey
 * acceptance or priority selection. Depends on localReferenceTerrainSources.mts,
 * src/world/geoidUndulationGrid.ts, maskedRegionalHeightfieldMosaic.ts,
 * src/geodesy/physicalVerticalReference.ts and node:fs/assert/path. Consumer
 * R83 research evidence, prepareTerrainReferenceObservations.py output.
 * All observations are WGS84 ellipsoid metres; source grids EGM2008 metres;
 * signed N=h-H, residual=observed h - (H+N). No wetness or quality inference.
 * Bounded local file ranges, max 1M observations, sorted locality, no network,
 * interpolation of observed points, source ranking, live authority or deployment.
 * Reject unknown datum/roles, malformed controls or invalid source identities.
 * Output is exclusively installed only after complete checked writes and source
 * rehash. Original source records stay separate.
 * R85 derived row admission via terrainReferenceRowContract.mts; reserved subset
 * labels cannot replace complete-dataset statistics. R83/R85 registers and
 * world-reconstruction.md. Experimental offline only.
 */
import assert from 'node:assert/strict';
import {openSync,writeSync,closeSync,mkdtempSync,rmSync,linkSync,fstatSync,fsyncSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {verifiedBytes,verifiedJson,verifiedPack} from './localReferenceTerrainSources.mts';
import {openGeoidUndulationGrid,type GeoidGridReview} from '../../src/world/geoidUndulationGrid.ts';
import {createMaskedRegionalHeightfieldMosaic} from '../../src/world/maskedRegionalHeightfieldMosaic.ts';
import {normalizeReferencedHeight} from '../../src/geodesy/physicalVerticalReference.ts';
import {validateReferenceRows} from './terrainReferenceRowContract.mts';
type PackEntry={path:string;sha256:string;sourceSha256:string;productId:string};
type Config={schema:1;reference:{path:string;sha256:string};geoid:{path:string;review:GeoidGridReview};models:{name:string;packs:PackEntry[]}[]};
const [configPath,configHash,outputPath]=process.argv.slice(2);assert.equal(process.argv.length,5);
const cfg=verifiedJson<Config>(configPath,configHash,1_048_576);assert.equal(cfg.schema,1);
const file=(p:string)=>resolve(dirname(configPath),p);
const observations=verifiedJson<unknown>(file(cfg.reference.path),cfg.reference.sha256,256*1024*1024);
validateReferenceRows(observations);
const g=verifiedBytes(file(cfg.geoid.path),cfg.geoid.review.gridSha256,160_000_044);assert.equal(cfg.geoid.review.verticalDatum,'EPSG:3855');
const geoid=await openGeoidUndulationGrid(g.buffer.slice(g.byteOffset,g.byteOffset+g.length) as ArrayBuffer,cfg.geoid.review);
assert.ok(cfg.models.length>0&&cfg.models.length<=4&&new Set(cfg.models.map(m=>m.name)).size===cfg.models.length);
const handles:ReturnType<typeof verifiedPack>[]=[];
try{
const models=cfg.models.map(m=>{
 assert.match(m.name,/^[a-zA-Z0-9_]+$/);assert.ok(m.packs.length>=1&&m.packs.length<=8);
 const packs=m.packs.map(e=>{const p=verifiedPack(file(e.path),e.sha256);handles.push(p);const meta=p.reader.meta;assert.equal(meta.sourceSha256,e.sourceSha256);assert.equal(meta.productId,e.productId);assert.equal(meta.surfaceKind,'DTM');assert.equal(meta.verticalDatum,'EPSG:3855');assert.equal(meta.verticalUnit,'m');return p;});
 const reader=packs.length===1?packs[0].reader:createMaskedRegionalHeightfieldMosaic(packs.map(p=>p.range));
 return {name:m.name,sample:reader.sample};
});
// Small spatial bands group the native tile frontier without changing coordinates.
const rows=[...observations.rows].sort((a,b)=>Math.floor(a[4]*20)-Math.floor(b[4]*20)||Math.floor(a[5]*20)-Math.floor(b[5]*20)||a[4]-b[4]);
const stage=mkdtempSync(join(dirname(resolve(outputPath)),'.terrain-reference-'));const staged=join(stage,'observations.csv');
let fd:number|undefined;
try{
 fd=openSync(staged,'wx');let written=0;
 const write=(text:string)=>{const data=Buffer.from(text);let pos=0;while(pos<data.length){const n=writeSync(fd!,data,pos,data.length-pos,null);assert.ok(n>0,'short output write');pos+=n;}written+=data.length;};
 write(['granule','beam','segment_begin','segment_end','lat','lon','observed_h','uncertainty_m','regions','N_egm2008',...models.flatMap(m=>[`${m.name}_H`,`${m.name}_h`,`${m.name}_residual`])].join(',')+'\n');
 let out='';
 for(const [id,beam,a,b,lat,lon,h,u,tags] of rows){
  const N=geoid.sample(lat,lon);
  const values=models.flatMap<string|number>(m=>{
   const H=m.sample(lat,lon);if(H===null)return ['','',''];
   const referenced=normalizeReferencedHeight('EPSG:3855',H,N);return [H,referenced.ellipsoidHeightM,h-referenced.ellipsoidHeightM];
  });
  out+=[id,beam,a,b,lat,lon,h,u??'',tags.join('|'),N,...values].join(',')+'\n';
  if(out.length>1_048_576){write(out);out='';}
 }
 if(out)write(out);
 for(const handle of handles)handle.verify();
 assert.equal(fstatSync(fd).size,written,'incomplete reference output');fsyncSync(fd);closeSync(fd);fd=undefined;
 // The final name is never visible while the output is still being written.
 linkSync(staged,outputPath);
}finally{if(fd!==undefined)closeSync(fd);rmSync(stage,{recursive:true,force:true});}
console.log(JSON.stringify({observations:rows.length,models:models.map(m=>m.name),status:'conditional-reference',sourceAuthority:false,geoid:geoid.review.gridSha256}));

}finally{for(const handle of handles.reverse())handle.close();}

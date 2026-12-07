/**
 * File: scripts/narco/publishAssetBatch.mjs — construction-time batch publication.
 * L2 writer; owns temporary siblings and rollback backups, not L1 sources,
 * asset generation, manifest activation, runtime reads or concurrent writers.
 * Depends node:fs/path and sourceArchive.mjs SHA helpers; consumer elevationBaker.mjs.
 * Public publishAssetBatch(outputDir, entries); entries are unique basename/Buffer
 * pairs. Exact bytes and SHA-256, no physical coordinate conversion. Single writer
 * with exclusive output directory required. Stage and validate every destination
 * before replacement. Restore changed files on synchronous replacement failure;
 * preserve recovery directory on rollback failure. No crash/power-loss atomicity,
 * concurrent-reader isolation or cross-filesystem guarantees. Cleanup errors identify publication outcome.
 * Tests asset-batch-publication.mjs, elevation-baker-staging.mjs; native-terrain64.md.
 * Status: implemented for terrain construction, not runtime publication.
 */
import fs from 'node:fs';
import path from 'node:path';
import {sha256Buffer,sha256File} from './sourceArchive.mjs';

export function publishAssetBatch(outputDir,entries){
 const names=new Set();
 // Reject ambiguous destinations and non-byte payloads before any writes.
 const plan=entries.map(([name,buffer],i)=>{
  if(typeof name!=='string'||!name||name==='.'||name==='..'||path.basename(name)!==name||/[\\/]/.test(name)||names.has(name)||!Buffer.isBuffer(buffer))
   throw new TypeError('Invalid asset batch entry: '+name);
  names.add(name);
  const target=path.join(outputDir,name);
  const previous=fs.lstatSync(target,{throwIfNoEntry:false});
  if(previous&&!previous.isFile())throw new Error('Asset destination is not a regular file: '+target);
  const sha256=sha256Buffer(buffer);
  const written=!previous||sha256File(target)!==sha256;
  return {i,target,buffer,previous,written,sha256,byteSize:buffer.length};
 });
 const changed=plan.filter(p=>p.written);
 if(!changed.length)return plan.map(({written,sha256,byteSize})=>({written,sha256,byteSize}));
 fs.mkdirSync(outputDir,{recursive:true});
 const stage=fs.mkdtempSync(path.join(outputDir,'.asset-batch-'));
 const published=[];
 try{
  // Prepare every replacement and backup on the destination filesystem before
  // touching the old generation. A staging failure leaves the originals intact.
  for(const p of changed){
   p.next=path.join(stage,`next-${p.i}`);p.backup=path.join(stage,`old-${p.i}`);
   fs.writeFileSync(p.next,p.buffer,{flag:'wx'});
   if(p.previous){fs.copyFileSync(p.target,p.backup,fs.constants.COPYFILE_EXCL);fs.chmodSync(p.next,p.previous.mode&0o777);}
  }
  // Renaming individual files is atomic; the batch itself is not reader-atomic.
  for(const p of changed){fs.renameSync(p.next,p.target);published.push(p);}
 }catch(error){
  const failures=[];
  // Restore each successfully replaced file or remove a newly created target.
  // Continue attempting every rollback even if one restoration fails.
  for(const p of published.reverse()){
   try{if(p.previous)fs.renameSync(p.backup,p.target);else fs.unlinkSync(p.target);}
   catch(rollback){failures.push(rollback);}
  }
  // Never delete recovery copies when a rollback itself failed.
  if(failures.length)throw new AggregateError([error,...failures],'Asset batch rollback incomplete; recovery files retained at '+stage);
  try{fs.rmSync(stage,{recursive:true,force:true});}
  catch(cleanup){throw new AggregateError([error,cleanup],'Asset batch not published; staging cleanup failed at '+stage);}
  throw error;
 }
 // After every replacement succeeds, cleanup cannot turn publication into a
 // rollback claim. Report the committed outcome and leftover path explicitly.
 try{fs.rmSync(stage,{recursive:true,force:true});}
 catch(cleanup){throw new Error('Asset batch published; staging cleanup failed at '+stage,{cause:cleanup});}
 return plan.map(({written,sha256,byteSize})=>({written,sha256,byteSize}));
}

/**
 * File: tests/catalogue-file-race-fixture.mjs — deterministic post-read substitution fixture.
 * Offline test utility, owns temporary replacement path and scoped Node FS hooks only.
 * Depends node:assert/strict, fs, path, os-independent temporary sibling directory.
 * Consumers tests/catalogue-file-admission.mjs and tests/osm-pbf-extraction.mjs.
 * Public replaceAfterDescriptorRead; bytes, exact pathname; no geography or production IO.
 * Runs serially, restores hooks and removes temporary files even on failure.
 * Assert exactly one descriptor open/close and actual replacement, not a vacuous pass.
 * Does not assert adversarial filesystem confinement or real-world survey authority.
 * Docs: artifacts/r145-file-admission-audit.md; status implemented test helper.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/** Replace the path after the admitted descriptor closes but before the
 * caller can parse or reopen it. Use a new inode, preserving consumed bytes. */
export async function replaceAfterDescriptorRead(file,replacement,mode,reader){
 if(mode!=='stream'&&mode!=='resident')throw Error('Invalid descriptor fixture mode');
 const temp=fs.mkdtempSync(path.join(path.dirname(file),'.descriptor-race-'));
 const alternate=path.join(temp,'replacement');
 const asyncOpen=fs.promises.open,open=fs.openSync,close=fs.closeSync;
 let opened=0,closed=0,targetFd;
 // The replacement must occur exactly once through the actual descriptor boundary.
 const replace=()=>{assert.equal(++closed,1);fs.renameSync(alternate,file);};
 try{
  fs.writeFileSync(alternate,replacement,{flag:'wx'});
  if(mode==='stream'){
   fs.promises.open=async function(name,...args){
    const handle=await asyncOpen.call(this,name,...args);
    if(name===file){
     opened++;const closeHandle=handle.close;
     handle.close=async function(){await closeHandle.call(this);replace();};
    }
    return handle;
   };
  }else{
   fs.openSync=function(name,...args){
    const fd=open.call(this,name,...args);
    if(name===file){opened++;targetFd=fd;}
    return fd;
   };
   fs.closeSync=function(fd){
    close.call(this,fd);
    if(fd===targetFd){targetFd=undefined;replace();}
   };
  }
  // Keep all hooks installed until the reader finishes, so any reopen fails the count.
  const result=await reader();
  assert.equal(opened,1,'fixture did not observe exactly one admitted descriptor');
  assert.equal(closed,1,'fixture did not perform replacement');
  return result;
 }finally{
  fs.promises.open=asyncOpen;fs.openSync=open;fs.closeSync=close;
  fs.rmSync(temp,{recursive:true,force:true});
 }
}

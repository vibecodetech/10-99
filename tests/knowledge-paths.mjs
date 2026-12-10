/**
 * File: tests/knowledge-paths.mjs — canonical Knowledge Base path regression.
 * Owns disposable fixtures; no production state, geography, Git or network writes.
 * Depends node:assert/fs/os/path and scripts/validateKnowledgePaths.mjs; package.json test:unit consumer.
 * Repository-relative UTF-8 paths; deterministic positive/negative controls; cleanup in finally.
 * Tests old live paths, old root, missing canonical required files, immutable links and evidence.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/r158-knowledge-migration-audit.md.
 * Status: R159 staged engineering regression; tracked membership and ancestor controls.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {validateKnowledgePaths} from '../scripts/validateKnowledgePaths.mjs';
const root=fs.mkdtempSync(path.join(os.tmpdir(),'knowledge-paths-'));
const legacy='.'+'aistudio';
const hub='10-99/knowledge/project_engineering_reference';
const tracked=[];
// All fixture paths remain inside the disposable root.
function write(file,content){const p=path.join(root,file);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,content);tracked.push(file);}
const run=()=>validateKnowledgePaths(root,tracked);
try{
  for(const f of ['README.md','metadata.json','artifacts/continuation-state.md','artifacts/source-registry.json','artifacts/reality-acceptance.json'])write(hub+'/'+f,'fixture');
  write('README.md',hub+'/README.md');
  write('scripts/map.mjs','const dest = "'+hub+'";');
  write(hub+'/artifacts/historical-evidence.txt',legacy+'/knowledge/original');
  // Frozen history is not rewritten or mistaken for a live reference.
  write('docs/history.md','https://github.com/vibecodetech/10-99/blob/'+ 'a'.repeat(40)+'/'+legacy+'/knowledge/original');
  assert.equal(run(),'10-99/knowledge');
  write('scripts/map.mjs','const dest = "'+legacy+'/knowledge";');
  assert.throws(run,/legacy live reference: scripts\/map.mjs/);
  write('scripts/map.mjs','const dest = "'+hub+'";');
  write('docs/history.md','https://github.com/vibecodetech/10-99/tree/main/'+legacy+'/knowledge');
  assert.throws(run,/legacy live reference: docs\/history.md/);
  write('docs/history.md','current');
  fs.mkdirSync(path.join(root,legacy));
  assert.throws(run,/legacy root still exists/);
  fs.rmdirSync(path.join(root,legacy));
  tracked.push(legacy+'/old.md');assert.throws(run,/legacy tracked path/);tracked.pop();
  const missing=hub+'/artifacts/reality-acceptance.json';fs.unlinkSync(path.join(root,missing));
  assert.throws(run,/ENOENT|missing canonical file/);
  write(missing,'fixture');
  assert.equal(run(),'10-99/knowledge');
  // Required files must belong to the candidate, not just the local filesystem.
  const untracked=hub+'/metadata.json';
  const position=tracked.indexOf(untracked);tracked.splice(position,1);
  assert.throws(run,/untracked canonical file/);
  tracked.push(untracked);
  // A regular final file through a symlinked parent is not a repository file.
  const hubPath=path.join(root,hub), saved=hubPath+'-saved';
  fs.renameSync(hubPath,saved);
  fs.symlinkSync(saved,hubPath,'dir');
  try{assert.throws(run,/invalid canonical directory|symlink/);}
  finally{fs.unlinkSync(hubPath);fs.renameSync(saved,hubPath);}
  const scriptDir=path.join(root,'scripts'), scriptSaved=scriptDir+'-saved';
  fs.renameSync(scriptDir,scriptSaved);fs.symlinkSync(scriptSaved,scriptDir,'dir');
  try{assert.throws(run,/invalid active path|symlink/);}
  finally{fs.unlinkSync(scriptDir);fs.renameSync(scriptSaved,scriptDir);}
  assert.equal(run(),'10-99/knowledge');
  console.log('Knowledge path PASS: 8 rejection controls, 3 positive controls');
}finally{fs.rmSync(root,{recursive:true,force:true});}

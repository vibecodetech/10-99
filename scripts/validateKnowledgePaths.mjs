/**
 * File: scripts/validateKnowledgePaths.mjs — canonical Knowledge Base path gate.
 * Owns read-only path admission, not migration, historical evidence or runtime assets.
 * Depends node:fs/path/child_process/url; consumers package.json validate, tests/knowledge-paths.mjs.
 * Public validateKnowledgePaths(root, tracked); canonical repository-relative paths, UTF-8 text.
 * Requires real canonical directory, no legacy root, tracked required files, no live legacy path
 * in authored code/CI/root docs. SHA-pinned GitHub history links are intentionally retained.
 * Historical Knowledge Base artifacts are not scanned: their original bytes are evidence.
 * Deterministic sorted failures; no mutation/network. Missing tracked file fails explicitly.
 * Not a general link checker, semantic dependency scanner or complete Unicode path parser.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/r158-knowledge-migration-audit.md.
 * Tests: tests/knowledge-paths.mjs. Status: R159 staged release gate; reject symlink ancestors and untracked required records.
 */
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const legacy='.'+'aistudio';
const canonical='10-99/knowledge';
const hub=canonical+'/project_engineering_reference';
const required=[hub+'/README.md',hub+'/metadata.json',hub+'/artifacts/continuation-state.md',
  hub+'/artifacts/source-registry.json',hub+'/artifacts/reality-acceptance.json'];
const activeKnowledge=new Set([canonical+'/README.md',hub+'/README.md',hub+'/metadata.json',
  ...['governance.md','templates.md','operations.md','source-registry.json'].map(n=>hub+'/artifacts/'+n)]);

// Scan authored files and explicitly active knowledge records, never evidence archives.
function active(file){
  return activeKnowledge.has(file)||/^(?:README\.md|CHANGELOG(?:_[A-Z]+)?\.md|package\.json|\.gitlab-ci\.yml)$/.test(file)||
    /^(?:src|native|scripts|tests|docs|\.github|\.gitlab)\//.test(file)&&/\.(?:[cm]?[jt]sx?|py|cpp|hpp|c|h|cc|hh|cxx|hxx|comp|cu|css|md|jsonc?|ya?ml|sh|toml)$/.test(file);
}
// Match only immutable full-SHA GitHub references; branch URLs remain live references.
function withoutFrozenLinks(source){
  return source.replace(/https:\/\/github\.com\/vibecodetech\/10-99\/(?:blob|tree)\/[0-9a-f]{40}\/[^\s)>\]"']+/g,'');
}
// Check every path component; lstat on the final file alone follows parent symlinks.
function requireRegularPath(root,file,kind){
  let target=root;
  const parts=file.split('/');
  for(const [i,part] of parts.entries()){
    if(!part||part==='.'||part==='..'||part.includes('\\'))throw Error('invalid repository path: '+file);
    target=path.join(target,part);
    const stat=fs.lstatSync(target);
    if(i===parts.length-1&&kind==='file'? !stat.isFile():!stat.isDirectory())
      throw Error('invalid '+(kind==='directory'?'canonical directory':'active path')+': '+file);
  }
  return target;
}
export function validateKnowledgePaths(root,tracked){
  const fail=[];
  const membership=new Set(tracked);
  // lstat detects even a dangling legacy symlink; canonical root must be real.
  try{fs.lstatSync(path.join(root,legacy));fail.push('legacy root still exists');}catch(e){if(e.code!=='ENOENT')throw e;}
  for(const dir of ['10-99',canonical,hub]){
    requireRegularPath(root,dir,'directory');
  }
  for(const file of required){
    if(!membership.has(file))throw Error('untracked canonical file: '+file);
    requireRegularPath(root,file,'file');
  }
  // Track exact file membership rather than recursively following untrusted symlinks.
  for(const file of [...membership].sort()){
    if(file.startsWith(legacy+'/')){fail.push('legacy tracked path: '+file);continue;}
    if(!active(file))continue;
    const target=requireRegularPath(root,file,'file');
    const source=withoutFrozenLinks(fs.readFileSync(target,'utf8'));
    if(source.includes(legacy+'/')||source.includes(legacy+'\\/'))fail.push('legacy live reference: '+file);
  }
  if(fail.length)throw Error(fail.join('\n'));
  return canonical;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const root=execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim();
  const tracked=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
  console.log('Knowledge path PASS: '+validateKnowledgePaths(root,tracked));
}

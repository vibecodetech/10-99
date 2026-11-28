/**
 * File: scripts/generateKnowledgeMap.mjs
 * Purpose: Rebuild an inspectable, bidirectional static module map.
 * Responsibilities: tracked source inventory, literal imports, reverse edges,
 * physical LOC and unresolved references; no source mutation.
 * Non-responsibilities: runtime events, dynamic nonliteral imports, Python
 * module resolution, full symbol/API graph, governed-LOC certification.
 * Architecture: build-time engineering tooling; no runtime dependency.
 * State: writes only generated-file-map.md. Requires npm ci and Git.
 * Depends on: TypeScript parser, Node fs/path/child_process, tracked repository.
 * Consumers: project_engineering_reference/README.md, engineering reviewers.
 * Public surface: node scripts/generateKnowledgeMap.mjs.
 * Invariants: deterministic sorted paths, no external requests; no fabricated edges.
 * Failure modes: missing checkout/dependency or unreadable tracked file fails.
 * Tests: not executed in creation session; verify on checked-out repository.
 * Status: experimental until first execution and review.
 */
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import ts from 'typescript';

// Resolve from Git's actual root rather than assuming the caller's cwd.
const root=execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim();
const tracked=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean).sort();
const known=new Set(tracked);
const authored=tracked.filter(p=>/^(src|scripts|tests)\//.test(p)&&/\.(?:[cm]?[jt]sx?|py|css)$/.test(p));
const records=new Map();
const reverse=new Map();
const externalOrUnresolved=(spec)=>spec.startsWith('.')?'unresolved: '+spec:'external: '+spec;
const resolve=(file,spec)=>{
  const target=path.posix.normalize(path.posix.join(path.posix.dirname(file),spec));
  return [target,target+'.ts',target+'.tsx',target+'.js',target+'.mjs',target+'/index.ts',target+'/index.js'].find(p=>known.has(p));
};

// Parse syntax trees so comments and unrelated strings do not masquerade as imports.
for(const file of authored){
  const source=fs.readFileSync(path.join(root,file),'utf8');
  const specs=new Set();
  let coverage='inventory only; parser not implemented';
  if(/\.[cm]?[jt]sx?$/.test(file)){
    coverage='literal TS/JS imports, exports, import()/require()';
    const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);
    const add=node=>{if(node&&ts.isStringLiteralLike(node))specs.add(node.text);};
    const visit=node=>{
      if(ts.isImportDeclaration(node)||ts.isExportDeclaration(node))add(node.moduleSpecifier);
      if(ts.isImportEqualsDeclaration(node)&&ts.isExternalModuleReference(node.moduleReference))add(node.moduleReference.expression);
      if(ts.isCallExpression(node)&&(node.expression.kind===ts.SyntaxKind.ImportKeyword||
        (ts.isIdentifier(node.expression)&&node.expression.text==='require')))add(node.arguments[0]);
      ts.forEachChild(node,visit);
    };
    visit(ast);
  }
  const direct=new Set(),other=new Set();
  for(const spec of specs){
    const target=spec.startsWith('.')?resolve(file,spec):undefined;
    if(target){
      direct.add(target);
      if(!reverse.has(target))reverse.set(target,new Set());
      reverse.get(target).add(file);
    }else other.add(externalOrUnresolved(spec));
  }
  const lines=source.length?source.split(/\r?\n/).length-(source.endsWith('\n')?1:0):0;
  records.set(file,{direct,other,lines,coverage});
}

// Produce navigable Markdown from the same graph in both directions.
const output='.aistudio/knowledge/project_engineering_reference/artifacts/generated-file-map.md';
const link=p=>'['+p+']('+path.posix.relative(path.posix.dirname(output),p)+')';
const links=set=>[...(set??[])].sort().map(link).join('; ')||'—';
const cell=s=>s.replace(/\|/g,'\\|').replace(/\r?\n/g,' ');
const revision=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
const lines=['# Generated static dependency map','','HEAD at generation: '+revision+'. Working-tree source is read; review git status for uncommitted changes.','Physical LOC includes comments/blanks. Python/CSS and runtime relationships need manual analysis. Empty edges do not prove independence.','',
'| File | Physical LOC | Parser coverage | Imports | Imported by | External/unresolved |','|---|---:|---|---|---|---|'];
for(const [file,r] of records)lines.push('| '+link(file)+' | '+r.lines+' | '+r.coverage+' | '+links(r.direct)+' | '+links(reverse.get(file))+' | '+cell([...r.other].sort().join('; ')||'—')+' |');
lines.push('','## Physical-LOC review candidates','');
for(const [file,r] of [...records].filter(([,r])=>r.lines>=500).sort((a,b)=>b[1].lines-a[1].lines||a[0].localeCompare(b[0])))lines.push('- '+link(file)+': '+r.lines+' lines.');
fs.writeFileSync(path.join(root,output),lines.join('\n')+'\n');
console.log('Wrote '+output+' for '+records.size+' authored files.');

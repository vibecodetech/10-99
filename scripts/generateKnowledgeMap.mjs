/**
 * File: scripts/generateKnowledgeMap.mjs
 * Purpose: Rebuild an inspectable, bidirectional static module map.
 * Responsibilities: tracked source inventory, literal imports, reverse edges,
 * physical LOC, literal native C/C++ includes and unresolved references; no source mutation.
 * Non-responsibilities: runtime events, dynamic nonliteral imports, Python
 * module resolution, full symbol/API graph, governed-LOC certification.
 * Architecture: build-time engineering tooling; no runtime dependency.
 * State: writes only generated-file-map.md. Requires compatible JS AST parser;
 * tracked Git mode or explicit --archive-base=<frozen commit> local archive mode.
 * Parser: KNOWLEDGE_TYPESCRIPT_MODULE points to isolated TypeScript 5.9.3; app compiler unchanged.
 * Depends on: TypeScript parser, Node fs/path/child_process, tracked repository.
 * Consumers: .gitlab/ci/knowledge.yml, historical .github/workflows/knowledge-map.yml, .aistudio/knowledge/project_engineering_reference/README.md.
 * Public surface: node scripts/generateKnowledgeMap.mjs [--archive-base=<sha>].
 * Invariants: deterministic sorted paths, no external requests; no fabricated edges.
 * Failure modes: missing checkout/dependency, invalid archive identity or
 * unreadable source fails. Archive mode maps present authored source and does
 * not assert Git history, verify the supplied SHA, stage or commit changes.
 * Tests/evidence: prior CI 46091185252 failed on TS7 ScriptTarget; rerun workflow after repair.
 * Knowledge/ADR: .aistudio/knowledge/project_engineering_reference/artifacts/decision-log.md.
 * Units: physical lines, repository-relative paths; no geographic units.
 * Lifecycle: one build-time scan, writes generated Markdown; no runtime side effects.
 * Status: experimental until first execution and review.
 */
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL,fileURLToPath} from 'node:url';

// TypeScript 7 is the application compiler; the knowledge tool needs the JS AST API.
// Use an isolated, pinned compatible parser supplied by CI or the local reviewer.
const parserPath=process.env.KNOWLEDGE_TYPESCRIPT_MODULE;
const parserModule=parserPath?await import(pathToFileURL(path.resolve(parserPath)).href):await import('typescript');
const ts=parserModule.default??parserModule;
if(typeof ts.createSourceFile!=='function'||!ts.ScriptTarget)throw new Error('Knowledge map requires the TypeScript JS compiler API. Set KNOWLEDGE_TYPESCRIPT_MODULE to an isolated TypeScript 5.9.3 lib/typescript.js; see knowledge hub.');

// Default Git mode is unchanged. A downloaded repository archive has no
// .git directory, so allow an explicit frozen-base label and enumerate the
// real authored tree, including uncommitted additions, without staging files.
const args=process.argv.slice(2),archiveArg=args.find(a=>a.startsWith('--archive-base='));
if(args.some(a=>!a.startsWith('--archive-base='))||args.length>1)throw Error('Unknown knowledge map argument');
const archiveBase=archiveArg?.slice('--archive-base='.length);
if(archiveArg&&!/^[0-9a-f]{40}$/.test(archiveBase??''))throw Error('Invalid frozen archive base SHA');
const root=archiveBase?path.resolve(fileURLToPath(new URL('..',import.meta.url))):execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim();
function walk(dir){
  // Follow no symlinks; the source inventory is confined to authored roots.
  return fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(entry=>{
    const relative=path.posix.join(dir,entry.name);
    if(entry.isSymbolicLink())throw Error('Symlink in archive source inventory: '+relative);
    return entry.isDirectory()?walk(relative):entry.isFile()?[relative]:[];
  });
}
const tracked=archiveBase?['src','scripts','tests','native'].filter(dir=>fs.existsSync(path.join(root,dir))).flatMap(walk).sort():execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean).sort();
const known=new Set(tracked);
const authored=tracked.filter(p=>/^(src|scripts|tests|native)\//.test(p)&&/\.(?:[cm]?[jt]sx?|py|css|cpp|hpp|c|h|cc|hh|cxx|hxx|comp|cu)$/.test(p));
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
  const declarations=new Set();
  let nonliteral=0;
  let coverage='inventory only; parser not implemented';
  if(/\.[cm]?[jt]sx?$/.test(file)){
    coverage='literal TS/JS imports, exports, import()/require()';
    const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);
    const add=node=>{if(node&&ts.isStringLiteralLike(node))specs.add(node.text);};
    const visit=node=>{
      // Named exported declaration candidates, not semantic/member resolution.
      if(node.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)){
        if(node.name&&ts.isIdentifier(node.name))declarations.add(node.name.text);
        if(ts.isVariableStatement(node))for(const d of node.declarationList.declarations)if(ts.isIdentifier(d.name))declarations.add(d.name.text);
      }
      if(ts.isImportDeclaration(node)||ts.isExportDeclaration(node))add(node.moduleSpecifier);
      if(ts.isImportEqualsDeclaration(node)&&ts.isExternalModuleReference(node.moduleReference))add(node.moduleReference.expression);
      if(ts.isCallExpression(node)&&(node.expression.kind===ts.SyntaxKind.ImportKeyword||
        (ts.isIdentifier(node.expression)&&node.expression.text==='require'))){
        if(node.arguments[0]&&ts.isStringLiteralLike(node.arguments[0]))add(node.arguments[0]);else nonliteral++;
      }
      ts.forEachChild(node,visit);
    };
    visit(ast);
  }else if(/\.(?:cpp|hpp|c|h|cc|hh|cxx|hxx|comp|cu)$/.test(file)){
    // Native includes are lexical, not preprocessor-resolved; keep unresolved edges visible.
    coverage='literal C/C++ includes (lexical); native symbols/link edges manual';
    for(const m of source.matchAll(/^\s*#\s*include\s*(?:"([^"]+)"|<([^>]+)>)/gm)){
      specs.add(m[1]?(m[1].startsWith('.')?m[1]:'./'+m[1]):m[2]);
    }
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
  records.set(file,{direct,other,lines,coverage,declarations,nonliteral});
}

// Produce navigable Markdown from the same graph in both directions.
const output='.aistudio/knowledge/project_engineering_reference/artifacts/generated-file-map.md';
const link=p=>'['+p+']('+path.posix.relative(path.posix.dirname(output),p)+')';
const links=set=>[...(set??[])].sort().map(link).join('; ')||'—';
const cell=s=>s.replace(/\|/g,'\\|').replace(/\r?\n/g,' ');
const revision=archiveBase??execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
const lines=['# Generated static dependency map','',archiveBase?'Uncommitted archive working tree; declared frozen base: '+revision+'. Present authored files scanned, no Git history or commit created.':'HEAD at generation: '+revision+'. Working-tree source is read; review git status for uncommitted changes.','Physical LOC includes comments/blanks. Python/CSS, native link relationships and runtime relationships need manual analysis. Empty edges do not prove independence.','',
'| File | Physical LOC | Parser coverage | Imports | Imported by | External/unresolved | Named exports | Nonliteral calls |','|---|---:|---|---|---|---|---|---:|'];
for(const [file,r] of records)lines.push('| '+link(file)+' | '+r.lines+' | '+r.coverage+' | '+links(r.direct)+' | '+links(reverse.get(file))+' | '+cell([...r.other].sort().join('; ')||'—')+' | '+cell([...r.declarations].sort().join('; ')||'—')+' | '+r.nonliteral+' |');
lines.push('','## Physical-LOC review candidates','');
for(const [file,r] of [...records].filter(([,r])=>r.lines>=500).sort((a,b)=>b[1].lines-a[1].lines||a[0].localeCompare(b[0])))lines.push('- '+link(file)+': '+r.lines+' lines.');
fs.writeFileSync(path.join(root,output),lines.join('\n')+'\n');
console.log('Wrote '+output+' for '+records.size+' authored files.');

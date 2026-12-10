/**
 * File: tests/catalogue-manifest-admission.mjs — bounded manifest bootstrap regression.
 * Offline fixture owns disposable files; no production world or source writes.
 * Depends node:assert/strict, fs, crypto, child_process, os, path, url;
 * catalogueManifest.mjs and validateNativeSourceCatalogue.mjs (public CLI).
 * Consumer tests/catalogue-json.mjs via scripts/validateGeometry.mjs.
 * Units bytes and SHA-256. Deterministic Linux/POSIX tests; requires mkfifo.
 * Prove public validator rejects nonregular bootstrap without blocking, bound
 * before allocation, exact canonical byte identity and writer-reader parity.
 * Fail on absent mutation, deadline, wrong error or overwrite. No trust anchor
 * or physical survey claim. Docs r146-manifest-admission-audit.md.
 * Status: implemented synthetic integration regression; no runtime effects.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {CATALOGUE_MANIFEST_FILE as FILE,CATALOGUE_MANIFEST_MAX_BYTES as LIMIT,
 encodeCatalogueManifest,readCatalogueManifest,writeCatalogueManifest} from '../scripts/narco/catalogueManifest.mjs';

const root=fs.mkdtempSync(join(tmpdir(),'catalogue-manifest-'));
const file=join(root,FILE),cli=fileURLToPath(new URL('../scripts/narco/validateNativeSourceCatalogue.mjs',import.meta.url));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
// Each actual validator invocation has a deadline so a FIFO regression cannot hang CI.
function rejectCLI(pattern){
 const result=spawnSync(process.execPath,[cli,root],{encoding:'utf8',timeout:3000});
 assert.ifError(result.error);assert.equal(result.status,1);assert.match(result.stderr,pattern);
}
try{
 // Bootstrap FIFO must fail promptly at the actual public entrypoint.
 execFileSync('mkfifo',[file]);rejectCLI(/regular file/);fs.unlinkSync(file);
 // Directory, final symlink, and absent file cannot become bootstrap metadata.
 fs.mkdirSync(file);assert.throws(()=>readCatalogueManifest(root),/regular file/);fs.rmdirSync(file);
 const other=join(root,'other.json');fs.writeFileSync(other,'{}');fs.symlinkSync(other,file);
 assert.throws(()=>readCatalogueManifest(root),/symlink|ELOOP/);fs.unlinkSync(file);
 assert.throws(()=>readCatalogueManifest(root),/ENOENT/);
 // Extent guard is checked before allocation, including sparse oversized files.
 fs.writeFileSync(file,'');assert.throws(()=>readCatalogueManifest(root),/bootstrap byte limit/);
 fs.truncateSync(file,LIMIT+1);rejectCLI(/bootstrap byte limit/);fs.unlinkSync(file);
 // Writer and reader agree on the exact UTF-8 boundary, not JS character count.
 const sample={label:'é'.repeat((LIMIT-12)/2)};
 const encoded=encodeCatalogueManifest(sample);assert.equal(encoded.length,LIMIT);
 writeCatalogueManifest(root,sample);
 assert.deepEqual(readCatalogueManifest(root),{manifest:sample,manifestSha256:hash(encoded)});
 assert.throws(()=>writeCatalogueManifest(root,{}),/EEXIST/);
 assert.deepEqual(fs.readFileSync(file),encoded);fs.unlinkSync(file);
 assert.throws(()=>writeCatalogueManifest(root,{label:sample.label+'é'}),/bootstrap byte limit/);
 assert.ok(!fs.existsSync(file));
 // Canonical framing and digest are based on the exact resident bytes.
 fs.writeFileSync(file,'{"schema":0,"schema":1}');rejectCLI(/Noncanonical catalogue JSON/);fs.unlinkSync(file);
 const normal={schema:1,kind:'native-source-catalogue',physicalConstructionStatus:'NOT_CONSTRUCTED'};
 writeCatalogueManifest(root,normal);
 const actual=fs.readFileSync(file);assert.deepEqual(readCatalogueManifest(root),{manifest:normal,manifestSha256:hash(actual)});
 // Replace the path immediately after successful open; no subsequent path read is allowed.
 const replacement=join(root,'replacement');fs.writeFileSync(replacement,'{"changed":true}');
 const open=fs.openSync;let mutated=0;
 try{
  fs.openSync=function(name,...args){const fd=open.call(this,name,...args);if(name===file){fs.renameSync(replacement,file);mutated++;}return fd;};
  assert.deepEqual(readCatalogueManifest(root),{manifest:normal,manifestSha256:hash(actual)});
  assert.equal(mutated,1);assert.equal(fs.readFileSync(file,'utf8'),'{"changed":true}');
 }finally{fs.openSync=open;}
 console.log('CATALOGUE MANIFEST ADMISSION PASS: 9 rejection controls, 3 exact-byte positives, one observed post-open substitution');
}finally{fs.rmSync(root,{recursive:true,force:true});}

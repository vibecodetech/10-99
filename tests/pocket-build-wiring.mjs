/**
 * File: tests/pocket-build-wiring.mjs — Pocket Dimension stylesheet and entry wiring gate.
 * Owns source-level checks only; not browser rendering or authorization.
 * Depends on node:assert/strict and node:fs, index.html, src/index.ts,
 * src/pocket/pocketStudio.ts and pocketStudio.css. Consumer package.json test:unit.
 * Deterministic UTF-8 reads, no network/mutation. Fails missing or duplicate wiring.
 * Knowledge: artifacts/r252-pocket-release.md. Status: R252 candidate.
 */
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
const read=path=>readFileSync(path,'utf8');
const html=read('index.html'),studio=read('src/pocket/pocketStudio.ts'),startup=read('src/index.ts');
const viewport=read('src/pocket/pocketViewport.ts');
const link='<link rel="stylesheet" href="/src/pocket/pocketStudio.css" />';
assert.equal(html.split(link).length,2,'Exactly one stylesheet link is required');
assert.ok(statSync('src/pocket/pocketStudio.css').isFile());
assert.doesNotMatch(studio,/^\s*import\s+['"].*\.css['"]/m);
assert.ok(studio.includes("import {createFieldCommit,finiteField} from './pocketField.ts';"));
const entry=startup.indexOf("await import('./pocket/pocketStudio.ts')");
assert.ok(entry>=0&&entry<startup.indexOf('await narcoWorldRepo.init()'));
assert.ok(startup.includes("exit.textContent='Return to Earth title'"));
assert.ok(startup.includes('await mountPocketStudio();return;'));
assert.ok(studio.includes('await PocketDatabase.open()'));
assert.doesNotMatch(studio,/new PocketStore\(localStorage\)/);
assert.ok(viewport.includes('this.resources.sync(objects,wireframe)'));
assert.ok(viewport.includes('if(!this.pointer.up(e))return;'));
assert.ok(viewport.includes("removeEventListener('lostpointercapture',this.cancelPointer,true)"));
assert.ok(studio.includes('viewportHost,id=>run('));
assert.ok(studio.includes("button('+ New one-acre forest',createForest)"));
assert.ok(studio.includes("searchParams.get('template')==='forest'"));
assert.ok(studio.includes("button('Asset generation FAQ'"));
assert.ok(viewport.includes('createObjectScene(o)'));
assert.ok(viewport.includes('this.flight.dispose()'));
assert.ok(studio.includes("button('Export complete scene JSON',exportScene"));
assert.ok(viewport.includes('createSceneSnapshot(this.content,workspace'));
console.log('Pocket build wiring PASS: stylesheet, isolated entry, startup escape, database, gesture/resource ownership, forest template, FAQ, flight and export');

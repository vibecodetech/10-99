/**
 * Purpose: validate a completed static release for Cloudflare static hosting (Pages or Workers).
 * Responsibilities: file limits, copied world-byte parity, reviewed terrain stage and release identification.
 * Non-responsibilities: building the game, external network access, deployment.
 * Architecture layer: release tooling. Depends on Node filesystem and crypto APIs.
 * File: scripts/preparePagesRelease.mjs; consumer: npm run build:pages and Cloudflare Workers Builds.
 * Depends additionally on release version and commit validators, verifyTerrainReleaseStage.mjs; consumer: npm run build:pages; test: browser release identity.
 * Invariants: matching game/changelog/package version; no missing or changed world files; no symlink or oversized asset.
 * Side effects: writes dist/release.json only after the release checks succeed.
 * Failure modes: throws on an incomplete build, stale world bytes or exceeded limits.
 * State: job-local dist; units: bytes and Git SHA; deterministic for identical inputs.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/operations.md.
 * R67 binds optional Vite review config to the verified stage via verifyTerrainReviewRelease.mjs.
 * R214 candidate checks copied native architecture catalogue and content-addressed parts.
 * Status: Cloudflare checkout identity guard and optional R66 reviewed terrain gate implemented; deployed verification pending. R66 tests/terrain-asset-catalogue.ts.
 */
import fs from 'node:fs';
import {readArchitectureCatalogue} from './architectureArchiveDisk.mjs';
import {validateBuildCommit} from './validateBuildCommit.mjs';
import {validateReleaseVersion} from './validateReleaseVersion.mjs';
import {verifyStagedTerrainAssets} from './verifyTerrainReleaseStage.mjs';
import {verifyTerrainReviewRelease} from './verifyTerrainReviewRelease.mjs';
import {loadEnv} from 'vite';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const dist=path.resolve('dist');
const sourceWorld=path.resolve('public/narco-world');
const distWorld=path.join(dist,'narco-world');
const maxFiles=20_000;
const maxBytes=25*1024*1024;
function inventory(root, dir=root) {
  const files=[];
  for(const e of fs.readdirSync(dir,{withFileTypes:true})) {
    const full=path.join(dir,e.name);
    if(e.isDirectory()) files.push(...inventory(root,full));
    else if(e.isFile()) files.push({full,rel:path.relative(root,full).split(path.sep).join('/'),size:fs.statSync(full).size});
    else throw Error('Unsupported release filesystem entry: '+full);
  }
  return files;
}
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
if(!fs.statSync(path.join(dist,'index.html')).isFile()) throw Error('Missing production index.html');
const builtWorld=new Map(inventory(distWorld).map(f=>[f.rel,f]));
const source=inventory(sourceWorld);
for(const f of source) {
  const built=builtWorld.get(f.rel);
  if(!built||f.size!==built.size||hash(f.full)!==hash(built.full)) throw Error('Production world artifact differs: '+f.rel);
  builtWorld.delete(f.rel);
}
if(builtWorld.size) throw Error('Unexpected stale world assets: '+[...builtWorld.keys()].slice(0,5).join(', '));
// Native constructed archives are independent from the raw world inventory.
const archiveSource=path.resolve('public/architecture'),archiveDist=path.join(dist,'architecture');
const archiveFiles=inventory(archiveSource),archiveBuilt=new Map(inventory(archiveDist).map(f=>[f.rel,f]));
for(const file of archiveFiles){
 const built=archiveBuilt.get(file.rel);
 if(!built||built.size!==file.size||hash(built.full)!==hash(file.full))throw Error('Production architecture differs: '+file.rel);
 if(file.rel.endsWith('.bin')&&hash(file.full)+'.bin'!==file.rel)throw Error('Invalid architecture content address: '+file.rel);
 archiveBuilt.delete(file.rel);
}
if(archiveBuilt.size)throw Error('Unexpected production architecture assets');
const {catalogue}=readArchitectureCatalogue('src/planet/architectureCatalog.ts');
if(fs.readFileSync(path.join(archiveDist,'catalogue.json'),'utf8')!==JSON.stringify(catalogue,null,2)+'\n')throw Error('Architecture catalogue copy differs');
for(const slot of Object.values(catalogue))for(const name of slot.files)
 if(!archiveFiles.some(file=>file.rel===name))throw Error('Missing catalogued architecture part '+name);
const files=inventory(dist).filter(f=>f.rel!=='release.json');
if(files.length+1>maxFiles) throw Error('Cloudflare Pages free file count exceeded');
for(const f of files) if(f.size>maxBytes) throw Error('Cloudflare Pages file size exceeded: '+f.rel);
// Verify explicitly staged research terrain against a separately trusted release anchor.
// Existing releases without terrain staging retain their original behavior.
const terrainCatalogue=await verifyStagedTerrainAssets(distWorld,process.env.TERRAIN_CATALOGUE_SHA256);
// Match Vite's default production-mode environment, including explicit shell overrides.
const terrainReview=await verifyTerrainReviewRelease(distWorld,terrainCatalogue,loadEnv('production',process.cwd(),'VITE_').VITE_TERRAIN_REVIEW_CONFIG);
// Cloudflare metadata must identify the actual checkout; never trust metadata alone.
const checkout=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const commit=validateBuildCommit(checkout,[process.env.WORKERS_CI_COMMIT_SHA,process.env.CF_PAGES_COMMIT_SHA]);
const branch=process.env.WORKERS_CI_BRANCH||process.env.CF_PAGES_BRANCH||process.env.CI_COMMIT_REF_NAME||process.env.GITHUB_REF_NAME||execFileSync('git',['rev-parse','--abbrev-ref','HEAD'],{encoding:'utf8'}).trim();
// Reject mismatched game, package, lockfile and changelog versions before publishing.
const version=validateReleaseVersion();
const largest=files.reduce((a,b)=>a.size>b.size?a:b);
const release={name:'10-99',version,commit,branch,worldFiles:source.length,worldManifestSha256:hash(path.join(distWorld,'manifest.json')),productionFiles:files.length+1,largestAssetBytes:largest.size,architectureFiles:archiveFiles.length,architectureCatalogueSha256:hash(path.join(archiveDist,'catalogue.json')),...(terrainCatalogue?{terrainCatalogue}: {}),...(terrainReview?{terrainReview}: {})};
fs.writeFileSync(path.join(dist,'release.json'),JSON.stringify(release,null,2)+'\n');
console.log('Pages release checks PASS: '+JSON.stringify(release));

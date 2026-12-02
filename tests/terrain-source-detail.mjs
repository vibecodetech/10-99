/**
 * File: tests/terrain-source-detail.mjs — source archive and DEM sampling fixtures.
 * Engineering test; depends on node assert/fs/os/path, elevationDetailPolicy.mjs,
 * terrariumSampler.mjs and sourceArchiveSnapshot.mjs. Consumer validateGeometry.mjs
 * (staged wiring). Metres, Web Mercator pixels, bytes and SHA-256. Temporary
 * filesystem only; no source downloads or writes to project archive. Synthetic
 * tests cannot establish Belize survey accuracy or native local data coverage.
 * Knowledge world-reconstruction.md; staged; no release version change.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {CITY_TERRARIUM_ZOOM,CITY_GRID_SAMPLES,tilePixelSpacingM,withTileHalo} from '../scripts/narco/elevationDetailPolicy.mjs';
import {TerrariumSampler} from '../scripts/narco/terrariumSampler.mjs';
import {archivePath,storeSourceSnapshot,verifySourceSnapshot,recordSourceRevision} from '../scripts/narco/sourceArchiveSnapshot.mjs';

// Higher delivered sample spacing does not imply greater source accuracy.
assert.equal(CITY_TERRARIUM_ZOOM,13);
assert.equal(CITY_GRID_SAMPLES,512);
assert.ok(tilePixelSpacingM(17.5,13)<20&&tilePixelSpacingM(17.5,13)>17);
assert.ok(tilePixelSpacingM(17.5,11)>70);
assert.equal(withTileHalo([{z:3,x:2,y:2},{z:3,x:2,y:2}]).length,9);
assert.equal(withTileHalo([{z:3,x:0,y:0}]).length,6);
assert.throws(()=>withTileHalo([{z:3,x:8,y:2}]),/Invalid terrain tile index/);

// Four distinct tile quadrants make any old clamped-edge interpolation fail.
function tile(x,y,elevation){
 const data=new Uint8Array(256*256*4),v=Math.round((elevation+32768)*256);
 for(let i=0;i<data.length;i+=4){data[i]=(v>>16)&255;data[i+1]=(v>>8)&255;data[i+2]=v&255;data[i+3]=255;}
 return {z:2,x,y,width:256,height:256,data};
}
const tiles=[tile(1,1,0),tile(2,1,10),tile(1,2,20),tile(2,2,30)];
const sampler=new TerrariumSampler(tiles);
const toGeo=(x,y)=>[Math.atan(Math.sinh(Math.PI*(1-2*y/1024)))*180/Math.PI,x/1024*360-180];
assert.ok(Math.abs(sampler.sample(...toGeo(511.5,511.5),2)-15)<1e-9);
assert.ok(Math.abs(sampler.sample(...toGeo(511.5,510),2)-5)<1e-9);
assert.equal(sampler.samplePixel(2,512,512),30);
assert.throws(()=>new TerrariumSampler([tiles[0]]).sample(...toGeo(511.5,511.5),2),/Missing required Terrarium tile/);
assert.throws(()=>sampler.sample(0,0,3),/Missing required Terrarium tile/);
assert.throws(()=>new TerrariumSampler([tiles[0],tiles[0]]),/Duplicate Terrarium tile/);
assert.throws(()=>new TerrariumSampler([{...tiles[0],width:255}]),/Invalid decoded Terrarium tile/);
const invalid=tile(1,1,0);invalid.data[3]=0;
assert.throws(()=>new TerrariumSampler([invalid]).samplePixel(2,256,256),/Invalid\/no-data/);

// Source refresh must retain previous bytes and metadata, including legacy
// archive identity. No destructive overwrite is needed for a new revision.
const root=fs.mkdtempSync(path.join(os.tmpdir(),'1099-source-fixture-'));
try{
 const a=storeSourceSnapshot(root,Buffer.from('first'),'.osm.pbf');
 const same=storeSourceSnapshot(root,Buffer.from('first'),'.osm.pbf');
 const b=storeSourceSnapshot(root,Buffer.from('second'),'.osm.pbf');
 assert.equal(a.relPath,same.relPath);assert.notEqual(a.relPath,b.relPath);
 assert.equal(fs.readFileSync(a.filePath,'utf8'),'first');
 const sourceUrl='https://example.invalid/source.osm.pbf',t1='2026-12-01T00:00:00.000Z',t2='2026-12-01T01:00:00.000Z';
 const entry=({relPath,sha256,byteSize},acquiredAt)=>({relPath,sha256,byteSize,sourceUrl,acquiredAt});
 const index={entries:{}};
 assert.deepEqual(recordSourceRevision(index,'osm',entry(a,t1)),entry(a,t1));
 assert.equal(recordSourceRevision(index,'osm',entry(a,t2)).acquiredAt,t1);
 recordSourceRevision(index,'osm',entry(b,t2));
 assert.deepEqual(index.history.osm,[entry(a,t1)]);
 assert.equal(verifySourceSnapshot(root,index.history.osm[0],sourceUrl),a.filePath);
 assert.equal(verifySourceSnapshot(root,index.entries.osm,sourceUrl),b.filePath);
 assert.throws(()=>verifySourceSnapshot(root,index.entries.osm,'https://example.invalid/other'),/Invalid indexed source snapshot/);
 assert.throws(()=>archivePath(root,'../outside'),/path escape/);
 fs.symlinkSync(os.tmpdir(),path.join(root,'escape'));
 assert.throws(()=>archivePath(root,'escape/unsafe'),/symlink/);
 fs.writeFileSync(a.filePath,'broken');
 assert.throws(()=>verifySourceSnapshot(root,index.history.osm[0],sourceUrl),/checksum mismatch/);
 assert.throws(()=>storeSourceSnapshot(root,Buffer.from('first'),'.osm.pbf'),/checksum mismatch/);
}finally{fs.rmSync(root,{recursive:true,force:true});}
console.log('Terrain source resolution, cross-tile interpolation and immutable archive fixtures PASS');

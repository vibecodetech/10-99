/**
 * File: tests/elevation-baker-staging.mjs — actual baker failure isolation.
 * Engineering regression; consumer scripts/validateGeometry.mjs. Depends on
 * elevationBaker.mjs and fixtures/terrarium64Fixture.mjs.
 * Owns temporary synthetic source tiles and previous artifact witnesses only.
 * WGS84 degrees / metres, deterministic encoded constant height. No network,
 * surveyed data, or permanent asset mutation. Tests pre-publication failure
 * isolation and non-file destination failure, not crash-atomic persistence.
 * Knowledge: native-terrain64.md; R115 regression.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {bakeBelizeElevationAndRasters} from '../scripts/narco/elevationBaker.mjs';
import {constantTerrarium64Fixture} from './fixtures/terrarium64Fixture.mjs';
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'r115-bake-'));
try {
 const tiles=constantTerrarium64Fixture(temp);
 const out=path.join(temp,'out');fs.mkdirSync(out);
 const names=['elevation_belize.bin','elevation_belize_city.bin','belize_albedo.png','belize_relief.png'];
 // Existing generation is represented by distinct immutable byte witnesses.
 const old=names.map(name=>Buffer.from('prior generation '+name));
 names.forEach((name,i)=>fs.writeFileSync(path.join(out,name),old[i]));
 // Invalid raster input throws after the expensive grid build in R114.
 // No output may change on a construction/encoding failure.
 assert.throws(()=>bakeBelizeElevationAndRasters(tiles,null,out),TypeError);
 for(const [i,name] of names.entries())assert.ok(fs.readFileSync(path.join(out,name)).equals(old[i]),'Prior artifact overwritten: '+name);
 // A non-file destination is an actual filesystem failure after encoding.
 fs.unlinkSync(path.join(out,names[3]));fs.mkdirSync(path.join(out,names[3]));
 assert.throws(()=>bakeBelizeElevationAndRasters(tiles,[],out));
 for(const [i,name] of names.slice(0,3).entries())assert.ok(fs.readFileSync(path.join(out,name)).equals(old[i]),'Prior artifact overwritten on IO failure: '+name);
 fs.rmdirSync(path.join(out,names[3]));fs.writeFileSync(path.join(out,names[3]),old[3]);
 const result=bakeBelizeElevationAndRasters(tiles,[],out);
 assert.equal(result.nationalGrid.minElevMeters,-4096);assert.equal(result.cityInsetGrid.maxElevMeters,-4096);
 assert.ok(names.every((name,i)=>!fs.readFileSync(path.join(out,name)).equals(old[i])));
 const repeat=bakeBelizeElevationAndRasters(tiles,[],out);
 assert.equal(repeat.nationalGrid.written,false);assert.equal(repeat.cityInsetGrid.written,false);
 assert.equal(repeat.bakedRasters.albedo.written,false);assert.equal(repeat.bakedRasters.relief.written,false);
 console.log('ELEVATION_BAKER_STAGING_PASS',JSON.stringify({preserved:4,ioPreserved:3,successful:4,idempotent:4,tiles:tiles.length}));
}finally{fs.rmSync(temp,{recursive:true,force:true});}

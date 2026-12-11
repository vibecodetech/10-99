/**
 * File: tests/terrain-grid-topology-mesh.ts — actual tile mesh integration.
 * Engineering CPU integration; owns synthetic sampled wet/dry fixtures, not
 * real-world shoreline truth, GPU rendering or physical collision. Depends on
 * terrainTile.ts, geospatialPipeline.ts, geodesy/wgs84.ts, types.ts,
 * terrainBufferStorage.ts and node:assert/strict. Consumer validateGeometry.mjs.
 * WGS84 degrees, ECEF metres, index/byte counts; deterministic, no source writes.
 * Explicit assertions and disposal. KB r183-terrain-topology-audit.md. Candidate.
 */
import assert from 'node:assert/strict';
import {buildTerrainTile,TILE_GRID_SEGMENTS} from '../src/planet/terrainTile.ts';
import {retainedTerrainBufferBytes,TERRAIN_TILE_BYTES} from '../src/planet/terrainBufferStorage.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {cubeFaceUvToUnitDir,unitDirToLatLon} from '../src/geodesy/wgs84.ts';
import type {TerrainSample} from '../src/types.ts';
const dry:TerrainSample={elevationMeters:2,isLand:true,landMask:1,biome:'grassland',colorR:.2,colorG:.3,colorB:.1,temperatureC:20,moisture:.5,vegetationDensity:.3,provenance:'procedural-detail'};
const wet:TerrainSample={...dry,elevationMeters:-2,isLand:false,waterSurfaceElevM:0,landMask:-1,biome:'continental_shelf'};
const n=TILE_GRID_SEGMENTS,side=n+1;
let tiles=0,centerQueries=0;
// Test all six cube faces and both coarse stage/detail bed representations.
for(let face=0;face<6;face++)for(const level of [0,9])for(const centerWet of [false,true]){
  const x=level===0?0:256,y=level===0?0:256,span=2/(1<<level);
  const uMin=-1+x*span,vMin=-1+y*span;
  const geo=(r:number,c:number)=>{
    const dir=cubeFaceUvToUnitDir(face,uMin+(c/n)*span,vMin+(r/n)*span);
    return unitDirToLatLon(dir.x,dir.y,dir.z);
  };
  const b=geo(0,1),c=geo(1,0),center=geo(.5,.5);
  const equal=(lat:number,lon:number,g:{latDeg:number;lonDeg:number})=>lat===g.latDeg&&lon===g.lonDeg;
  const pipe=new GeospatialPipeline();
  // Opposite wet corners only; all other original vertices remain dry.
  pipe.sampleTerrain=(lat,lon)=>equal(lat,lon,b)||equal(lat,lon,c)?wet:dry;
  let queries=0;
  pipe.samplePhysicalTerrain=(lat,lon)=>{
    assert.ok(equal(lat,lon,center),'only ambiguous cell center sampled');
    queries++;return centerWet?wet:dry;
  };
  const tile=buildTerrainTile({face,level,x,y},pipe,false);
  try{
    // Read emitted indices independently of winding correction.
    const index=tile.geometry.index;assert.ok(index);
    const first=Array.from(index.array.slice(0,3)),second=Array.from(index.array.slice(3,6));
    const shared=first.filter(i=>second.includes(i)).sort((a,b)=>a-b);
    assert.deepEqual(shared,centerWet?[1,side]:[0,side+1]);
    assert.equal(queries,1);
    assert.equal(index.count,(n*n+4*n)*6);
    assert.equal(retainedTerrainBufferBytes(tile.geometry),TERRAIN_TILE_BYTES);
    // Verify the temporary wet flags were overwritten by unit mesh normals.
    const normal=tile.geometry.getAttribute('normal');
    for(let i=0;i<side*side;i++)assert.ok(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<1e-5);
    centerQueries+=queries;tiles++;
  }finally{tile.geometry.dispose();}
}
console.log(JSON.stringify({suite:'R183 actual terrain grid topology',tiles,centerQueries,status:'PASS'}));

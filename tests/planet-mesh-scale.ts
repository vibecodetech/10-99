/**
 * File: tests/planet-mesh-scale.ts — native planet diameter and LOD audit.
 * Purpose: independently measure the actual cube-sphere mesh in SI metres,
 * not only the named constants, HUD, country map or procedural size metadata.
 * Responsibilities: all six root faces, high-detail tile, positive elevation,
 * equatorial/polar diameters, quarter arcs and floating-origin invariance.
 * Non-responsibilities: country polygon completeness, DEM source accuracy,
 * camera perception, vertical datum migration, GPU/browser or owner acceptance.
 * Depends on terrainTile.ts, GeospatialPipeline, floatingOrigin.ts, wgs84.ts,
 * src/types.ts and node:assert/strict; consumer scripts/validateGeometry.mjs.
 * Units: WGS84 degrees, ECEF metres. Deterministic flat/elevated fixture;
 * no external source calls or persistent writes. Invalid geometry fails CI.
 * Independent reference: WGS84 a=6378137 m, b=6356752.314245179 m.
 * Knowledge geodesy-physics.md; CHANGELOG v0.1.122-alpha. Status native pending.
 */
import assert from 'node:assert/strict';
import {buildTerrainTile,TILE_GRID_SEGMENTS,type TerrainTileKey} from '../src/planet/terrainTile.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodesicDistanceMeters} from '../src/geodesy/wgs84.ts';
import type {EcefVec3,TerrainSample} from '../src/types.ts';

// Independent numerical ellipsoid parameters, not imported runtime constants.
const a=6378137,b=6356752.314245179;
const centers:EcefVec3[]=[];
const axes=[[a,0,0],[-a,0,0],[0,a,0],[0,-a,0],[0,0,b],[0,0,-b]];
let vertices=0,maxResidualM=0;
const sample=(elevationMeters:number):TerrainSample=>({
  elevationMeters,isLand:true,landMask:1,biome:'urban_coastal',
  colorR:.25,colorG:.5,colorB:.75,temperatureC:0,moisture:0,vegetationDensity:0,
  provenance:'procedural-detail'
});
function auditTile(key:TerrainTileKey,elevation:number) {
  const pipe=new GeospatialPipeline();pipe.sampleTerrain=()=>sample(elevation);
  const tile=buildTerrainTile(key,pipe,false);
  const pos=tile.geometry.getAttribute('position'),dir=tile.geometry.getAttribute('aUnitDir');
  const side=TILE_GRID_SEGMENTS+1;
  assert.ok(pos.count>=side*side&&dir.count>=side*side);
  // Only top-surface vertices are physical terrain; skirts intentionally
  // extend down. Undo the positive geodetic height using the stored normal.
  // Float32 coarse vertices have sub-metre rounding, hence the 1 m bound.
  for(let i=0;i<side*side;i++) {
    const x=tile.centerEcef.x+pos.getX(i)-elevation*dir.getX(i);
    const y=tile.centerEcef.y+pos.getY(i)-elevation*dir.getY(i);
    const z=tile.centerEcef.z+pos.getZ(i)-elevation*dir.getZ(i);
    const residual=Math.abs(Math.sqrt((x*x+y*y)/(a*a)+z*z/(b*b))-1)*a;
    assert.ok(residual<1,`${tile.id} vertex ${i}: ${residual} m`);
    maxResidualM=Math.max(maxResidualM,residual);vertices++;
  }
  // Measure a mesh vertex at the actual tile centre, not just anchor metadata.
  const mid=Math.floor(side/2)*side+Math.floor(side/2);
  const center={x:tile.centerEcef.x+pos.getX(mid),y:tile.centerEcef.y+pos.getY(mid),z:tile.centerEcef.z+pos.getZ(mid)};
  tile.geometry.dispose();
  return center;
}
for(let face=0;face<6;face++) {
  const p=auditTile({face,level:0,x:0,y:0},0);
  const q=axes[face];
  assert.ok(Math.hypot(p.x-q[0],p.y-q[1],p.z-q[2])<.001,'root axis '+face);
  centers.push(p);
}
// Elevated local tiles must not shrink or expand the underlying ellipsoid.
for(const [face,x,y] of [[3,261,352],[0,256,256],[5,255,255]]) {
  auditTile({face,level:9,x,y},100);
}
const distance=(p:EcefVec3,q:EcefVec3)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z);
for(const [i,j,diameter] of [[0,1,2*a],[2,3,2*a],[4,5,2*b]]) {
  assert.ok(Math.abs(distance(centers[i],centers[j])-diameter)<.001);
  // The actual floating-origin conversion translates, not rescales, the mesh.
  const origin=new FloatingOrigin();origin.setOrigin(centers[(i+2)%6]);
  const p=origin.ecefToLocal(centers[i]),q=origin.ecefToLocal(centers[j]);
  assert.ok(Math.abs(p.distanceTo(q)-diameter)<.001);
}
const equatorialQuarter=Math.PI*a/2;
for(const lon of [-180,-90,0,90]) {
  assert.ok(Math.abs(geodesicDistanceMeters({latDeg:0,lonDeg:lon},{latDeg:0,lonDeg:lon+90})-equatorialQuarter)<.01);
}
console.log('PLANET_MESH_SCALE_PASS',JSON.stringify({rootFaces:6,detailTiles:3,vertices,maxResidualM,equatorialDiameterM:distance(centers[0],centers[1]),polarDiameterM:distance(centers[4],centers[5]),equatorialCircumferenceM:4*equatorialQuarter}));

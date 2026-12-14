/**
 * File: tests/mesh-quad-normal-parity.ts — shared quad shading regression.
 * CPU test owns transient buffers only. No graphics, survey or collision acceptance.
 * Imports node:assert/strict, three (independent Triangle oracle) and
 * src/planet/meshPrimitiveBuffers.ts. Invoked by scripts/validateGeometry.mjs.
 * Local metres, dimensionless RGB/UV, deterministic. Violations throw.
 * Implemented R208. See CHANGELOG.md and knowledge artifact r208-release-audit.md.
 */
import assert from 'node:assert/strict';
import {Triangle, Vector3} from 'three';
import {createPosNormUvColBuf, pushColoredQuadUV, pushTaperedCylinder} from '../src/planet/meshPrimitiveBuffers.ts';

// Measure emitted triangles separately, including a collapsed face beside a valid one.
function check(pos:number[], norm:number[]):void {
  assert.equal(norm.length, pos.length);
  for (let offset=0; offset<pos.length; offset+=9) {
    const point=(i:number)=>new Vector3().fromArray(pos,offset+i);
    const expected=new Triangle(point(0),point(3),point(6)).getNormal(new Vector3());
    // All three vertices must agree with the winding, even on a folded quad.
    for (const i of [0,3,6]) {
      const actual=new Vector3().fromArray(norm,offset+i);
      assert.ok(actual.distanceTo(expected)<1e-12, `offset ${offset} actual ${actual.toArray()} expected ${expected.toArray()}`);
    }
  }
}

// Keep a single append target to expose writes into previously emitted channels.
const buf=createPosNormUvColBuf();
const positions:number[]=[], colors:number[]=[], uvs:number[]=[];
for (const [x,y,z] of [[2,1,2],[2,0,2],[2,-3,2],[0,0,2],[2,0,0],[0,0,0],[-2,0,-2]]) {
  pushColoredQuadUV(buf,0,0,0,0,0,2,x,y,z,2,0,0,.1,.4,.8,-1,2,3,4);
  positions.push(0,0,0,0,0,2,x,y,z,0,0,0,x,y,z,2,0,0);
  uvs.push(-1,2,3,2,3,4,-1,2,3,4,-1,4);
  for (let i=0;i<6;i++) colors.push(.1,.4,.8);
  assert.deepEqual(buf.pos,positions);
  assert.deepEqual(buf.uv,uvs);
  assert.deepEqual(buf.col,colors);
  check(buf.pos,buf.norm);
}

// Top or bottom apex collapses exactly one triangle per panel.
for (const [bottom,top] of [[2,0],[0,2],[2,1]]) {
  const cone=createPosNormUvColBuf();
  pushTaperedCylinder(cone,12,4,-9,bottom,top,5,16,false);
  assert.equal(cone.pos.length,16*18);
  check(cone.pos,cone.norm);
}
console.log('MESH_QUAD_NORMAL_PARITY_PASS 14 fixture triangles, 96 tapered panel triangles');

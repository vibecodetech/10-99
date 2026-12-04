/**
 * File: tests/micro-terrain-transaction.ts — resident mesh failure/publication regression.
 * Engineering fixture; actual production 64/128-segment mesh writer, WGS84 degrees/local metres.
 * Depends on three, node:assert/strict, microTerrainGrid.ts, microTerrainGeometry.ts,
 * microTerrainMeshTransaction.ts and localTerrainFrame.ts. Registered by validateGeometry.mjs.
 * Verifies full buffer/normal/bounds/update-version preservation after failed candidate writes,
 * successful retry, and exact Float32 position/normal parity with an independent direct writer.
 * No actual elevation authority, browser, collision or GPU acceptance. Temporary geometry only.
 * R86 register; unified-construction.md; geodesy-physics.md. Failures propagate.
 */
import assert from 'node:assert/strict';
import {BufferAttribute,BufferGeometry} from 'three';
import {createMicroTerrainGrid} from '../src/planet/microTerrainGrid.ts';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';
import {rebuildMicroTerrainGeometry} from '../src/planet/microTerrainGeometry.ts';
import {writeMicroTerrainTransaction} from '../src/planet/microTerrainMeshTransaction.ts';
import type {TerrainSample} from '../src/types.ts';
const sample=(elevationMeters:number):TerrainSample=>({elevationMeters,colorR:.2,colorG:.3,colorB:.4,isLand:elevationMeters>=0,landMask:1,biome:'urban_coastal',temperatureC:0,moisture:0,vegetationDensity:0,provenance:'procedural-detail'});
let failures=0,vertices=0;
// Use actual native grid sizes, not a tiny proxy; vary anchors globally.
for(const software of [true,false]){
 const g=createMicroTerrainGrid(software),frame=new LocalTerrainFrame(software?17.5:89.9,software?-88.2:179.9999);
 const attrs=['position','normal','color','aMicroXZ'] as const;
 rebuildMicroTerrainGeometry(g,frame,()=>sample(3));
 const identity=attrs.map(name=>g.getAttribute(name));
 const state=()=>({attrs:attrs.map(name=>{const a=g.getAttribute(name) as BufferAttribute;return {values:a.array.slice(),version:a.version};}),index:g.getIndex()!.array.slice(),box:g.boundingBox?.clone(),sphere:g.boundingSphere?.clone()});
 const before=state();
 // Fail late enough to reproduce the previous partial in-place writes, and at
 // the final sample to demonstrate the entire resident surface is protected.
 const fail=(operation:()=>void)=>{assert.throws(operation);assert.deepEqual(state(),before);attrs.forEach((n,i)=>assert.equal(g.getAttribute(n),identity[i]));failures++;};
 let i=0;
 fail(()=>rebuildMicroTerrainGeometry(g,frame,()=>sample(++i===17?NaN:5)));
 i=0;fail(()=>rebuildMicroTerrainGeometry(g,frame,()=>{if(++i===identity[0].count)throw Error('late sampler failure');return sample(5);}));
 i=0;fail(()=>rebuildMicroTerrainGeometry(g,frame,()=>sample(5),()=>++i===17?Infinity:2));
 i=0;fail(()=>rebuildMicroTerrainGeometry(g,frame,()=>({...sample(5),colorR:++i===17?NaN:.2})));
 fail(()=>rebuildMicroTerrainGeometry(g,frame,()=>({...sample(5),colorG:1e40})));
 fail(()=>rebuildMicroTerrainGeometry(g,frame,()=>sample(1e40)));
 fail(()=>writeMicroTerrainTransaction(g,(_grid,pos,col)=>{pos.fill(0);col[0]=1;}));
 fail(()=>rebuildMicroTerrainGeometry(g,frame,()=>{rebuildMicroTerrainGeometry(g,frame,()=>sample(1));return sample(5);}));
 // Independently reproduce the former successful output using its direct
 // position/colour writes and Three's normal calculation, including dry seating.
 const expected=g.clone(),p=expected.getAttribute('position'),c=expected.getAttribute('color'),grid=expected.getAttribute('aMicroXZ');
 const h=(lat:number,lon:number)=>sample(lat+lon>0?-4:3);
 const support=()=>2;
 for(let j=0;j<p.count;j++){
  const q=frame.coordinate(grid.getX(j),grid.getY(j)),v=h(q.latDeg,q.lonDeg),out={x:0,y:0,z:0};
  frame.point(q.latDeg,q.lonDeg,v.elevationMeters>-.25?Math.min(v.elevationMeters,support()-.08):v.elevationMeters,out);
  p.setXYZ(j,out.x,out.y,out.z);c.setXYZ(j,v.colorR,v.colorG,v.colorB);
 }
 expected.computeVertexNormals();expected.computeBoundingBox();expected.computeBoundingSphere();
 rebuildMicroTerrainGeometry(g,frame,h,support);
 attrs.forEach((n,j)=>{assert.equal(g.getAttribute(n),identity[j]);assert.deepEqual(g.getAttribute(n).array,expected.getAttribute(n).array);});
 assert.deepEqual(g.boundingBox,expected.boundingBox);assert.deepEqual(g.boundingSphere,expected.boundingSphere);
 for(const n of ['position','normal','color'])assert.equal((g.getAttribute(n) as BufferAttribute).version,before.attrs[attrs.indexOf(n as typeof attrs[number])].version+1);
 vertices+=p.count;expected.dispose();g.dispose();
}
// Structural corruption must fail before any source lookup.
for(const mutate of [
 (g:BufferGeometry)=>g.setIndex([0,1,999999]),
 (g:BufferGeometry)=>g.setAttribute('color',g.getAttribute('position')),
 (g:BufferGeometry)=>g.setAttribute('normal',new BufferAttribute(new Float32Array(3),3)),
 (g:BufferGeometry)=>g.setIndex(null),
 (g:BufferGeometry)=>{g.getAttribute('aMicroXZ').setX(0,NaN);},
]){
 const g=createMicroTerrainGrid(true);mutate(g);let called=false;
 assert.throws(()=>rebuildMicroTerrainGeometry(g,new LocalTerrainFrame(0,0),()=>{called=true;return sample(1);}));
 assert.equal(called,false);failures++;g.dispose();
}
console.log(JSON.stringify({status:'PASS',failureControls:failures,successfulVertices:vertices,gridSizes:[4225,16641],residentAttributesPreserved:true,independentDirectWriterParity:true}));

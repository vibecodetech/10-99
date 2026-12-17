/**
 * tests/blade-topology.ts checks triangle ownership in the emitted plant mesh.
 * CPU geometry test; depends on three, node:assert/strict and src/botany/plantMesh.ts.
 * Consumer: package.json test:unit. Local metres, deterministic, disposable buffers.
 * Throws on cross-surface faces or missing blade connectivity. Visual review separate.
 * Implemented R262. See artifacts/r262-blades.md and CHANGELOG.md.
 */
import assert from 'node:assert/strict';
import {Color,Vector3} from 'three';
import {PlantMesh} from '../src/botany/plantMesh.ts';

// The midrib and margin shades are distinct from the lighter lateral vein shades.
for(const kind of ['oak','birch','red','black','white','buttonwood','spray','needle'] as const){
 const mesh=new PlantMesh();
 mesh.blade(new Vector3(),0,1,.2,new Color(1,1,1),.2,kind);
 const geometry=mesh.finish(),colors=geometry.getAttribute('color');
 const blade:number[]=[];
 for(let i=0;i<colors.count;i++){
  if([1.24,.86,1].some(shade=>Math.abs(colors.getX(i)-shade)<1e-5))blade.push(i);
 }
 // Enumerate expected surface triangles using only the emitted lamina vertices.
 const expected:number[]=[];
 for(let i=3;i<blade.length;i+=3){
  for(const k of [0,1])expected.push(blade[i-3+k],blade[i-2+k],blade[i+k],blade[i-2+k],blade[i+1+k],blade[i+k]);
 }
 const actual:number[]=[],owned=new Set(blade),indices=geometry.getIndex()!;
 for(let i=0;i<indices.count;i+=3){
  const face=[indices.getX(i),indices.getX(i+1),indices.getX(i+2)];
  if(face.some(index=>owned.has(index)))actual.push(...face);
 }
 assert.deepEqual(actual,expected,kind+' blade connectivity');
 geometry.dispose();
}
console.log('PASS blade surface connectivity for eight leaf shapes');

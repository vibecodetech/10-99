/**
 * tests/leaf-anatomy.ts — actual leaf geometry and attachment admission.
 * CPU-only; uses Three vectors, leafAnatomy.ts, plantMesh.ts, habitat.ts.
 * Consumer: test:unit. Local metres; deterministic; disposes output geometry.
 * Tests independent coordinates, color, finite buffers, paired/alternate nodes.
 * No visual acceptance or microscopic biology claim. artifacts/r264-leaf-anatomy.md.
 */
import assert from 'node:assert/strict';
import {Color,Vector3} from 'three';
import {anatomy,leafAttachments,emitLeaf} from '../src/botany/leafAnatomy.ts';
import {PlantMesh,canopyShoot,shoot} from '../src/botany/plantMesh.ts';
import {profiles,type Species} from '../src/botany/habitat.ts';

for(const kind of Object.keys(profiles) as Species[]){
 const start=new Vector3(.4,-.2,.7),end=new Vector3(.8,.15,1.1),axis=end.clone().sub(start);
 const leaves=leafAttachments(kind,start,end,4);
 // Independently project nodes onto the supporting twig.
 for(const [i,leaf] of leaves.entries()){
  const q=leaf.node.clone().sub(start),t=q.dot(axis)/axis.lengthSq();
  assert.ok(t>0&&t<1&&q.cross(axis).length()<1e-10);
  assert.ok(Math.abs(leaf.node.distanceTo(leaf.base)-leaf.length*anatomy[kind].petiole)<1e-10);
  if(i%2===1){
   if(['red','black','white'].includes(kind)){
    assert.ok(leaf.node.distanceTo(leaves[i-1].node)<1e-10);
    const flatten=(v:Vector3)=>v.clone().addScaledVector(axis,-v.dot(axis)/axis.lengthSq()).normalize();
    assert.ok(flatten(leaf.direction).dot(flatten(leaves[i-1].direction))<-.9999);
   }else assert.ok(leaf.node.distanceTo(leaves[i-1].node)>0);
  }
  for(const detailed of [true,false]){
   const mesh=new PlantMesh();emitLeaf(mesh,kind,leaf,detailed);
   const g=mesh.finish(),p=g.getAttribute('position'),colors=g.getAttribute('color');
   const positions=Array.from({length:p.count},(_,j)=>new Vector3().fromBufferAttribute(p,j));
   // Petiole start and end caps and the upper lamina base occupy the actual attachment.
   assert.ok(positions.some(v=>v.distanceTo(leaf.node)<1e-6));
   assert.ok(positions.filter(v=>v.distanceTo(leaf.base)<1e-6).length>=2);
   const lowerColor=new Color(anatomy[kind].underside);
   assert.ok(Array.from({length:colors.count},(_,j)=>Math.abs(colors.getX(j)-lowerColor.r)+Math.abs(colors.getY(j)-lowerColor.g)+Math.abs(colors.getZ(j)-lowerColor.b)).some(d=>d<1e-5));
   assert.ok(positions.every(v=>[v.x,v.y,v.z].every(Number.isFinite)));
   const indices=g.getIndex()!;
   for(let j=0;j<indices.count;j++)assert.ok(indices.getX(j)<p.count);
   g.dispose();
  }
 }
 for(const g of [canopyShoot(kind),shoot(kind)]){
  assert.ok(g.getAttribute('position').count>0);
  g.dispose();
 }
}
assert.throws(()=>leafAttachments('red',new Vector3(),new Vector3(1,0,0),3));
console.log('PASS 48 anatomy/attachment fixtures, 12 shoot builds and invalid paired count');

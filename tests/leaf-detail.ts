/**
 * tests/leaf-detail.ts — independent lamina-mark and tapered tip checks.
 * CPU geometry; depends on three, leafAnatomy.ts, plantMesh.ts, habitat.ts.
 * Consumer package.json test:unit. Local metres, deterministic; disposes buffers.
 * Checks visible vascular triangles adjacent to real blade faces and tapered shoot tips.
 * No rendered or physiological acceptance. See artifacts/r265-leaf-detail.md.
 */
import assert from 'node:assert/strict';
import {Color,Triangle,Vector3} from 'three';
import {anatomy,emitLeaf,leafAttachments} from '../src/botany/leafAnatomy.ts';
import {PlantMesh,canopyShoot} from '../src/botany/plantMesh.ts';
import {profiles,type Species} from '../src/botany/habitat.ts';

const vector=(x:number,y:number,z:number)=>new Vector3(x,y,z);
for(const kind of Object.keys(profiles) as Species[]){
 for(const detailed of [false,true]){
  const leaf=leafAttachments(kind,vector(0,0,0),vector(.05,.15,.3),4)[0];
  const m=new PlantMesh();emitLeaf(m,kind,leaf,detailed);
  const g=m.finish(),p=g.getAttribute('position'),c=g.getAttribute('color'),idx=g.getIndex()!;
  const top=new Color(profiles[kind].leaf),bottom=new Color(anatomy[kind].underside);
  const pigments=[top.clone().lerp(new Color(0xc0cc82),.48),bottom.clone().lerp(new Color(0xd0d6a7),.38)];
  const point=(i:number)=>new Vector3().fromBufferAttribute(p,i);
  const matches=(i:number,color:Color)=>Math.abs(c.getX(i)-color.r)+Math.abs(c.getY(i)-color.g)+Math.abs(c.getZ(i)-color.b)<1e-5;
  const base:Triangle[]=[],marks:Triangle[]=[];
  // Use colors to recover the complete rendered vascular layer independently of generator indices.
  for(let j=0;j<idx.count;j+=3){
   const ids=[idx.getX(j),idx.getX(j+1),idx.getX(j+2)],face=new Triangle(...ids.map(point) as [Vector3,Vector3,Vector3]);
   if(pigments.some(color=>ids.every(i=>matches(i,color))))marks.push(face);
   else base.push(face);
  }
  assert.ok(marks.length>=6,kind+' missing visible veins');
  for(const mark of marks){
   assert.ok(mark.getArea()>1e-12);
   assert.ok(base.some(face=>[mark.a,mark.b,mark.c].every(v=>face.closestPointToPoint(v,new Vector3()).distanceTo(v)<leaf.length*.001)),kind+' floating mark');
  }
  g.dispose();
 }
 const g=canopyShoot(kind),p=g.getAttribute('position'),l=profiles[kind].length;
 const tip=vector(0,l*.8,l*2.9);
 // First three woody rings have five vertices each. The last ring narrows to a sub-mm tip.
 for(let j=10;j<15;j++)assert.ok(Math.abs(new Vector3().fromBufferAttribute(p,j).distanceTo(tip)-.0005)<1e-6);
 g.dispose();
}
console.log('PASS 12 vascular surface fixtures and six tapered shoot tip fixtures');

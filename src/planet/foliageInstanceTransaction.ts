/**
 * File: src/planet/foliageInstanceTransaction.ts — detached instance-buffer writer.
 * L3 CPU construction; owns temporary Float32 matrix/color arrays only, never
 * shared geometry/materials, GPU resources, species selection or scene attachment.
 * Depends on three (InstancedMesh, InstancedBufferAttribute, Matrix4, Color).
 * Consumer: src/planet/biomeFoliageLayer.ts. Public FoliageInstanceTransaction.
 * SI local render metres, linear RGB and column-major transform matrices.
 * Sequential deterministic writes bounded by original immutable mesh capacity;
 * validate all destinations before publication; no source callbacks at commit.
 * Reject invalid, incomplete, reentrant or conflicting writes explicitly.
 * CPU publication only; arbitrary external mutation, GPU upload and OOM excluded.
 * Tests: tests/foliage-stage-transaction.ts; R91 register, unified-construction.md,
 * planetary-continuity.md, CHANGELOG.md. Candidate; browser acceptance pending.
 */
import {InstancedBufferAttribute,type InstancedMesh,type Matrix4,type Color} from 'three';

type Stage={mesh:InstancedMesh;matrix:InstancedBufferAttribute;color:InstancedBufferAttribute|null;capacity:number;
 matrices:Float32Array;colors:Float32Array|null;matrixCount:number;colorCount:number;nextColor:InstancedBufferAttribute|null};
const active=new WeakSet<InstancedMesh>();
const MAX_INSTANCES=10_000; // Above current fixed 220–420 allocations, not a geographical cap.

/** Validate destination array identity and capacity before staging any writes. */
function checkAttribute(attribute:InstancedBufferAttribute,size:number,capacity:number):void{
 if(!(attribute.array instanceof Float32Array)||attribute.itemSize!==size||attribute.normalized||attribute.count!==capacity||attribute.array.length!==capacity*size)
  throw new RangeError('Invalid foliage instance storage');
}

/** One transaction per resident set; old counts and buffers remain visible until commit. */
export class FoliageInstanceTransaction{
 private readonly stages=new Map<InstancedMesh,Stage>();
 private closed=false;
 constructor(meshes:readonly InstancedMesh[]){
  let total=0;
  for(const mesh of meshes){
   if(active.has(mesh)||this.stages.has(mesh))throw new Error('Reentrant or duplicate foliage construction');
   const matrix=mesh.instanceMatrix,color=mesh.instanceColor,capacity=matrix.count;
   if(!Number.isSafeInteger(capacity)||capacity<1||!Number.isSafeInteger(mesh.count)||mesh.count<0||mesh.count>capacity||(total+=capacity)>MAX_INSTANCES)
    throw new RangeError('Invalid foliage instance capacity');
   checkAttribute(matrix,16,capacity);if(color)checkAttribute(color,3,capacity);
   this.stages.set(mesh,{mesh,matrix,color,capacity,matrices:new Float32Array(capacity*16),colors:null,matrixCount:0,colorCount:0,nextColor:null});
  }
  // Acquire all locks only after successful constructor preflight.
  for(const mesh of this.stages.keys())active.add(mesh);
 }
 private get(mesh:InstancedMesh):Stage{
  const s=this.stages.get(mesh);if(!s||this.closed)throw new Error('Inactive foliage transaction');return s;
 }
 setMatrixAt(mesh:InstancedMesh,index:number,matrix:Matrix4):void{
  const s=this.get(mesh);
  if(index!==s.matrixCount||index>=s.capacity)throw new RangeError('Nonsequential foliage matrix write');
  matrix.toArray(s.matrices,index*16);s.matrixCount++;
 }
 setColorAt(mesh:InstancedMesh,index:number,color:Color):void{
  const s=this.get(mesh);
  if(index!==s.colorCount||index>=s.matrixCount)throw new RangeError('Nonsequential foliage color write');
  // Match Three.js default white for unused entries on first allocation.
  s.colors??=new Float32Array(s.capacity*3).fill(1);
  color.toArray(s.colors,index*3);s.colorCount++;
 }
 /** Validate even encoded Float32 values before any resident attribute changes. */
 publish(pairs:readonly (readonly [InstancedMesh,number])[]):void{
  if(this.closed||pairs.length!==this.stages.size||new Set(pairs.map(p=>p[0])).size!==this.stages.size)throw new Error('Incomplete foliage publication');
  for(const [mesh,count] of pairs){
   const s=this.get(mesh);
   if(count!==s.matrixCount||(s.colors!==null&&s.colorCount!==count)||mesh.instanceMatrix!==s.matrix||mesh.instanceColor!==s.color)throw new Error('Foliage destination or count changed');
   checkAttribute(s.matrix,16,s.capacity);if(s.color)checkAttribute(s.color,3,s.capacity);
   for(let i=0;i<count*16;i++)if(!Number.isFinite(s.matrices[i]))throw new RangeError('Nonfinite foliage transform');
   if(s.colors){
    for(let i=0;i<count*3;i++)if(!Number.isFinite(s.colors[i]))throw new RangeError('Nonfinite foliage color');
    // Preallocate new color attribute before the publication boundary.
    if(!s.color)s.nextColor=new InstancedBufferAttribute(s.colors,3);
   }
  }
  // No sampler, callback or allocation of backing storage after this boundary.
  for(const [mesh,count] of pairs){
   const s=this.get(mesh);
   s.matrix.array.set(s.matrices.subarray(0,count*16));
   if(s.nextColor)mesh.instanceColor=s.nextColor;
   else if(s.color&&s.colors)s.color.array.set(s.colors.subarray(0,count*3));
   mesh.count=count;s.matrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
  this.close();
 }
 /** Discard temporary ownership on both failure and success; no shared disposal. */
 close():void{
  if(this.closed)return;this.closed=true;
  for(const mesh of this.stages.keys())active.delete(mesh);
  this.stages.clear();
 }
}

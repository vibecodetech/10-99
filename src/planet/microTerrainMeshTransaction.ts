/**
 * File: src/planet/microTerrainMeshTransaction.ts — bounded local terrain mesh publication.
 * L3 render construction; owns temporary Float32 buffers and staged mesh-derived normals/bounds.
 * Depends on three BufferGeometry/BufferAttribute and microTerrainGrid.ts (vertex budget).
 * Consumer microTerrainGeometry.ts; tests/micro-terrain-transaction.ts.
 * Public writeMicroTerrainTransaction; local east/up/south metres, RGB, triangle indices.
 * Existing indexed, ordinary Float32 attributes retain identity; source grid/topology are
 * read-only. Validate the complete candidate before any resident attribute or bound changes.
 * Deterministic synchronous work, no IO, GPU allocation, collision or datum/source authority.
 * Exceptions, malformed buffers, nonfinite values and reentrant writes reject before publication.
 * Does not provide rollback for arbitrary external mutations by a caller or GPU upload failure.
 * R86 register, unified-construction.md, geodesy-physics.md, CHANGELOG.md. Implemented locally.
 */
import {BufferAttribute,BufferGeometry} from 'three';
import {MAX_MICRO_TERRAIN_VERTICES} from './microTerrainGrid.ts';

const MAX_INDICES=128*128*6;
const constructing=new WeakSet<BufferGeometry>();
/** Only ordinary, non-normalized Float32 attributes are supported by this mesh writer. */
function floatAttribute(geometry:BufferGeometry,name:string,size:number,count:number):BufferAttribute{
 const a=geometry.getAttribute(name);
 if(!(a instanceof BufferAttribute)||!(a.array instanceof Float32Array)||a.normalized||a.itemSize!==size||a.count!==count||a.array.length!==count*size)
  throw new RangeError('Invalid micro-terrain '+name+' attribute');
 return a;
}
/** Check after Float32 encoding as finite input can still overflow GPU storage. */
function finiteArray(values:ArrayLike<number>,label:string):void{
 for(let i=0;i<values.length;i++)if(!Number.isFinite(values[i]))throw new RangeError('Nonfinite micro-terrain '+label);
}
/** Stage all vertex, normal and bounds data away from the resident geometry. */
export function writeMicroTerrainTransaction(geometry:BufferGeometry,write:(grid:Float32Array,positions:Float32Array,colors:Float32Array)=>void):void{
 if(constructing.has(geometry))throw new Error('Reentrant micro-terrain construction');
 const count=geometry.getAttribute('aMicroXZ')?.count??0;
 if(!Number.isSafeInteger(count)||count<3||count>MAX_MICRO_TERRAIN_VERTICES)throw new RangeError('Invalid micro-terrain vertex count');
 const grid=floatAttribute(geometry,'aMicroXZ',2,count),position=floatAttribute(geometry,'position',3,count),
  color=floatAttribute(geometry,'color',3,count),normal=floatAttribute(geometry,'normal',3,count);
 const index=geometry.getIndex();
 if(!index||index.itemSize!==1||index.normalized||!(index.array instanceof Uint16Array||index.array instanceof Uint32Array)||!Number.isSafeInteger(index.count)||index.count<3||index.count>MAX_INDICES||index.count%3!==0)throw new RangeError('Invalid micro-terrain topology');
 // Separate allocations prevent an attribute from overwriting another during publication.
 const buffers=[grid.array.buffer,position.array.buffer,color.array.buffer,normal.array.buffer,index.array.buffer];
 if(new Set(buffers).size!==buffers.length)throw new RangeError('Aliased micro-terrain attributes');
 for(const i of index.array)if(i>=count)throw new RangeError('Micro-terrain triangle index out of range');
 finiteArray(grid.array,'grid');
 const snapshot=(grid.array as Float32Array).slice(),topology=index.clone();
 const positions=new Float32Array(count*3),colors=new Float32Array(count*3);
 // NaN sentinels detect an incomplete writer rather than promoting a missed vertex to zero.
 positions.fill(NaN);colors.fill(NaN);
 const scratch=new BufferGeometry();
 constructing.add(geometry);
 try{
  write(snapshot,positions,colors);
  finiteArray(positions,'position');finiteArray(colors,'color');
  scratch.setAttribute('position',new BufferAttribute(positions,3));scratch.setIndex(topology);
  scratch.computeVertexNormals();scratch.computeBoundingBox();scratch.computeBoundingSphere();
  const normals=scratch.getAttribute('normal'),box=scratch.boundingBox!,sphere=scratch.boundingSphere!;
  finiteArray(normals.array,'normal');finiteArray([...box.min.toArray(),...box.max.toArray(),...sphere.center.toArray(),sphere.radius],'bounds');
  // Caller-owned attributes and topology must still be the same destination at commit.
  if(geometry.getAttribute('position')!==position||geometry.getAttribute('color')!==color||geometry.getAttribute('normal')!==normal||geometry.getAttribute('aMicroXZ')!==grid||geometry.getIndex()!==index)throw new Error('Micro-terrain destination changed during construction');
  for(let i=0;i<snapshot.length;i++)if(snapshot[i]!==grid.array[i])throw new Error('Micro-terrain grid changed during construction');
  for(let i=0;i<topology.count;i++)if(topology.array[i]!==index.array[i])throw new Error('Micro-terrain topology changed during construction');
  // No source callback or geometric calculation remains after the commit boundary.
  position.array.set(positions);color.array.set(colors);normal.array.set(normals.array);
  geometry.boundingBox=box;geometry.boundingSphere=sphere;
  position.needsUpdate=true;color.needsUpdate=true;normal.needsUpdate=true;
 }finally{constructing.delete(geometry);scratch.dispose();}
}

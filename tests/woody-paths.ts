/**
 * tests/woody-paths.ts verifies the emitted trunk in both production tree LODs.
 * Depends on src/botany/tree.ts and habitat.ts. Consumer: package.json test:unit.
 * Local metres, indexed CPU geometry, deterministic seeds, caller-owned disposal.
 * Checks closed trunk connectivity, not Boolean union or visual appearance.
 * Implemented R263; artifacts/r263-woody-paths.md and CHANGELOG.md.
 */
import assert from 'node:assert/strict';
import {treeForm} from '../src/botany/tree.ts';
import {profiles,type Species} from '../src/botany/habitat.ts';
for(const kind of Object.keys(profiles) as Species[])for(const detailed of [false,true])for(const seed of [0,1,42]){
 const {geometry}=treeForm(kind,seed,detailed);
 try{
  // Identify the bole by its base cap position, independently of buffer ordering.
  const pos=geometry.getAttribute('position'),idx=geometry.getIndex()!;
  const adjacency=new Map<number,Set<number>>(),edges=new Map<string,number>();
  for(let i=0;i<idx.count;i+=3)for(let j=0;j<3;j++){
   const a=idx.getX(i+j),b=idx.getX(i+(j+1)%3);
   const neighbors=adjacency.get(a)??new Set<number>();
   neighbors.add(b);adjacency.set(a,neighbors);
   const key=[Math.min(a,b),Math.max(a,b)].join(',');
   edges.set(key,(edges.get(key)??0)+1);
  }
  const y=kind==='red'?.74:-.14;
  let cap=-1;
  for(let i=0;i<pos.count;i++)if(pos.getX(i)===0&&pos.getZ(i)===0&&Math.abs(pos.getY(i)-y)<1e-6)cap=i;
  assert.ok(cap>=0,'Missing trunk base cap');
  const seen=new Set<number>([cap]),queue=[cap];
  // Every incident edge has two faces and the same component reaches the full crown.
  for(const a of queue)for(const b of adjacency.get(a)??[]){
   assert.equal(edges.get([Math.min(a,b),Math.max(a,b)].join(',')),2);
   if(!seen.has(b)){seen.add(b);queue.push(b);}
  }
  assert.equal(seen.size,(detailed?14*12:10*7)+2);
  assert.ok(queue.some(i=>Math.abs(pos.getY(i)-profiles[kind].h*.98)<1e-5));
 }finally{geometry.dispose();}
}
console.log('PASS 36 production trunk topology fixtures');

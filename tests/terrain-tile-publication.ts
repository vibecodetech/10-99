/**
 * File: tests/terrain-tile-publication.ts — terrain replacement ownership fault controls.
 * Engineering test; executes actual publication helper and ByteLeasePool, not
 * Three.js, GPU, geographic reconstruction, geometry creation or frame timing.
 * Depends on node:assert/strict, terrainTilePublication.ts, byteLeasePool.ts.
 * Consumer validateGeometry.mjs. Stable IDs, opaque handles, logical bytes.
 * Deterministic local fixtures; failures exit nonzero; no IO or runtime mocks.
 * KB r186-terrain-publication-audit.md; CHANGELOG v0.1.143-alpha baseline.
 * Status: candidate CPU policy/lifecycle regression.
 */
import assert from 'node:assert/strict';
import {publishTerrainReplacement} from '../src/planet/terrainTilePublication.ts';
import {ByteLeasePool} from '../src/world/streaming/byteLeasePool.ts';

type Tile={id:string;geometry:{token:number};release:()=>void};
let checks=0,failures=0;
const check=(ok:boolean,label:string)=>{checks++;if(!ok){failures++;console.error('FAIL '+label);}};
// Exercise insertion, inactive eviction and same-ID refresh, with both normal
// retirement and an exception after logical old-owner release, as in storage.retire.
for(const kind of ['insert','evict','refresh'] as const)for(const fault of [false,true]){
  const bytes=new ByteLeasePool(300);
  const make=(id:string,token:number):Tile=>{
    const release=bytes.tryReserve(100);assert.ok(release);return {id,geometry:{token},release};
  };
  const root=make('root',0),cache=new Map<string,Tile>([[root.id,root]]);
  const active=new Map([[root.id,{geometry:root.geometry}]]),pins=new Set([root.id]);
  const old=kind==='insert'?undefined:make('old',1);
  if(old){cache.set(old.id,old);if(kind==='refresh')active.set(old.id,{geometry:old.geometry});}
  const built=make(kind==='refresh'?'old':'new',2);
  const error=Error('injected retirement callback exception');
  let observed:unknown,retired=0;
  // The retirement callback observes the real map and mesh handoff at notification time.
  const retire=(tile:Tile)=>{
    retired++;
    try{
      check(tile===old,'retire exact obsolete owner');
      check(cache.get(built.id)===built,'replacement reachable at retirement');
      check(pins.has(built.id),'replacement protected at retirement');
      check(kind!=='refresh'||active.get(built.id)?.geometry===built.geometry,'visible refresh transferred');
      if(fault)throw error;
    }finally{tile.release();}
  };
  try{publishTerrainReplacement(cache,active,pins,built,kind==='refresh'?old:undefined,kind==='evict'?old!:null,retire);}catch(e){observed=e;}
  check(observed===(fault&&old?error:undefined),'exact exception propagation');
  check(retired===Number(Boolean(old)),'retirement count');
  check(cache.size===2&&cache.get('root')===root,'resident count and root ownership');
  check(cache.get(built.id)===built&&pins.has(built.id),'new owner reachable/protected after call');
  check(kind!=='refresh'||active.get(built.id)?.geometry===built.geometry,'active geometry parity');
  check(bytes.stats().chargedBytes===cache.size*100,'charged bytes equal reachable owners');
  // A subsequent full cache retirement must release all logical extents, even
  // when the first eviction callback failed after staged construction.
  for(const tile of cache.values())tile.release();
  cache.clear();
  check(bytes.stats().chargedBytes===0,'flush releases every charge');
}
console.log(JSON.stringify({suite:'R186 terrain publication',checks,failures,status:failures?'FAIL':'PASS'}));
assert.equal(failures,0);

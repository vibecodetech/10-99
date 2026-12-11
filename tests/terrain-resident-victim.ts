/**
 * File: tests/terrain-resident-victim.ts — deterministic terrain eviction policy controls.
 * Engineering test; owns synthetic residency snapshots and independent sort oracle,
 * not actual mesh/byte lifecycle, GPU timing, surveyed geography or persisted data.
 * Depends on node:assert/strict and src/planet/terrainResidentVictim.ts;
 * consumer scripts/validateGeometry.mjs. Units: LOD levels, frame ages, IDs.
 * Deterministic, no IO; failures propagate. Tests all protection subsets, insertion
 * orders, root-only capacity, detail preference and safe coarse reclamation.
 * KB r185-cache-admission-audit.md; CHANGELOG v0.1.143-alpha baseline. Candidate.
 */
import assert from 'node:assert/strict';
import {selectTerrainResidentVictim} from '../src/planet/terrainResidentVictim.ts';

const records=[
  {id:'root',key:{level:0},lastUsedFrame:0},
  {id:'coarse-1',key:{level:1},lastUsedFrame:2},
  {id:'coarse-2',key:{level:2},lastUsedFrame:1},
  {id:'coarse-3',key:{level:3},lastUsedFrame:1},
  {id:'detail-a',key:{level:4},lastUsedFrame:8},
  {id:'detail-b',key:{level:9},lastUsedFrame:8},
  {id:'detail-c',key:{level:5},lastUsedFrame:10},
];
let checks=0,failures=0;
const check=(ok:boolean,label:string)=>{checks++;if(!ok){failures++;if(failures<=5)console.error('FAIL '+label);}};
// Independent oracle sorts first by preference tier, then age and stable ID.
for(let mask=0;mask<2**records.length;mask++){
  const protectedIds=new Set(records.filter((_,i)=>Boolean(mask&(1<<i))).map(r=>r.id));
  const expected=records.filter(r=>r.key.level>0&&!protectedIds.has(r.id))
    .sort((a,b)=>Number(a.key.level<=3)-Number(b.key.level<=3)||a.lastUsedFrame-b.lastUsedFrame||a.id.localeCompare(b.id))[0]??null;
  for(const order of [records,[...records].reverse(),[...records.slice(3),...records.slice(0,3)]]){
    const resident=new Map(order.map(r=>[r.id,r]));
    const before=[...resident];
    const actual=selectTerrainResidentVictim(resident,protectedIds);
    check(actual===expected,'oracle mask '+mask);
    check([...resident].every(([id,r],i)=>id===before[i][0]&&r===before[i][1])&&resident.size===before.length,'no mutation');
  }
}
// Six mandatory roots and four dormant coarse slots: no detail is initially resident.
const roots=Array.from({length:6},(_,i)=>({id:'root-'+i,key:{level:0},lastUsedFrame:0}));
const dormant=Array.from({length:4},(_,i)=>({id:'dormant-'+i,key:{level:i%3+1},lastUsedFrame:i+1}));
const cache=new Map([...roots,...dormant].map(r=>[r.id,r]));
const protectedIds=new Set(roots.map(r=>r.id));
let reclaimed=0;
for(let i=0;i<4;i++){
  const victim=selectTerrainResidentVictim(cache,protectedIds);
  check(victim===dormant[i],'reclaim dormant slot '+i);
  // Simulate caller-owned admission; protect each newly staged representation.
  if(victim){cache.delete(victim.id);const next={id:'new-'+i,key:{level:1},lastUsedFrame:100};cache.set(next.id,next);protectedIds.add(next.id);reclaimed++;}
  check(cache.size===10&&roots.every(r=>cache.get(r.id)===r),'capacity and root identity');
}
check(reclaimed===4,'all four slots available');
check(selectTerrainResidentVictim(cache,new Set(cache.keys()))===null,'all protected denies');
check(selectTerrainResidentVictim(new Map(roots.map(r=>[r.id,r])),new Set())===null,'roots never eligible');
console.log(JSON.stringify({suite:'R185 terrain residency policy',checks,failures,reclaimed,status:failures?'FAIL':'PASS'}));
assert.equal(failures,0);

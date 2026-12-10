/**
 * File: tests/terrain-reference-row-contract.ts — derived reference admission regression.
 * L2 offline test; depends on scripts/narco/terrainReferenceRowContract.mts and
 * node:assert. Tests malformed input rejection before replay opens any source;
 * companion Python tests/terrain-reference-observations.py tests full oracle.
 * WGS84 degrees, ellipsoid metres; fixtures synthetic, no I/O or world changes.
 * Deterministic assertions; failure exits nonzero. R85 register and
 * world-reconstruction.md. Not a survey or physical acceptance test.
 */
import assert from 'node:assert/strict';
import {validateReferenceRows} from '../scripts/narco/terrainReferenceRowContract.mts';
const base=['station1','GNSS',0,0,17,-89,-4.25,.25,['pilot']];
const make=(rows:unknown[])=>({schema:1,status:'conditional-reference',verticalDatum:'EPSG:4979',unit:'m',rows});
let negative=0;
// Match the Python full-audit corruption controls, including reserved `all`.
for(const [i,bad] of [[4,-91],[4,91],[5,181],[5,-181],[6,100001],[7,-1],[7,100001],[7,true],[7,'0.25'],[2,true],[3,2**53],[0,'station\n'],[1,'GNSS,'],[8,['all']],[8,['pilot','pilot']],[8,['pilot|other']],[8,['pilot\n']]] as const){
 const row:unknown[]=[...base];row[i]=bad;assert.throws(()=>validateReferenceRows(make([row])));negative++;
}
// Reject duplicate identity, malformed descriptors and pathological subset fanout.
for(const invalid of [make([base,base]),make([base,['station2',...base.slice(1,8),['all']]]),make([]),make([['bad']]),{...make([base]),schema:true},null,make([['station1',...base.slice(1,8),Array.from({length:513},(_,i)=>`r${i}`)]])]){
 assert.throws(()=>validateReferenceRows(invalid));negative++;
}
// Boundary coordinates and unknown uncertainty remain admissible observations,
// not ground classifications. Historical station identities are supported.
const valid=make([base,['station2','GNSS',0,0,-90,180,0,null,[]],['station3','GNSS',0,0,90,-180,0,0,['pilot']]]);
validateReferenceRows(valid);assert.equal(valid.rows.length,3);
console.log(JSON.stringify({status:'PASS',negative,positive:3}));

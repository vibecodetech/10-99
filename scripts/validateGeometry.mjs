/**
 * Purpose: execute every geometry regression and preserve all failure evidence.
 * Responsibility: test orchestration, never alter test results or production assets.
 */
import {spawnSync} from 'node:child_process';
const tests=['chunk-traversal','road-ownership','road-geometry-ownership','north-front-traversal','bridge-parity','search-dedup','corridor-reconstruction','physical-corridor-surfaces','geodetic-bridge-traversal','terrain-coverage','camera-clearance','dump-truck','north-front-truck','road-surface-parity','waterway-precedence','swing-bridge-assembly','channel-road-continuity','north-front-real-crossing','north-front-landing','median-drain-parity','urban-engine-continuity'];
let failed=0;
for(const test of tests){
  console.log('=== '+test+' ===');
  const result=spawnSync(process.execPath,['--import','tsx','tests/'+test+'.ts'],{stdio:'inherit'});
  if(result.status!==0){failed++;console.error('FAIL '+test, result.error??result.status);}
}
// Construction provenance uses a native JS fixture alongside geometry tests.
const semantics=spawnSync(process.execPath,['tests/road-semantics.mjs'],{stdio:'inherit'});
if(semantics.status!==0){failed++;console.error('FAIL road-semantics',semantics.error??semantics.status);}
console.log('Geometry regressions: '+(tests.length+1-failed)+'/'+(tests.length+1)+' passed');
process.exitCode=failed?1:0;

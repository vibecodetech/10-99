/**
 * File: tests/global-land-mask-source.mjs — L1/L2 exact reproducibility gate.
 * Owns test orchestration only. Depends on node:child_process and
 * scripts/narco/buildGlobalLandMask.mjs; consumer validateGeometry.mjs.
 * No network or writes; deterministic archive and binary payload check.
 * Nonzero or failed spawn throws. KB r178-orbit-audit.md. Candidate.
 */
import {spawnSync} from 'node:child_process';
const result=spawnSync(process.execPath,['scripts/narco/buildGlobalLandMask.mjs','--check'],{stdio:'inherit'});
if(result.error)throw result.error;
if(result.status!==0)throw new Error('Global land source reproduction failed: '+result.status);

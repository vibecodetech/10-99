/**
 * File: scripts/narco/compileReviewedCivilGround.ts — offline reviewed asset CLI.
 * L2 construction tool; reads one exact extracted chunk JSON, explicit review JSON
 * and source checksum arguments; exclusively creates one candidate review bundle.
 * Depends on node:fs, civilGroundReviewCompiler.ts, reviewedGroundAdmission.mjs.
 * Consumer belizeWorldBuilder.mjs --native-ground-review=...; tests civil-reviewed-ground.ts.
 * WGS84 and local metres via review chart. No source downloads, approval creation,
 * overwrite, live pack write, commit or deployment. Missing/invalid controls fail.
 * Run with Node 22.16+ --experimental-transform-types. Staged, not a release.
 */
import {readFileSync,writeFileSync} from 'node:fs';
import {compileReviewedCivilGround,type CivilReviewControls} from '../../src/planet/civilGroundReviewCompiler.ts';
import {createGroundReviewEntry} from './reviewedGroundAdmission.mjs';
const [source,review,osmSha,demSha,output,...extra]=process.argv.slice(2);
if(!source||!review||!osmSha||!demSha||!output||extra.length)throw Error('Usage: compileReviewedCivilGround.ts <chunk.json> <review.json> <osm-sha256> <dem-sha256> <new-output.json>');
// The controls are supplied by a separate reviewer, never generated as a survey.
const chunk=JSON.parse(readFileSync(source,'utf8'));
const controls:CivilReviewControls=JSON.parse(readFileSync(review,'utf8'));
const assembly=compileReviewedCivilGround(chunk.civilFeatures??[],controls);
const entry=createGroundReviewEntry(chunk,assembly,osmSha,demSha);
writeFileSync(output,JSON.stringify({schema:1,entries:[entry]})+'\n',{flag:'wx'});
console.log('Wrote source-bound candidate review; legacy and real-location acceptance remain outstanding.');

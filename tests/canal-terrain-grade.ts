/**
 * File: tests/canal-terrain-grade.ts — finite grade and structural width regression.
 * CPU only; depends on canalTerrainGrade.ts, bankClearanceWidth.ts and assert.
 * Consumer scripts/validateGeometry.mjs. Deterministic metre-space fixtures;
 * no persistent data, actual canvas, mesh, GPU or deployed acceptance.
 * R235 implemented; r235-audit.md. Fails on old profile depression, wrong grade,
 * unbounded footprint, order sensitivity or rail-dependent canal clearance.
 * R237 integration and dependencies in artifacts/r237-audit.md and CHANGELOG.md.
 */
import assert from 'node:assert/strict';
import {CanalTerrainGradeField,canalGradeSample,type CanalGradeSection} from '../src/planet/canalTerrainGrade.ts';
import {bankClearanceWidth} from '../src/planet/bankClearanceWidth.ts';
const section:CanalGradeSection={ring:[[0,-2],[20,-2],[20,2],[0,2]],ax:0,az:0,bx:20,bz:0,startTopAsl:1.5,endTopAsl:2.5};
const field=new CanalTerrainGradeField([section],310,2048);
let grades=0,controls=0,oldFailures=0;
// A raw low DEM or high surface must not determine the hidden vertex. Both
// faces use the existing bank's grade. Independent linear formula in metres.
for(const h of [-3,-.5,1,5])for(const x of [0,2.5,5,10,15,17.5,20])for(const z of [-1.99,0,1.99]){
 const g=field.gradeAt(x,z);assert.ok(g!==null);
 const expected=1.42+x/20;
 assert.ok(Math.abs(g-expected)<1e-12);grades++;
 const old={elevationMeters:h,isLand:h>=0,...(h<0?{waterSurfaceElevM:0}:{})};
 const next=canalGradeSample(old,g);
 assert.equal(next.elevationMeters,g);assert.equal(next.isLand,true);assert.equal(next.waterSurfaceElevM,undefined);
 assert.equal(next.terrainCutout,true);assert.equal(old.elevationMeters,h);
 if(Math.abs(h-expected)>1e-8)oldFailures++;
 // A neighboring unmasked dry vertex at the same grade is not dragged down
 // by a hidden raw DEM point. Test interpolation at 1/4 and 3/4 of the edge.
 for(const t of [.25,.75])assert.ok(Math.abs(next.elevationMeters+(expected-next.elevationMeters)*t-expected)<1e-12);
}
for(const [x,z] of [[-1,0],[21,0],[10,3],[100,100],[311,0]]){assert.equal(field.gradeAt(x,z),null);controls++;}
assert.notEqual(field.gradeAt(10,2.2),null);controls++;
const lower={...section,startTopAsl:1,endTopAsl:2};
assert.equal(new CanalTerrainGradeField([section,lower],310,2048).gradeAt(10,0),new CanalTerrainGradeField([lower,section],310,2048).gradeAt(10,0));controls++;
assert.throws(()=>new CanalTerrainGradeField([{...section,startTopAsl:NaN}],310,2048));controls++;
assert.throws(()=>field.gradeAt(NaN,0));controls++;
assert.throws(()=>canalGradeSample({elevationMeters:1,isLand:true},Infinity));controls++;
// A parallel road at 6 m from canal centre, half width 3 m, leaves a
// 0.4 m physical gap to the coping edge at 2.6 m. Generic 4.85 m allowance
// would erase both banks if the same geometry is mirrored and rails unknown.
for(const rail of [false,true])for(const alignment of [.91,.99,1]){
 const width=bankClearanceWidth('canal',alignment,4.85,3,rail);
 assert.equal(width,3);assert.ok(6-width>2.6);controls++;
 if(!rail){assert.ok(6-4.85<2.6);oldFailures++;}
}
assert.equal(bankClearanceWidth('canal',.5,4.85,3,false),4.85);controls++;
assert.equal(bankClearanceWidth('river',1,4.85,3,false),4.85);controls++;
assert.equal(bankClearanceWidth('river',1,4.85,3,true),3);controls++;
assert.equal(bankClearanceWidth('canal',1,4.85,3,false),3);assert.ok(5-3<2.6);controls++;
assert.throws(()=>bankClearanceWidth('canal',1,NaN,3,false));controls++;
console.log(JSON.stringify({status:'PASS',grades,controls,oldFailures}));

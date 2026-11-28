/** Engineering regression: explicit storey elevations, provenance and envelope rejection.
 * Synthetic ASL fixtures only; no surveyed building, geometry or player traversal claim.
 */
import assert from 'node:assert/strict';
import {validateBuildingStoreyPlan as plan} from '../src/planet/buildingStoreyPlan.mjs';
const level=(floorM,ceilingM,confidence='inferred')=>({floorM,ceilingM,source:'synthetic fixture',confidence});
for (const baseM of [1.4, 1200]) {
 const input={baseM,roofM:baseM+10,storeys:[level(baseM,baseM+2.7),level(baseM+3,baseM+5.7,'measured')]};
 const result=plan(input); assert.equal(result.length,2); assert.equal(result[1].confidence,'measured'); assert.ok(Math.abs(result[0].clearHeightM-2.7)<1e-9);
 assert.throws(()=>plan({...input,storeys:[level(baseM,baseM+3),level(baseM+2,baseM+5)]}),RangeError);
 assert.throws(()=>plan({...input,storeys:[level(baseM,baseM+11)]}),RangeError);
 assert.throws(()=>plan({...input,storeys:[{...level(baseM,baseM+2),source:''}]}),TypeError);
 assert.throws(()=>plan({...input,storeys:[level(baseM-1,baseM+2)]}),RangeError);
 assert.throws(()=>plan({...input,storeys:[level(baseM,baseM)]}),RangeError);
}
console.log('Building storey plan regression PASS');

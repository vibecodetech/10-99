/** Verify that production parity classification cannot manufacture a successful result. */
import assert from 'node:assert/strict';
import {verifySurfaceParity} from '../src/dev/surfaceParity.ts';
import type {SurfaceCollisionSample} from '../src/types.ts';
const support: SurfaceCollisionSample = {elevM:1.299,surfaceKind:'sidewalk',visibleElevM:null,colliderElevM:1.299,deltaM:null,roadName:'Fixture',roadWidthM:1.15,hasCollider:true};
assert.equal(verifySurfaceParity(1.299,support).status,'PASS');
assert.equal(verifySurfaceParity(1.299,{...support,elevM:1.06,colliderElevM:1.06}).status,'FAIL');
assert.equal(verifySurfaceParity(1.299,{...support,hasCollider:false,colliderElevM:null}).status,'FAIL');
assert.equal(verifySurfaceParity(null,support).status,'NOT_VERIFIED');
assert.equal(verifySurfaceParity(1.299,null).status,'NOT_VERIFIED');
console.log('Surface parity positive and negative controls passed');

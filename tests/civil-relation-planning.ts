/**
 * File: tests/civil-relation-planning.ts — multipolygon metric reconstruction.
 * Depends on civilConstructionPlan.ts, civilFootprintGeometry.ts and evidence
 * contract. Consumer validateGeometry.mjs. Synthetic metre chart, no survey,
 * IO or game rendering. Validates disjoint outers, hole area and negative
 * controls for outside, touching and overlapping geometry. Staged.
 */
import assert from 'node:assert/strict';
import {planCivilConstruction} from '../src/planet/civilConstructionPlan.ts';
import {civilArea,intersectCivilConvex} from '../src/planet/civilFootprintGeometry.ts';
import type {CivilSourceEvidence,CivilRelationRing,CivilSourceCoordinate} from '../src/world/civilSourceEvidence.ts';
const ring=(role:'outer'|'inner',x:number,z:number,w:number,h:number):CivilRelationRing=>({role,wayRefs:['1'],nodeRefs:['1','2','3','4','1'],coordinates:[[z,x],[z+h,x],[z+h,x+w],[z,x+w],[z,x]]});
const source=(rings:CivilRelationRing[]):CivilSourceEvidence=>({id:'r_1',sourceType:'relation',sourceId:'1',roles:['pavement_area'],geometryKind:'multipolygon',nodeRefs:[],coordinates:[],tags:{type:'multipolygon','area:highway':'primary'},marking:'unknown',relation:{members:[],rings,issue:null}});
const project=([z,x]:CivilSourceCoordinate)=>({x,z});
const outer=ring('outer',0,0,10,10),other=ring('outer',20,0,3,3),hole=ring('inner',3,3,4,4);
const plan=planCivilConstruction([source([outer,other,hole])],project);
assert.equal(plan.areas.length,1);assert.equal(plan.areas[0].role,'vehicle');
const triangles=plan.areas[0].triangles;
const actual=triangles.reduce((s,t)=>s+Math.abs(civilArea(t)),0);assert.ok(Math.abs(actual-93)<1e-8);
assert.equal(triangles.reduce((s,t)=>s+Math.abs(civilArea(intersectCivilConvex(t,hole.coordinates.map(project)))),0),0);
assert.throws(()=>planCivilConstruction([source([outer,ring('inner',12,1,2,2)])],project),/unique containing outer/);
assert.throws(()=>planCivilConstruction([source([outer,ring('inner',0,1,2,2)])],project),/touches/);
assert.throws(()=>planCivilConstruction([source([outer,ring('outer',8,0,5,5)])],project),/Overlapping/);
const incomplete={...source([]),geometryKind:'incomplete' as const,relation:{members:[],rings:[],issue:'missing way'}};
assert.equal(planCivilConstruction([incomplete],project).areas.length,0);
console.log('Civil multipolygon plan PASS: 93m², two outer areas and 16m² interior hole; negative controls passed');

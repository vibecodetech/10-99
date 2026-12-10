/**
 * File: tests/sidewalk-ground-clearance.ts — finite ordinary ground clearance.
 * L3 engineering regression; owns transient synthetic metre-space fixtures.
 * Depends on src/planet/finiteSidewalkPolygonMesh.ts, civilFootprintGeometry.ts,
 * medianPolygonBudget.ts and type contracts civilPavementClip.ts,
 * finiteSidewalkVehicleCut.ts and roadSurfaceTriangles.ts. Imported by
 * tests/finite-sidewalk-polygon-mesh.ts (scripts/validateGeometry.mjs).
 * Public surface: test-only module. Deterministic, local east/up/south metres.
 * Invariants: ground blockers remain effective without crossing records;
 * stale crossing charts retain hard cuts; original grade planes preserved.
 * No world IO, building relocation, GPU, geographic survey or runtime evidence.
 * Knowledge: project_engineering_reference/artifacts/world-reconstruction.md;
 * uncommitted candidate; full integration and deployment not verified.
 */
import assert from 'node:assert/strict';
import {planFiniteSidewalkMesh} from '../src/planet/finiteSidewalkPolygonMesh.ts';
import {civilArea,intersectCivilConvex} from '../src/planet/civilFootprintGeometry.ts';
import {polygonBounds} from '../src/planet/medianPolygonBudget.ts';
import type {RoadSurfacePoint as P,RoadSurfaceQuad} from '../src/planet/roadSurfaceTriangles.ts';
import type {FiniteSidewalkIntersection} from '../src/planet/finiteSidewalkVehicleCut.ts';
import type {PavementExclusionIndex} from '../src/planet/civilPavementClip.ts';

const pt=(x:number,z:number,y=1.16):P=>({x,z,y});
const q:RoadSurfaceQuad=[pt(0,0),pt(0,2),pt(4,2),pt(4,0)];
const rect=(x0:number,z0:number,x1:number,z1:number)=>[pt(x0,z0),pt(x0,z1),pt(x1,z1),pt(x1,z0)];
// The planner contract accepts conservative convex candidates from the index.
// Return all candidates, including disjoint and touching controls, to exercise
// exact narrow-phase admission without relying on spatial-index filtering.
const index=(...rings:readonly P[][]):PavementExclusionIndex=>()=>rings.map(ring=>({ring,bounds:polygonBounds(ring)}));
const area=(plan:NonNullable<ReturnType<typeof planFiniteSidewalkMesh>>)=>plan.triangles.reduce((s,t)=>s+Math.abs(civilArea(t)),0);
const building=rect(1,0,3,1);
// Ordinary 8m² sidewalk with no crossing records, but a 2m² ground blocker.
const plan=planFiniteSidewalkMesh(q,.16,0,1,[],[],0,.5,index(building));
assert.ok(plan,'ordinary sidewalk must not bypass building polygon exclusion');
assert.ok(Math.abs(area(plan)-6)<1e-8);
for(const tri of plan.triangles)assert.ok(Math.abs(civilArea(intersectCivilConvex(tri,building)))<1e-8);
// Existing hard station cuts remain authoritative and are not reclassified.
const hard=planFiniteSidewalkMesh(q,.16,0,1,[[0,.125]],[],0,.5,index(building));
assert.ok(hard&&Math.abs(area(hard)-5)<1e-8);
// Fully occupied area returns an empty plan, not a null fallback signal.
const full=planFiniteSidewalkMesh(q,.16,0,1,[],[],0,.5,index(rect(-1,-1,5,3)));
assert.ok(full&&full.triangles.length===0&&full.faces.length===0);
// Disjoint and boundary-only candidates must not change the old ribbon path.
assert.equal(planFiniteSidewalkMesh(q,.16,0,1,[],[],0,.5,index(rect(5,0,6,1),rect(4,0,5,2))),null);
assert.equal(planFiniteSidewalkMesh(q,.16,0,1,[],[],0,.5),null);
// Stale vehicle charts never restore an old hard interval even when a current
// ground obstacle independently requires the finite planner.
const interval:[number,number]=[0,.125];
const stale:FiniteSidewalkIntersection={interval,ring:[pt(0,0),pt(0,1),pt(.5,0)],quad:[pt(.01,0,1),pt(.01,2,1),pt(4.01,2,1),pt(4.01,0,1)],vehicle:[pt(0,0),pt(0,1),pt(.5,0)]};
const stalePlan=planFiniteSidewalkMesh(q,.16,0,1,[interval],[stale],0,.5,index(building));
assert.ok(stalePlan&&stalePlan.vehicle.length===0&&Math.abs(area(stalePlan)-5)<1e-8);
assert.equal(planFiniteSidewalkMesh(q,.16,0,1,[interval],[stale],0,.5),null);
// Retain both original grade planes, rather than creating a flat slab.
const skew:RoadSurfaceQuad=[q[0],q[1],pt(4,2,1.36),q[3]];
const graded=planFiniteSidewalkMesh(skew,.16,0,1,[],[],0,.5,index(building));
assert.ok(graded&&Math.abs(area(graded)-6)<1e-8);
for(const t of graded.triangles)for(const p of t)assert.ok(Math.abs(p.y-(1.16+.2*Math.min(p.x/4,p.z/2)))<1e-8);
// A folded chart with a positive blocker must fail explicitly rather than
// generate an unverified fallback sidewalk inside the building.
const folded:RoadSurfaceQuad=[q[0],q[2],q[1],q[3]];
assert.throws(()=>planFiniteSidewalkMesh(folded,.16,0,1,[],[],0,.5,index(building)),/Invalid sidewalk ground-exclusion chart/);
console.log('Ordinary sidewalk ground clearance: 8 -> 6 m², zero positive-area blocker overlap; hard cuts, full exclusion, disjoint/touching, stale chart, grade and folded-chart controls PASS');

/**
 * File: tests/civil-physical-footprints.ts — independent finite civil fixtures.
 * Engineering test, node assert; consumers scripts/validateGeometry.mjs.
 * Depends on civilFootprintGeometry.ts, civilPathFootprint.ts,
 * civilConstructionPlan.ts, civilCrossingProjection.ts, civilSourceEvidence.ts.
 * Local metre fixtures with identity-like coordinate projection, not Belize
 * measurements. No IO, rendering or external dependencies. Test concavity,
 * boundaries, shared path subdivision, markings, no phantom paint/support,
 * grade agreement and malformed source negative controls. Status: staged.
 */
import assert from 'node:assert/strict';
import {civilArea,triangulateCivilRing,intersectCivilConvex} from '../src/planet/civilFootprintGeometry.ts';
import {civilPathSections,civilPathSlice} from '../src/planet/civilPathFootprint.ts';
import {planCivilConstruction,civilMetres} from '../src/planet/civilConstructionPlan.ts';
import {projectCivilZebra,type CivilRoadTriangle} from '../src/planet/civilCrossingProjection.ts';
import type {CivilSourceEvidence,CivilSourceCoordinate} from '../src/world/civilSourceEvidence.ts';
const p=(x:number,z:number)=>({x,z});
const area=(rings:readonly (readonly {x:number;z:number}[])[])=>rings.reduce((s,r)=>s+Math.abs(civilArea(r)),0);
const approx=(a:number,b:number,tol=1e-7)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b}`);
const project=([lat,lon]:CivilSourceCoordinate)=>p(lon,lat);
const roadRect=(lo:number,hi:number,z0=-5,z1=5,y=(x:number,z:number)=>1+.02*x+.01*z):CivilRoadTriangle[]=>{
 const q=[p(lo,z0),p(lo,z1),p(hi,z1),p(hi,z0)].map(a=>({...a,y:y(a.x,a.z)}));
 return [[q[0],q[1],q[2]],[q[0],q[2],q[3]]];
};
const source=(overrides:Partial<CivilSourceEvidence>={}):CivilSourceEvidence=>({id:'w_1',sourceType:'way',sourceId:'1',roles:['crossing'],geometryKind:'line',nodeRefs:['1','2'],coordinates:[[0,0],[0,12]],tags:{footway:'crossing','crossing:markings':'zebra',width:'2 m'},marking:'marked',...overrides});

// An L-shaped mapped area has 12 m², never the 16 m² bounding rectangle.
const ring=[p(0,0),p(0,4),p(2,4),p(2,2),p(4,2),p(4,0),p(0,0)];
const triangles=triangulateCivilRing(ring);
approx(area(triangles),12);
assert.ok(triangles.every(t=>civilArea(t)<0));
const missing=[p(2.2,2.2),p(2.2,3.8),p(3.8,3.8),p(3.8,2.2)];
assert.equal(area(triangles.map(t=>intersectCivilConvex(t,missing))),0,'concave missing area must remain empty');
approx(area(triangulateCivilRing([...ring].reverse())),12);
assert.throws(()=>triangulateCivilRing([p(0,0),p(4,4),p(0,4),p(4,0)]),/Self-intersecting/);
assert.throws(()=>triangulateCivilRing([p(0,0),p(0,1),p(0,2)]),/Degenerate/);
assert.throws(()=>triangulateCivilRing([p(0,0),p(4,0),p(2,0),p(4,4),p(0,4)]),/Self-intersecting|Reversing/);
assert.equal(intersectCivilConvex([p(0,0),p(0,1),p(1,1),p(1,0)],[p(1,0),p(1,1),p(2,1),p(2,0)]).length,0);
// Shared miter sections preserve a bent path's boundary without arbitrary caps.
const bent=civilPathSections([p(0,0),p(8,0),p(8,8)],2);
const pieces=civilPathSlice(bent,0,16);
approx(area(pieces),32);
assert.deepEqual(pieces[0].slice(2),[pieces[1][1],pieces[1][0]]);
assert.throws(()=>civilPathSections([p(0,0),p(8,0),p(0,0)],2),/Closed|Reversing/);
assert.throws(()=>civilPathSections([p(0,0),p(.1,0),p(.1,5)],2),/Folded/);
// Native area admission preserves role and does not manufacture material/height.
const mapped=source({id:'w_2',sourceId:'2',roles:['island_area'],geometryKind:'area',coordinates:ring.map(q=>[q.z,q.x] as const),nodeRefs:['1','2','3','4','5','6','1'],tags:{'area:highway':'traffic_island'},marking:'unknown'});
const plan=planCivilConstruction([mapped,source()],project);
assert.equal(plan.areas[0].role,'island');assert.equal(plan.areas[0].surface,null);assert.equal(plan.areas[0].kerbHeightM,null);approx(area(plan.areas[0].triangles),12);
assert.equal(plan.paths[0].widthM,2);assert.equal(plan.paths[0].marking,'zebra');
assert.equal(civilMetres('3 ft'),null);assert.equal(civilMetres('2;3'),null);assert.equal(civilMetres('0.12 m'),.12);
const unknown=planCivilConstruction([source({tags:{footway:'crossing','crossing:markings':'zebra'}})],project);
assert.equal(unknown.paths.length,0);assert.equal(unknown.issues[0].reason,'path width unknown');
const point=planCivilConstruction([source({sourceType:'node',geometryKind:'point',nodeRefs:['1'],coordinates:[[0,2]]})],project);
assert.equal(point.paths.length,0);assert.match(point.issues[0].reason,/path association/);
const elevated=planCivilConstruction([source({tags:{...source().tags,bridge:'yes'}})],project);
assert.equal(elevated.paths.length,0);
const sharedRestriction=source({id:'n_2',sourceId:'2',sourceType:'node',roles:['crossing_restriction'],geometryKind:'point',coordinates:[[0,12]],nodeRefs:['2'],tags:{crossing:'no'},marking:'unknown'});
const blocked=planCivilConstruction([source(),sharedRestriction],project);
assert.equal(blocked.paths[0].marking,'unsupported');
assert.ok(blocked.issues.some(q=>q.reason==='contradictory exact-node crossing evidence'));
const conflict=planCivilConstruction([source({marking:'conflict'})],project);
assert.equal(conflict.paths[0].marking,'unsupported');
assert.throws(()=>planCivilConstruction([source(),source()],project),/Duplicate/);
// Two carriageways separated by a 4m refuge/island: 4 m road per side,
// half the path length is striped, width 2m => exactly 8 m² paint.
const roads=[...roadRect(0,4),...roadRect(8,12)];
const paint=projectCivilZebra(plan.paths[0],roads,()=>true);
approx(area(paint),8);
assert.ok(paint.every(t=>civilArea(t)<0&&t.every(q=>q.x<=4||q.x>=8)));
for(const t of paint)for(const q of t)approx(q.y,1+.02*q.x+.01*q.z+.002,2e-7);
// Coplanar duplicate road tops must not double the paint area.
const duplicatePaint=projectCivilZebra(plan.paths[0],[...roads,...roads],()=>true);
approx(area(duplicatePaint),8);
// Three nearly coplanar surfaces must not form a fuzzy-tie ownership cycle.
const closePlanes=[...roadRect(0,4,-5,5,()=>1),...roadRect(0,4,-5,5,()=>1.0000006),...roadRect(0,4,-5,5,()=>1.0000012)];
const closePaint=projectCivilZebra(plan.paths[0],closePlanes,()=>true);
approx(area(closePaint),4);
for(const t of closePaint)for(const q of t)approx(q.y,1.0020012,2e-7);
// A second accepted plane crosses the first at x=2: the visible paint
// follows the upper surface without generating two layers of stripes.
const crossingPlanes=[...roadRect(0,4,-5,5,(x)=>1+.02*x),...roadRect(0,4,-5,5,(x)=>1.08-.02*x)];
const visible=projectCivilZebra(plan.paths[0],crossingPlanes,()=>true);
approx(area(visible),4);
for(const t of visible)for(const q of t)approx(q.y,Math.max(1+.02*q.x,1.08-.02*q.x)+.002,2e-6);
assert.equal(projectCivilZebra(conflict.paths[0],roads,()=>true).length,0);
const unmarked=planCivilConstruction([source({marking:'unmarked'})],project).paths[0];
assert.equal(projectCivilZebra(unmarked,roads,()=>true).length,0);
assert.equal(projectCivilZebra(plan.paths[0],roads,()=>false).length,0);
// Splitting the original source at a nonstripe station must not reset the
// marking phase or create an extra raised footprint through the median.
const split=planCivilConstruction([source({coordinates:[[0,0],[0,2.25],[0,6.75],[0,12]],nodeRefs:['1','3','4','2']})],project).paths[0];
const splitPaint=projectCivilZebra(split,roads,()=>true);
approx(area(splitPaint),area(paint));
assert.ok(splitPaint.every(t=>t.every(q=>q.x<=4||q.x>=8)));
const refuge=planCivilConstruction([source({roles:['refuge_path'],tags:{footway:'traffic_island',width:'2'}})],project).paths[0];
assert.equal(refuge.role,'refuge');assert.equal(projectCivilZebra(refuge,roads,()=>true).length,0);
console.log('Civil finite footprints PASS: concave mapped area, shared bent sections, explicit crossing admission, two-carriageway paint, grade and unknown-source negatives');

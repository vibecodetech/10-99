/**
 * File: tests/civil-area-partition.ts — mapped area and refuge topology.
 * Engineering test, Node assert. Depends on civilAreaPartition.ts,
 * civilConstructionPlan.ts, civilFootprintGeometry.ts and existing
 * finitePolygonDifference.ts. Consumer scripts/validateGeometry.mjs.
 * Local metric synthetic fixtures, independent area totals and conflict
 * negatives. No surveyed locations, elevations, mesh, collision or IO.
 * Status: staged, uncommitted.
 */
import assert from 'node:assert/strict';
import {civilArea,intersectCivilConvex} from '../src/planet/civilFootprintGeometry.ts';
import {planCivilConstruction} from '../src/planet/civilConstructionPlan.ts';
import {partitionCivilAreas} from '../src/planet/civilAreaPartition.ts';
import type {CivilSourceEvidence,CivilSourceCoordinate} from '../src/world/civilSourceEvidence.ts';
const project=([lat,lon]:CivilSourceCoordinate)=>({x:lon,z:lat});
const rect=(x0:number,x1:number,z0:number,z1:number):CivilSourceCoordinate[]=>[[z0,x0],[z1,x0],[z1,x1],[z0,x1],[z0,x0]];
const source=(id:string,role:'island_area'|'pavement_area',coordinates:readonly CivilSourceCoordinate[],surface?:string):CivilSourceEvidence=>({id:'w_'+id,sourceType:'way',sourceId:id,roles:[role],geometryKind:'area',nodeRefs:coordinates.map((_,i)=>i===coordinates.length-1?'1':String(i+1)),coordinates,tags:{'area:highway':role==='island_area'?'traffic_island':'primary',...(surface?{surface}:{})},marking:'unknown'});
const path=(id:string,role:'crossing'|'refuge_path',z:number):CivilSourceEvidence=>({id:'w_'+id,sourceType:'way',sourceId:id,roles:[role],geometryKind:'line',nodeRefs:['20','21'],coordinates:[[z,0],[z,12]],tags:{footway:role==='crossing'?'crossing':'traffic_island',width:'2','crossing:markings':'zebra'},marking:'marked'});
const sum=(cells:readonly {ring:readonly {x:number;z:number}[]}[])=>cells.reduce((s,r)=>s+Math.abs(civilArea(r.ring)),0);
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
// Two roads 4m wide and a 4m-wide continuous island between them. A refuge
// passage cuts exactly 8m² of its surface, without removing either road.
const left=source('1','pavement_area',rect(0,4,-5,5),'asphalt');
const right=source('2','pavement_area',rect(8,12,-5,5),'asphalt');
const island=source('3','island_area',rect(4,8,-5,5),'grass');
const duplicate=source('4','island_area',rect(4,8,-2,2),'grass');
const records=[left,right,island,duplicate,path('5','refuge_path',0),path('6','crossing',3)];
const q=partitionCivilAreas(planCivilConstruction(records,project));
near(sum(q.surfaces.filter(c=>c.source.role==='vehicle')),80);
near(sum(q.surfaces.filter(c=>c.source.role==='island')),32);
near(sum(q.refuges),8);
near(sum(q.surfaces)+sum(q.refuges),120);
assert.ok(q.refuges.every(c=>c.ring.every(p=>p.x>=4&&p.x<=8&&p.z>=-1&&p.z<=1)));
const crossingOnly=partitionCivilAreas(planCivilConstruction([left,right,island,path('6','crossing',3)],project));
near(sum(crossingOnly.surfaces),120);assert.equal(crossingOnly.refuges.length,0);
// Duplicate overlapping refuge paths do not cut the same island twice.
const repeated=partitionCivilAreas(planCivilConstruction([...records,path('7','refuge_path',0)],project));
near(sum(repeated.refuges),8);
// Separate real vehicle opening remains empty; no inferred island fill.
const separated=partitionCivilAreas(planCivilConstruction([source('8','island_area',rect(4,8,-5,-1)),source('9','island_area',rect(4,8,1,5))],project));
near(sum(separated.surfaces),32);
const opening=rect(4,8,-.9,.9).map(project);
assert.ok(separated.surfaces.every(c=>intersectCivilConvex(c.ring,opening).length===0));
// Contradictory native roles and finishes must not be silently resolved by
// arbitrary draw order or a bounding-box approximation.
assert.throws(()=>partitionCivilAreas(planCivilConstruction([left,source('10','island_area',rect(3,5,-1,1))],project)),/Conflicting civil area ownership/);
assert.throws(()=>partitionCivilAreas(planCivilConstruction([island,source('11','island_area',rect(4,8,-1,1),'concrete')],project)),/Conflicting civil area ownership/);
console.log('Civil area partition PASS: exact 120m² union, 8m² refuge, retained road area, duplicate and conflict controls');

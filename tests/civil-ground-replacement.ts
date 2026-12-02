/**
 * File: tests/civil-ground-replacement.ts — reviewed native batch handoff.
 * Node assertion fixture. Depends on civilGroundAssemblyCodec.ts,
 * civilGroundReplacement.ts, civilGroundCoverage.ts, civilPhysicalMesh.ts,
 * civilPhysicalBuffer.ts, civilFootprintGeometry.ts, pedestrianDeckSupport.ts.
 * Consumer scripts/validateGeometry.mjs (staged). Local metres and WGS84.
 * Synthetic divided carriageways and corrected island, explicit removal,
 * paint, walls, mesh/support transaction, protected and missing scope controls.
 * No actual geographic review, full game rendering or CI claim. Staged.
 */
import assert from 'node:assert/strict';
import {buildCivilPhysicalMesh,type CivilMeshTriangle} from '../src/planet/civilPhysicalMesh.ts';
import {packCivilPhysicalMesh,type CivilPhysicalStrip,type CivilBuffer} from '../src/planet/civilPhysicalBuffer.ts';
import {encodeCivilGroundMesh,groundGeo,decodeCivilGroundMesh} from '../src/planet/civilGroundAssemblyCodec.ts';
import {replaceReviewedCivilGround,type CivilGroundScope,type CivilGroundTargets} from '../src/planet/civilGroundReplacement.ts';
import {CivilGroundCoverage} from '../src/planet/civilGroundCoverage.ts';
import {civilArea,triangulateCivilRing} from '../src/planet/civilFootprintGeometry.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import type {CivilGroundAssembly,CivilGroundRemoval,CivilGroundMaterial} from '../src/world/civilGroundAssembly.ts';
const chart={lat:17.5042,lon:-88.1966,my:111000,mx:106200,radiusM:6371008.8};
const p=(x:number,z:number)=>({x,z});
const rect=(x:number,X:number,z:number,Z:number)=>[p(x,z),p(x,Z),p(X,Z),p(X,z)];
const cell=(sourceId:string,role:'road'|'median',material:CivilGroundMaterial,ring:ReturnType<typeof rect>,height:number)=>({sourceId,role,material,ring,wallMaterial:'curb',heightAt:()=>height});
// Old terrain contains a bogus paved strip between the carriageways, plus
// a raised sidewalk wall that must be removed as part of the same swap.
const old=buildCivilPhysicalMesh([cell('old-left','road','asphalt',rect(0,4,0,10),1),cell('old-right','road','asphalt',rect(8,12,0,10),1),cell('old-center','median','curb',rect(4,8,0,10),1.16)],()=>1);
// A mapped pedestrian/vehicle opening at z=4..6 remains genuinely empty in
// this isolated fixture. Explicit review approves exposing that terrain.
const native=buildCivilPhysicalMesh([cell('left','road','asphalt',rect(0,4,0,10),1),cell('right','road','asphalt',rect(8,12,0,10),1),cell('island-a','median','turf',rect(4,8,0,4),1.16),cell('island-b','median','turf',rect(4,8,6,10),1.16)],()=>1);
const removals:CivilGroundRemoval[]=triangulateCivilRing(rect(4,8,4,6)).map(t=>({reference:'synthetic reviewed ground opening',triangle:t.map(v=>groundGeo({...v,y:1},chart).slice(0,2)) as unknown as CivilGroundRemoval['triangle']}));
const markTriangle:CivilMeshTriangle=[{x:1,z:2,y:1.002},{x:1,z:3,y:1.002},{x:2,z:3,y:1.002}];
const meta:Omit<CivilGroundAssembly,'schema'|'tops'|'walls'>={chunkId:'fixture',reviewReference:'synthetic review only',markingReviewReference:'synthetic complete paint inventory',sourceIds:['left','right','island-a','island-b','mark'],roadIds:['way-a','way-b'],junctionKeys:['j'],roundaboutIds:[],removals,markings:[{sourceId:'mark',color:'white',triangle:markTriangle.map(v=>groundGeo(v,chart)) as unknown as CivilGroundAssembly['markings'][number]['triangle']}]};
const assembly=encodeCivilGroundMesh(native,chart,meta);
const scope:CivilGroundScope={chunkId:'fixture',roadIds:['way-b','way-a'],junctionKeys:['j'],roundaboutIds:[],foreignOwners:false,protectedStructures:false,bounds:{minLat:17.49,maxLat:17.52,minLon:-88.21,maxLon:-88.18},obstacles:[]};
const keys=['asphalt','unpaved','concreteRoad','curb','redCurb','yellowCurb','turf','laneWhite','laneYellow'] as const;
const empty=():CivilBuffer=>({pos:[],norm:[],uv:[]});
function targets():CivilGroundTargets<CivilPhysicalStrip,{kind:string;triangles?:CivilPhysicalStrip['triangles']}>{
 const batch=packCivilPhysicalMesh(old,chart);
 const buffers=Object.fromEntries(keys.map(k=>[k,batch.buffers.get(k)??empty()])) as CivilGroundTargets<CivilPhysicalStrip,{kind:string}>['buffers'];
 // This legacy lane mark must disappear; native inventory owns all paint.
 const v=[{x:5,z:1,y:1.162},{x:5,z:2,y:1.162},{x:6,z:2,y:1.162}];
 for(const q of v){buffers.laneWhite.pos.push(q.x,q.y,q.z);buffers.laneWhite.norm.push(0,1,0);buffers.laneWhite.uv.push(0,0);}
 return {buffers,strips:batch.strips,disks:[]};
}
const t=targets(),result=replaceReviewedCivilGround(assembly,scope,chart,t,s=>s);
assert.equal(result.status,'replaced');assert.equal(result.topTriangles,native.tops.length);assert.equal(result.wallTriangles,native.walls.length);assert.equal(result.markingTriangles,1);
assert.equal(t.buffers.curb.pos.length,native.walls.length*9);assert.equal(t.buffers.laneWhite.pos.length,9);assert.equal(t.buffers.laneWhite.pos[0],1);assert.equal(t.disks.length,0);
const exact=decodeCivilGroundMesh(assembly,chart);
assert.ok(Math.abs(exact.tops.reduce((n,q)=>n-civilArea(q.triangle),0)-112)<1e-6);
const tris=t.strips.flatMap(s=>s.triangles),at=(x:number,z:number)=>deckTriangleElevation(tris,chart.lat-z/chart.my,chart.lon+x/chart.mx);
for(const [x,z,y] of [[2,5,1],[10,5,1],[6,2,1.16],[6,8,1.16]])assert.ok(Math.abs(at(x,z)!-y)<.0001);
assert.equal(at(6,5),null);assert.equal(at(-1,5),null);
// Rejected preparations may not remove any current geometry or support.
function unchanged(candidate:CivilGroundAssembly|undefined,override:Partial<CivilGroundScope>,pattern?:RegExp){
 const q=targets(),before=JSON.stringify(q);
 if(pattern)assert.throws(()=>replaceReviewedCivilGround(candidate,{...scope,...override},chart,q,s=>s),pattern);
 else assert.notEqual(replaceReviewedCivilGround(candidate,{...scope,...override},chart,q,s=>s).status,'replaced');
 assert.equal(JSON.stringify(q),before);
}
unchanged(undefined,{});
unchanged({...assembly,removals:[]},{});
unchanged(assembly,{foreignOwners:true});unchanged(assembly,{protectedStructures:true});unchanged(assembly,{roadIds:['way-a']});
unchanged(assembly,{bounds:{...scope.bounds,maxLon:chart.lon+6/chart.mx}});
unchanged({...assembly,markingReviewReference:''},{},/review identity/);
unchanged({...assembly,tops:[...assembly.tops,assembly.tops[0]]},{},/Overlapping native ground/);
unchanged({...assembly,sourceIds:[]},{},/source reference/);
unchanged(assembly,{obstacles:[rect(1,2,1,2)]},/protected building\/water/);
const badPaint:CivilMeshTriangle=[{x:5,z:1,y:1.162},{x:5,z:2,y:1.162},{x:6,z:2,y:1.162}];
unchanged({...assembly,markings:[{...assembly.markings[0],triangle:badPaint.map(v=>groundGeo(v,chart)) as unknown as CivilGroundAssembly['markings'][number]['triangle']}]},{},/outside native carriageway/);
const unknown=targets();unknown.disks.push({kind:'junction'});const before=JSON.stringify(unknown);assert.equal(replaceReviewedCivilGround(assembly,scope,chart,unknown,s=>s).status,'blocked');assert.equal(JSON.stringify(unknown),before);
// Wall segment endpoints covered independently do not authorize removal of
// the intervening missing horizontal edge.
const covers=new CivilGroundCoverage([rect(0,1,0,1),rect(2,3,0,1)]);
assert.equal(covers.covers([p(.5,.5),p(2.5,.5),p(.5,.5)]),false);
assert.equal(covers.covers([p(.2,.5),p(.8,.5),p(.2,.5)]),true);
console.log('Civil ground replacement PASS: 112m² native surface, explicit 8m² opening, four support heights, two absent probes, legacy walls/paint removed, protected/missing/conflicting scope and geometry controls');

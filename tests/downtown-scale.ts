/**
 * File: tests/downtown-scale.ts
 * Purpose: distinguish geodetic scale from local corridor reconstruction defects.
 * Responsibilities: independent reference lengths, real source cross-section
 * audit, actual projected road mesh width, standing rig height and negative controls.
 * Non-responsibilities: survey, owner visual acceptance, full downtown traversal.
 * Layer: engineering regression, read-only packaged data, no runtime mutations.
 * Depends on: src/geospatial/corridorScaleAudit.ts, geospatialPipeline.ts (same directory),
 * src/geodesy/wgs84.ts, src/planet/chunkRoadBuilder.ts, chunkGeodeticProjection.ts,
 * chunkCorridorTypes.ts, roadMarkingPolicy.ts (same directory), src/character/humanRig.ts,
 * src/constants.ts, src/world/worldRegistryTypes.ts, three, node:fs and assert/strict.
 * Consumer: scripts/validateGeometry.mjs. Units: WGS84 degrees, ENU and SI metres.
 * Deterministic flat-ground mesh fixture; actual stored source ways and footprints.
 * Failure: assertion blocks CI. Known raw-source conflicts are reported OPEN, not
 * treated as a visual acceptance pass. No existing thresholds weakened.
 * Knowledge: .aistudio/knowledge/project_engineering_reference/artifacts/world-reconstruction.md;
 * CHANGELOG.md (0.1.8-alpha). Status: execution pending.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {auditCorridorScale} from '../src/geospatial/corridorScaleAudit.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {geodesicDistanceMeters} from '../src/geodesy/wgs84.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {ChunkGeodeticProjection} from '../src/planet/chunkGeodeticProjection.ts';
import {getEffectiveRoadWidth} from '../src/planet/chunkCorridorTypes.ts';
import {shouldDrawProvisionalEdgeLines} from '../src/planet/roadMarkingPolicy.ts';
import {HumanRig} from '../src/character/humanRig.ts';
import {CHARACTER_CONSTANTS,WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {NarcoChunkData,NarcoBuilding,NarcoRoad} from '../src/world/worldRegistryTypes.ts';

const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunks=Object.values(pack);
const buildings=chunks.flatMap(c=>c.buildings);
function findRoad(id:string):NarcoRoad{
  const road=chunks.flatMap(c=>c.roads).find(r=>r.id===id);
  assert.ok(road,'missing actual source way '+id);
  return road;
}
const albert=findRoad('w_30669714'),bishop=findRoad('w_30669495');
const bishopEast=findRoad('w_1115264781');
// Reference lengths independently calculated with GeographicLib WGS84 inverse
// on the exact source coordinates, 2026-11-27. Not an external survey.
for(const [road,reference] of [[albert,555.0009365370577],[bishop,214.8850199172541]] as const){
  const geo=([latDeg,lonDeg]:[number,number])=>({latDeg,lonDeg});
  const length=road.coords.slice(1).reduce((sum,p,i)=>sum+geodesicDistanceMeters(geo(road.coords[i]),geo(p)),0);
  assert.ok(Math.abs(length-reference)<.02,'WGS84 distance drift: '+road.id+' '+length);
  // The runtime projection must preserve these distances independently of atlas zoom.
  const [lat,lon]=road.coords[0],my=111132,mx=111320*Math.cos(lat*Math.PI/180);
  const projection=new ChunkGeodeticProjection(lat,lon,my,mx);
  const points=road.coords.map(([la,lo])=>{
    const x=(lo-lon)*mx,z=-(la-lat)*my,p={x:0,y:0,z:0};
    projection.point(x,-(x*x+z*z)/(2*WGS84_MEAN_RADIUS),z,p);
    return new T.Vector3(p.x,p.y,p.z);
  });
  const projected=points.slice(1).reduce((sum,p,i)=>sum+p.distanceTo(points[i]),0);
  assert.ok(Math.abs(projected-reference)<.03,'render-frame distance drift: '+road.id);
  console.log('Physical scale',road.id,{reference,length,projected});
}
// Detect the known source conflicts, retaining exact feature IDs. A detection
// test is not a statement that these overlapping inputs are acceptable.
const audit=auditCorridorScale(albert,buildings);
const overlaps=audit.samples.filter(p=>p.insideIds.length);
const ids=[...new Set(overlaps.flatMap(p=>p.insideIds))].sort();
assert.ok(overlaps.length>0&&ids.includes('b_375420728'),'known raw source conflict not detected');
console.log('OPEN Albert source footprint conflicts',JSON.stringify({samples:audit.samples.length,inside:overlaps.length,ids}));
const bishopAudit=auditCorridorScale(bishop,buildings);
assert.ok(bishopAudit.samples.every(p=>!p.insideIds.length),'Bishop source centreline crosses a footprint');
const minSide=Math.min(...bishopAudit.samples.flatMap(p=>[p.leftM??Infinity,p.rightM??Infinity]));
const width=getEffectiveRoadWidth(bishop);
assert.equal(bishop.width,4,'legacy source identity changed');
assert.equal(width,5.5);
assert.ok(minSide>=width/2+1.15+.25,'candidate road envelope lacks sampled clearance: '+minSide);
const tagged={...bishop,width:4,widthEvidence:{source:'osm_width' as const,value:'4'}};
assert.equal(getEffectiveRoadWidth(tagged),4,'new measured tags must win');
assert.equal(getEffectiveRoadWidth({...bishop,id:'unrelated'}),4);
assert.equal(getEffectiveRoadWidth({...bishop,coords:bishop.coords.slice(1)}),4);
assert.equal(getEffectiveRoadWidth(bishopEast),4.2);
console.log('Bishop provisional envelope',JSON.stringify({samples:bishopAudit.samples.length,minSide,rawWidth:bishop.width,renderWidth:width}));
assert.equal(shouldDrawProvisionalEdgeLines(albert),false);
assert.equal(shouldDrawProvisionalEdgeLines(findRoad('w_29371237')),false);
assert.equal(shouldDrawProvisionalEdgeLines({...albert,id:'unrelated'}),true);
assert.equal(shouldDrawProvisionalEdgeLines({...albert,widthEvidence:{source:'osm_width',value:'4'}}),true);

// Measure real generated road vertices rather than accepting width metadata.
// Isolate the exact source way to exclude unrelated junctions from this fixture.
const source=chunks.find(c=>c.roads.some(r=>r.id===bishop.id));assert.ok(source);
const fixture:NarcoChunkData={...source,roads:[bishop],buildings:[],waterways:[],naturalAreas:[],pois:[]};
const [lat,lon]=bishop.coords[0],my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const pipeline=new GeospatialPipeline();
pipeline.sampleElevation=()=>1.5;
const geometry=buildChunkRoadsGeometry(fixture,lat,lon,my,mx,pipeline);
// Measure the actual isolated carriageway material without weakening
// the independent width measurement or the compressed negative control.
const pavement=[geometry.asphalt,geometry.concreteRoad,geometry.unpaved].filter((g):g is T.BufferGeometry=>g!==null);
assert.equal(pavement.length,1);
const surface=pavement[0];
new ChunkGeodeticProjection(lat,lon,my,mx).geometry(surface);
const p=surface.getAttribute('position');
const measured=new T.Vector3(p.getX(0),p.getY(0),p.getZ(0)).distanceTo(new T.Vector3(p.getX(1),p.getY(1),p.getZ(1)));
assert.ok(Math.abs(measured-5.5)<.035,'actual projected road top width '+measured);
assert.ok(geometry.strips.some(s=>s.roadWidthM===5.5&&s.kind==='road'&&s.triangles?.length===2));
surface.scale(.5,.5,.5);
const compressed=new T.Vector3(p.getX(0),p.getY(0),p.getZ(0)).distanceTo(new T.Vector3(p.getX(1),p.getY(1),p.getZ(1)));
assert.ok(Math.abs(compressed-5.5)>.035,'negative control must detect a compressed mesh');
for(const g of Object.values(geometry))if(g instanceof T.BufferGeometry)g.dispose();

// Compare standing visual rig bounds to configured body height; do not
// artificially resize either world geometry or the character for this test.
const rig=new HumanRig();rig.updateMatrixWorld(true);
const bounds=new T.Box3().setFromObject(rig);
const height=bounds.max.y-bounds.min.y;
assert.ok(Math.abs(height-CHARACTER_CONSTANTS.heightMeters)<.025,'standing rig height '+height);
console.log('Projected road mesh width and visual standing rig',JSON.stringify({measured,compressed,height}));
rig.traverse(obj=>{if(obj instanceof T.Mesh)obj.geometry.dispose();});

// Independent positive/negative cross-section controls including open space
// and polygon containment. Coordinates are synthetic, not a surveyed site.
const fixtureRoad:NarcoRoad={...bishop,id:'scale-fixture',coords:[[0,0],[.0001,0]]};
const rect=(id:string,west:number,east:number):NarcoBuilding=>({
  id,name:id,kind:'yes',height:3,roofShape:'',center:[.00005,(west+east)/2],
  footprint:[[-.00001,west],[-.00001,east],[.00011,east],[.00011,west],[-.00001,west]]
});
const clear=auditCorridorScale(fixtureRoad,[rect('west',-.0001,-.00005),rect('east',.00005,.0001)]);
assert.ok(clear.samples.every(s=>!s.insideIds.length&&s.leftM!==null&&s.rightM!==null&&Math.abs(s.leftM-5.566)<.01&&Math.abs(s.rightM-5.566)<.01));
const blocked=auditCorridorScale(fixtureRoad,[rect('obstruction',-.00002,.00002)]);
assert.ok(blocked.samples.every(s=>s.insideIds.includes('obstruction')));
assert.ok(auditCorridorScale(fixtureRoad,[]).samples.every(s=>s.leftM===null&&s.rightM===null&&!s.insideIds.length));
assert.throws(()=>auditCorridorScale(fixtureRoad,[],0));
console.log('Downtown scale diagnostics complete; recorded source conflicts remain OPEN');

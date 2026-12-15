/**
 * File: tests/coastal-building-ground.ts — production source shoreline/floor audit.
 * R222 also depends on src/planet/{localTerrainFrame,microTerrainGrid,
 * microTerrainGeometry,terrainBoundaryMesh}.ts and both r8_c5 and r9_c5 source packs.
 * R222 verifies startup snapshots, ordered simplifications, corner ties and hydration.
 * See artifacts/r222-terrain-audit.md. CPU candidate. Depends also on src/constants.ts.
 * Purpose: prevent the old coastal chord from reappearing across hotel footprint;
 * exercise actual source data, real DEM and grade/overlap diagnostics.
 * Engineering regression, owns only transient geometry and logs.
 * Depends on node:fs, node:assert/strict, three, narcoHydrology.ts, coastlineSourcePolicy.ts,
 * narcoElevationGrid.ts, geospatialPipeline.ts, chunkBuildingBuilder.ts, worldRegistryTypes.ts.
 * Consumer scripts/validateGeometry.mjs. Units WGS84 degrees, metres ASL.
 * Deterministic, no external network or source writes. Failure of corrected coast
 * or source identity is a regression; remaining terrain/part conflicts reported
 * separately, not treated as completed reconstruction.
 * Owner issue #1 MS1128-01/05/06; knowledge world-reconstruction.md; CHANGELOG.md.
 * Status CI pending; source comparisons are not independent survey.
 */
import {LocalTerrainFrame} from "../src/planet/localTerrainFrame.ts";
import {createMicroTerrainGrid} from "../src/planet/microTerrainGrid.ts";
import {terrainVertex,rebuildMicroTerrainGeometry} from "../src/planet/microTerrainGeometry.ts";
import {refineTerrainBoundaries} from "../src/planet/terrainBoundaryMesh.ts";
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {NarcoHydrologyIndex,narcoHydrology} from '../src/world/narcoHydrology.ts';
import {COLD_DETAIL_COASTS,resolveCoastOwnership} from '../src/world/coastlineSourcePolicy.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {NarcoChunkData,NarcoOverviewData} from '../src/world/worldRegistryTypes.ts';

const base='public/narco-world/regions/belize/';
const pack=JSON.parse(fs.readFileSync(base+'chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const source=pack.bz_r90_c58,hotel=source.buildings.find(b=>b.id==='b_295732805');
const coast=source.waterways.find(w=>w.id==='c_1114744560');
assert.ok(hotel&&coast);
assert.deepEqual(COLD_DETAIL_COASTS[0].coords,coast.coords,'cold source snapshot drift');
const overview=JSON.parse(fs.readFileSync(base+'overview_vectors.json','utf8')) as NarcoOverviewData;
const covered=overview.coastlines.find(w=>resolveCoastOwnership('ov_c_fixture',w)?.key===coast.id);
assert.ok(covered,'matching overview coverage changed');
assert.equal(resolveCoastOwnership('unrelated',coast.coords),undefined);
assert.equal(resolveCoastOwnership(coast.id,[...coast.coords].reverse()),undefined);
// Independent old-chord negative control: correct signed line distance in local
// east/north coordinates; all hotel vertices are west of the detailed line.
const legacy=[[17.50422,-88.18788],[17.50820,-88.18845],[17.51297,-88.18930]];
function signedOld(la:number,lo:number){
 let best=Infinity,result=0;
 for(let i=1;i<legacy.length;i++){
  const a=legacy[i-1],b=legacy[i],ax=(a[1]-lo)*106180,ay=(a[0]-la)*110670;
  const dx=(b[1]-a[1])*106180,dy=(b[0]-a[0])*110670;
  const t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy)));
  const d=Math.hypot(ax+t*dx,ay+t*dy);
  if(d<best){best=d;result=Math.sign(dy*ax-dx*ay)*d;}
 }
 return result;
}
const vertices=hotel.footprint.slice(0,-1);
assert.equal(vertices.filter(([a,b])=>signedOld(a,b)<0).length,11);
const index=new NarcoHydrologyIndex();
function verify(label:string){
 const signed=vertices.map(([a,b])=>index.queryCoastline(a,b)?.signedLandDistM);
 assert.ok(signed.every(d=>typeof d==='number'&&d>0),label+' hotel coast '+JSON.stringify(signed));
 assert.ok((index.queryCoastline(17.5052,-88.1873)?.signedLandDistM??0)<0,label+' real seaward negative control');
 console.log('COAST_BUILDING',JSON.stringify({label,vertices:signed.length,minLandM:Math.min(...signed as number[])}));
}
verify('cold');
index.ingestOverview(overview);verify('overview');
index.ingestChunk(source);verify('detailed');
// Hydrate actual DEM and the real world singleton, not the historical flat fixture.
for(const id of ['belize','belize_city'] as const){
 const bytes=fs.readFileSync(base+'elevation_'+id+'.bin');
 const grid=parseNarcoElevationBinary(id,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
 assert.ok(grid);
 if(id==='belize')narcoElevationGrid.setNationalGrid(grid);else narcoElevationGrid.setCityInsetGrid(grid);
}
narcoHydrology.ingestOverview(overview);
for(const chunk of Object.values(pack).filter(c=>Math.abs(c.row-source.row)<=1&&Math.abs(c.col-source.col)<=1))
 narcoHydrology.ingestChunk(chunk);
const pipe=new GeospatialPipeline();
const terrain=vertices.map(([a,b])=>pipe.sampleElevation(a,b));
assert.ok(terrain.every(Number.isFinite));
const la=(source.bounds.minLat+source.bounds.maxLat)/2,lo=(source.bounds.minLon+source.bounds.maxLon)/2,my=111132,mx=111320*Math.cos(la*Math.PI/180);
const geometry=buildChunkBuildingsGeometry({...source,buildings:[hotel]},la,lo,my,mx,pipe);
const rec=geometry.inspectRecords.find(r=>r.id===hotel.id);assert.ok(rec);
assert.ok(geometry.interiorStrips.length>0,'existing hotel shell unexpectedly lost');
// Actual emitted support triangles: quantify remaining terrain penetration using
// the same bounded interior barycentric probes, without claiming visual closure.
let maxPenetration=0,wet=0,probes=0;
for(const strip of geometry.interiorStrips)for(const tri of strip.triangles??[]){
 for(let i=0;i<=8;i++)for(let j=0;j<=8-i;j++){
  const u=i/8,v=j/8,w=1-u-v;
  const lat=tri[0][0]*w+tri[1][0]*u+tri[2][0]*v,lon=tri[0][1]*w+tri[1][1]*u+tri[2][1]*v;
  const alt=tri[0][2]*w+tri[1][2]*u+tri[2][2]*v;
  const ground=pipe.sampleElevation(lat,lon);
  assert.ok(Number.isFinite(ground));if(ground<0)wet++;
  maxPenetration=Math.max(maxPenetration,ground-alt);probes++;
 }
}
assert.ok(probes>0);
const overlapping=source.buildings.filter(b=>['b_553113444','b_553113445'].includes(b.id)).map(b=>({id:b.id,heightM:b.height,kind:b.kind}));
assert.equal(overlapping.length,2);
console.log('COAST_BUILDING_DEM',JSON.stringify({vertexMinM:Math.min(...terrain),vertexMaxM:Math.max(...terrain),wetVertexCount:terrain.filter(x=>x<0).length,probes,wetFloorProbes:wet,maxTerrainAboveFloorM:maxPenetration,provenance:rec.provenance,overlappingSourceRecords:overlapping,remainingAcceptance:'OPEN'}));
for(const g of Object.values(geometry))if(g instanceof T.BufferGeometry)g.dispose();

// Confirm the entire cold-start chain against both original immutable packs.
// The older rounded fallback previously won even after detailed ingestion.
const south=JSON.parse(fs.readFileSync(base+'chunk_packs/pack_r8_c5.json','utf8')) as Record<string,NarcoChunkData>;
const records=[...Object.values(pack),...Object.values(south)].flatMap(c=>c.waterways);
for(const snapshot of COLD_DETAIL_COASTS){
 const original=records.find(w=>w.id===snapshot.sourceId);
 assert.ok(original);assert.deepEqual(snapshot.coords,original.coords);
}
const city=new NarcoHydrologyIndex();
const checkpoints=[[17.496,-88.181340,13.564],[17.496,-88.181305,9.853],[17.496035,-88.181375,17.055]];
// All three source states must agree to millimetre rounding at these reference
// points. This tests repeatability against archived geometry, not survey error.
for(const state of ['cold','overview','detail']){
 if(state==='overview')city.ingestOverview(overview);
 if(state==='detail')city.ingestChunk({waterways:records});
 for(const [la,lo,expected] of checkpoints){
  const distance=city.queryCoastline(la,lo)?.signedLandDistM;
  assert.ok(distance!==undefined&&Math.abs(distance-expected)<.001,state+' '+distance);
 }
 assert.ok(city.queryCoastline(17.496,-88.1805)!.signedLandDistM<0);
}

// A synthetic coast away from all startup references. Simplification must
// yield in both arrival orders. An independent branch remains discoverable.
const way=(id:string,coords:[number,number][])=>({id,name:'',coords,width:0,kind:'coastline'});
for(const reversed of [false,true]){
 const custom=new NarcoHydrologyIndex();
 const line=way('detail',[[0,0],[.001,.001],[.002,0]]);
 const loadOverview=()=>custom.ingestOverview({coastlines:[[[0,0],[.002,0]]],waterways:[]});
 if(!reversed)loadOverview();
 custom.ingestChunk({waterways:[line]});
 if(reversed)loadOverview();
 assert.ok(custom.queryCoastline(.001,.0001)!.signedLandDistM>65);
 // An acute left turn has sea outside the apex even where the extensions
 // disagree on side. Reversing the entire polyline reverses the classification.
 const bent=way('bend',[[1,.999],[1,1],[1.0001,.999]]);
 if(reversed)bent.coords.reverse();
 custom.ingestChunk({waterways:[bent]});
 assert.equal(Math.sign(custom.queryCoastline(1.00005,1.0002)!.signedLandDistM),reversed?1:-1);
}
console.log('R222 COAST PASS',COLD_DETAIL_COASTS.length,'snapshots, cold/overview/detail, both arrival orders and turns');

// Compare actual zero-height mesh crossings with the current mapped coast.
// Sample only unambiguous land/sea transects and count every excluded line.
// An independently surveyed wall and a GPU view remain separate acceptance.
for(const chunk of Object.values(south))narcoHydrology.ingestChunk(chunk);
for(const [lat,lon] of [[17.502,-88.1865],[17.496,-88.18125]])for(const software of [true,false]){
 const chart=new LocalTerrainFrame(lat,lon),grid=createMicroTerrainGrid(software);
 const labels=new Uint8Array(grid.getAttribute('position').count);
 const sample=(y:number,x:number)=>pipe.sampleTerrain(y,x,true);
 const dry=rebuildMicroTerrainGeometry(grid,chart,sample,undefined,labels);
 const start=performance.now();let supplemental=0;
 const next=refineTerrainBoundaries(grid,chart,labels,dry,(x,z)=>{supplemental++;return terrainVertex(chart,x,z,sample);});
 console.log('R222 CPU',JSON.stringify({lat,software,supplemental,ms:performance.now()-start}));
 // Intersect the visible triangles with the local tangent plane at zero.
 // The patch curvature term is under 7 mm over this test region.
 function contour(g:T.BufferGeometry){
  const p=g.getAttribute('position'),ix=g.index!.array,lines:number[][]=[];
  for(let k=0;k<ix.length;k+=3){
   const line:number[]=[];
   for(let n=0;n<3;n++){
    const i=ix[k+n],j=ix[k+(n+1)%3],a=p.getY(i),b=p.getY(j);
    if((a<0)===(b<0))continue;
    const t=a/(a-b);
    line.push(p.getX(i)+(p.getX(j)-p.getX(i))*t,p.getZ(i)+(p.getZ(j)-p.getZ(i))*t);
   }
   if(line.length===4)lines.push(line);
  }
  return (z:number)=>lines.filter(([,a,,b])=>(a<z)!==(b<z)).map(([x,a,u,b])=>x+(z-a)*(u-x)/(b-a));
 }
 const old=contour(grid),current=contour(next.geometry);
 const raw:number[]=[],after:number[]=[];
 let skipped=0,missing=0;
 for(let i=-100;i<=100;i++){
  const z=i*2+.137;
  const shore=(x:number)=>{
   const q=chart.coordinate(x,z);
   return narcoHydrology.queryCoastline(q.latDeg,q.lonDeg)?.signedLandDistM;
  };
  // Multiple bays or a line entirely on one side are outside this comparison.
  let changes=0,lo=-180,hi=180;
  for(let x=-180;x<180;x+=3){
   if((shore(x)!<0)!==(shore(x+3)!<0)){lo=x;hi=x+3;changes++;}
  }
  if(changes!==1||shore(lo)!<0){skipped++;continue;}
  for(let step=0;step<15;step++){
   const mid=(lo+hi)/2;
   if(shore(mid)!<0)hi=mid;else lo=mid;
  }
  const q=chart.coordinate(lo-.1,z),s=chart.coordinate(hi+.1,z);
  if(!sample(q.latDeg,q.lonDeg).isLand||sample(s.latDeg,s.lonDeg).isLand){skipped++;continue;}
  const distance=(xs:number[])=>Math.min(...xs.map(x=>Math.abs(x-lo)));
  const a=distance(old(z)),b=distance(current(z));
  if(!Number.isFinite(b)){missing++;continue;}
  raw.push(a);after.push(b);
 }
 const stats=(xs:number[])=>{xs.sort((a,b)=>a-b);return [xs[Math.floor(xs.length*.5)],xs[Math.floor(xs.length*.95)],xs.at(-1)];};
 console.log('R222 TRANSECTS',JSON.stringify({lat,software,count:after.length,skipped,missing,base:stats(raw),candidate:stats(after)}));
 // Keep coverage fixed so a change cannot improve statistics by dropping
 // difficult lines. These are CPU regression limits, not survey tolerances.
 assert.equal(after.length,lat===17.502?139:201);
 assert.equal(missing,0);
 assert.ok(stats(after)[1]!<.30&&stats(after)[2]!<1.2);
 assert.ok(stats(after)[1]!<stats(raw)[1]!);
 next.geometry.dispose();grid.dispose();
}

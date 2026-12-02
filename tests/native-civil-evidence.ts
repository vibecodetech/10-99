/**
 * File: tests/native-civil-evidence.ts — native-source migration and core geometry regression.
 * Engineering fixture; actual 12 ordered source ways from verified Belize PBF
 * and archived pack, controlled elevation/limited neighborhood. Uses production
 * corridor resolver, roundaboutSurface, measured pavement plan, divider grouping,
 * exact source identity and collision support query. No THREE/GPU or survey claim.
 * WGS84 degrees/local metres; deterministic, no writes. Consumer validateGeometry.mjs.
 * Knowledge consolidated-repair-working.md. Status uncommitted candidate.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {matchesReconciledCivilWay,reconciledCivilStation} from '../src/world/reconciledCivilWayEvidence.ts';
import {archivedBelcanCarriageway,archivedBelcanOpposingPair} from '../src/world/belcanCarriagewayEvidence.ts';
import {princessMargaretDividedCarriageway} from '../src/world/princessMargaretCorridorEvidence.ts';
import {measuredRoundabout} from '../src/world/roundaboutMeasuredEvidence.ts';
import {resolveRoadDimensions} from '../src/planet/roadDimensionPolicy.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {emitCircularCarriageway} from '../src/planet/roundaboutSurface.ts';
import {roadTopFootprints} from '../src/planet/medianRoadFootprint.ts';
import {dividerRoadGroups} from '../src/planet/dividerRoadEdges.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import {civilArea,triangulateCivilRing} from '../src/planet/civilFootprintGeometry.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
const native=JSON.parse(readFileSync(new URL('./data/native-civil-evidence.json',import.meta.url),'utf8')) as {sourceSha256:string;roads:NarcoRoad[]};
assert.equal(native.sourceSha256,'5e6c50552ec723d74ab07d9690f0a4132a2429845b43460315a617011d5ae839');
const archived=(JSON.parse(readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>).bz_r90_c57;
const get=(id:string)=>native.roads.find(r=>r.id===id)!;
// Every complete admitted identity must also match the immutable archived geometry.
for(const r of native.roads){
 const old=archived.roads.find(x=>x.id===r.id)!;
 assert.ok(old&&matchesReconciledCivilWay(old)&&matchesReconciledCivilWay(r),r.id);
 assert.ok(r.coords.every((p,i)=>p.every((v,j)=>Math.abs(v-old.coords[i][j])<=.00000050002)));
 // An edited interior point must never inherit a location-specific observation.
 const changed={...r,coords:r.coords.map(([a,b],i):[number,number]=>i===1?[a+1e-7,b]:[a,b])};
 assert.equal(matchesReconciledCivilWay(changed),false);
 assert.equal(matchesReconciledCivilWay({...r,sourceGeometryComplete:false}),false);
 assert.equal(matchesReconciledCivilWay({...r,sourceNodeIds:r.sourceNodeIds!.map((n,i)=>i===1?'changed':n)}),false);
 assert.equal(matchesReconciledCivilWay({...r,sourceTags:{...r.sourceTags,tunnel:'yes'}}),false);
}
const saint=get('w_1157344984');
assert.equal(saint.width,6.096);assert.equal(resolveRoadDimensions(saint).widthM,9.08);
assert.equal(resolveRoadDimensions({...saint,width:8.2,widthEvidence:{source:'osm_width',value:'8.2'}}).widthM,8.2);
assert.equal(resolveRoadDimensions({...saint,lanes:1}).widthM,6.096);
assert.ok(archivedBelcanOpposingPair(get('w_25976988'),get('w_375964432')));
assert.equal(archivedBelcanCarriageway({...get('w_25976981'),oneway:'no'}),false);
assert.ok(princessMargaretDividedCarriageway(get('w_25977641'))&&princessMargaretDividedCarriageway(get('w_376125506')));
assert.ok(reconciledCivilStation(get('w_113653030'),[17.505975,-88.196173]));
assert.ok(reconciledCivilStation(get('w_295699817'),[17.506246,-88.196211]));
const lat=17.506,lon=-88.1963,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const chunk={...archived,roads:native.roads,buildings:[],waterways:[],naturalAreas:[],pois:[]};
const top=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,{sampleElevation:()=>2});
assert.equal(top.roundabouts.length,2);
let probes=0;
for(const [id,diameter,band] of [['w_25976873',50.19,9.74],['w_376125508',16.72,6.23]] as const){
 const r=get(id),rb=top.roundabouts.find(v=>v.roadId===id)!;
 assert.ok(rb?.curve?.measured&&rb.curve.circular);
 assert.equal(rb.innerRadiusM*2,diameter);assert.ok(Math.abs(rb.outerRadiusM-rb.innerRadiusM-band)<1e-8);
 assert.equal(measuredRoundabout({...r,widthEvidence:{source:'osm_width',value:'7'}}),null);
 const buf={pos:[] as number[],norm:[] as number[],uv:[] as number[]},strips:SurfaceStripCollider[]=[];
 emitCircularCarriageway(buf,strips,rb,r.name,lat,lon,my,mx);
 const triangles=strips.flatMap(s=>s.triangles??[]);assert.equal(strips.length,rb.curve.segments);
 // Compare each actual upward numeric face centroid to the registered support.
 for(let i=0;i<buf.pos.length;i+=9){
  if(buf.norm[i+1]<.9)continue;
  const x=(buf.pos[i]+buf.pos[i+3]+buf.pos[i+6])/3,y=(buf.pos[i+1]+buf.pos[i+4]+buf.pos[i+7])/3,z=(buf.pos[i+2]+buf.pos[i+5]+buf.pos[i+8])/3;
  const h=deckTriangleElevation(triangles,lat-z/my,lon+x/mx);
  assert.ok(h!==null&&Math.abs(h-y-(x*x+z*z)/(2*WGS84_MEAN_RADIUS))<.001);probes++;
 }
 assert.equal(deckTriangleElevation(triangles,lat-rb.info.cz/my,lon+rb.info.cx/mx),null);
 assert.equal(deckTriangleElevation(triangles,lat-rb.info.cz/my,lon+(rb.info.cx+rb.outerRadiusM+.1)/mx),null);
 console.log(`${id}: prior ${diameter}m diameter and ${band}m band, ${strips.length} native core sectors`);
}
// Freetown alias must use the same finite divider group across source naming seam.
assert.ok(dividerRoadGroups(top.roads).get('name:freetown road')?.some(x=>x.r.road.id==='w_25976981'));
const patches=top.measuredPavements??[];
assert.ok(patches.some(p=>p.id==='ssb-apron')&&patches.some(p=>p.id==='st-joseph-approach-0')&&patches.some(p=>p.id.startsWith('pm-dry-')));
for(const p of patches){const a=Math.abs(civilArea(p.ring));assert.ok(a>1e-8,p.id);assert.ok(triangulateCivilRing(p.ring).length>0,p.id);}
const section=patches.filter(p=>p.id.startsWith('pm-dry-')).flatMap(p=>p.ring).filter(p=>Math.abs(p.z+(17.505991-lat)*my)<.0001);
assert.ok(section.length>=2);assert.ok(Math.abs(Math.max(...section.map(p=>p.x))-Math.min(...section.map(p=>p.x))-22.8)<1e-6);
assert.ok(top.roads.some(r=>r.road.id===saint.id&&r.width===9.08));
// An approach whose exact mapped endpoint lies inside a provisional core
// must keep its original coordinates. Only actual overlapping geometry is
// clipped; the old radial clamp moved the source endpoint onto the ring.
const flag=top.roundabouts.find(r=>r.roadId==='w_25976873')!;
const inner: [number,number]=[lat-flag.info.cz/my,lon+(flag.info.cx+2)/mx];
const outer: [number,number]=[inner[0],lon+(flag.info.cx+flag.outerRadiusM+12)/mx];
const approach:NarcoRoad={id:'approach-control',name:'Approach control',ref:'',highway:'service',width:3.2,bridge:false,surface:'concrete',coords:[inner,outer]};
const control=resolveChunkCorridorTopology({...chunk,roads:[get('w_25976873'),approach]},lat,lon,my,mx,{sampleElevation:()=>2});
const resolved=control.roads.find(r=>r.road.id===approach.id)!;
assert.deepEqual([resolved.pts[0].lat,resolved.pts[0].lon],inner);
assert.deepEqual([resolved.pts.at(-1)!.lat,resolved.pts.at(-1)!.lon],outer);
assert.ok(Math.abs(resolved.pts[0].e-(inner[1]-lon)*mx)<1e-6);
const footprints=roadTopFootprints(resolved,{junctions:control.junctions,landings:new Map(),roundabouts:control.roundabouts,metric:{metersPerLat:my,metersPerLon:mx}});
assert.ok(footprints.length>0,'actual finite approach must retain outside pavement');
// A genuinely irregular tagged closed source loop must not manufacture a
// circular island envelope, flatten neighboring road grade or claim disk support.
const centerLat=17.505,centerLon=-88.194;
const coords=Array.from({length:17},(_,i):[number,number]=>[centerLat-Math.sin(i*Math.PI/8)*9/my,centerLon+Math.cos(i*Math.PI/8)*22/mx]);coords[16]=coords[0];
const irregular:NarcoRoad={id:'irregular-fixture',name:'Irregular Roundabout',ref:'',highway:'secondary',width:4,bridge:false,surface:'concrete',junction:'roundabout',coords};
const rejected=resolveChunkCorridorTopology({...chunk,roads:[irregular]},lat,lon,my,mx,{sampleElevation:()=>2});
assert.equal(rejected.roundabouts.length,0);assert.equal(rejected.roads[0].roundabout,null);
console.log(`Native civil source migration PASS: 12 exact ways; ${probes} mesh/support probes; ${patches.length} measured patches; irregular island rejected`);

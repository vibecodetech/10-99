/**
 * File: tests/finite-sidewalk-vehicle-cuts.ts — native sidewalk ownership regression.
 * Engineering validation only; owns temporary numeric meshes and source fixture
 * reads, no GPU, IO writes, survey or release acceptance. Depends on production
 * corridor resolver, roadBoundaryPlan.ts, roadSidewalkBoundary.ts,
 * finiteSidewalkVehicleCut.ts, roadSidewalkSpans.ts, throughSidewalkContinuity.ts,
 * sidewalkCornerPlan.ts, geographic support and archived terrain query modules.
 * Consumer scripts/validateGeometry.mjs. Metres/WGS84, deterministic.
 * Complete bz_r90_c57 native chunk context (site-only data omitted), original
 * PBF/catalogue hashes in tests/data/native-sidewalk-context.json; source
 * coordinates not rounded. Controlled grade and actual archived terrain
 * tested independently. Continuation 15 compares complete station-only and
 * finite polygon meshes with a sampled witness grid and checks every
 * candidate span with archived grade. No whole rendered acceptance.
 * Knowledge consolidated-repair-working.md. Status uncommitted candidate.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {createFiniteSidewalkCharts,finiteSidewalkCut} from '../src/planet/finiteSidewalkVehicleCut.ts';
import {createRoadBoundaryPlan} from '../src/planet/roadBoundaryPlan.ts';
import {createRoadSidewalkBoundary} from '../src/planet/roadSidewalkBoundary.ts';
import {roadSidewalkTrims} from '../src/planet/throughSidewalkContinuity.ts';
import {planSidewalkCorners} from '../src/planet/sidewalkCornerPlan.ts';
import {emitRoadSidewalkSpans} from '../src/planet/roadSidewalkSpans.ts';
import {sidewalkVehicleCut,pedestrianOpenSpans} from '../src/planet/roadCrossingIntervals.ts';
import {northFrontLandingSections} from '../src/planet/northFrontLanding.ts';
import {createRoadSurfaceProjector,createRoadSurfaceVertexProjector,type RoadSurfacePoint as P} from '../src/planet/roadSurfaceTriangles.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import {civilArea,intersectCivilConvex} from '../src/planet/civilFootprintGeometry.ts';
import type {ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
import type {PosNormUvBuf} from '../src/planet/meshQuadBuffer.ts';
const fixture=JSON.parse(readFileSync(new URL('./data/native-sidewalk-context.json',import.meta.url),'utf8')) as {sourceSha256:string;catalogueManifestSha256:string;chunk:NarcoChunkData};
assert.equal(fixture.sourceSha256,'5e6c50552ec723d74ab07d9690f0a4132a2429845b43460315a617011d5ae839');
assert.equal(fixture.catalogueManifestSha256,'43fe2de950cf52bfdc24fc4435d0442037ef2a0da8507b2b9e59d130cad254ce');
const chunk=fixture.chunk;
assert.equal(chunk.roads.length,634);assert.equal(chunk.buildings.length,4129);assert.equal(chunk.waterways.length,54);
const lat=17.506,lon=-88.1963,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const support=createRoadSurfaceProjector(lat,lon,my,mx),project=createRoadSurfaceVertexProjector(lat,lon,my,mx);
const landings=northFrontLandingSections(chunk.roads,my,mx);
const mix=(a:P,b:P,t:number):P=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
const seg=(r:ResolvedRoadCorridor,i:number)=>{const a=r.pts[i],b=r.pts[i+1];return {ax:a.e,az:a.s,bx:b.e,bz:b.s,len:Math.hypot(b.e-a.e,b.s-a.s),halfW:r.halfW};};
const elevation=(strips:readonly SurfaceStripCollider[],p:P)=>{const [la,lo]=project(p);return deckTriangleElevation(strips.flatMap(s=>s.triangles??[]),la,lo);};
const buf=():PosNormUvBuf=>({pos:[],norm:[],uv:[]});
/** Independent vertical mesh ray in local metres; never assume a skewed
 * nonplanar quad has the bilinear height of its unsliced cross-section. */
function meshHeight(b:PosNormUvBuf,p:P):number|null{
 let best:number|null=null;
 for(let i=0;i<b.pos.length;i+=9){
  if(b.norm[i+1]<.5)continue;
  const [ax,ay,az,bx,by,bz,cx,cy,cz]=b.pos.slice(i,i+9);
  const dx=bx-ax,dz=bz-az,ex=cx-ax,ez=cz-az,det=dx*ez-dz*ex;
  if(Math.abs(det)<1e-9)continue;
  const u=((p.x-ax)*ez-(p.z-az)*ex)/det,v=(dx*(p.z-az)-dz*(p.x-ax))/det;
  if(u< -1e-8||v< -1e-8||u+v>1+1e-8)continue;
  const y=ay+u*(by-ay)+v*(cy-ay),asl=project({...p,y})[2];best=best===null?asl:Math.max(best,asl);
 }
 return best;
}
/** Use the builder's own finite boundary, side-specific trim, numeric mesh
 * emitter and triangle support. The old chord cut is the regression oracle. */
function nativeCase(pipe:{sampleElevation:(la:number,lo:number)=>number},label:string){
 const top=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe),byId=new Map(top.roads.map(r=>[r.road.id,r]));
 const a=byId.get('w_25977565')!,b=byId.get('w_25976988')!,i=55,j=5;
 assert.equal(a.road.name,'Cleghorn Street');assert.equal(b.road.name,'Freetown Road');
 assert.deepEqual([a.pts[i].lat,a.pts[i].lon],[17.504185500000002,-88.1956684]);
 const charts=createFiniteSidewalkCharts(top.roads,top.junctions,landings),ca=charts.get(a.road.id)!.get(i)!,cb=charts.get(b.road.id)!.get(j)!;
 const s=seg(a,i),v=seg(b,j),width=a.isMajor?1.55:1.15;
 const old=sidewalkVehicleCut(s,v,1,width);assert.ok(old);
 const revised=finiteSidewalkCut(ca,cb,false),cut=Math.min(...revised.map(q=>q[0]));
 const gained=(cut-old[0])*s.len;assert.ok(gained>.60&&gained<.70,`${label} gained ${gained}`);
 const boundary=createRoadBoundaryPlan(a,top.junctions,landings),sw=createRoadSidewalkBoundary(a,boundary,lat,lon,my,mx);
 const {left:lA,right:rA}=boundary.sections[i],{left:lB,right:rB}=boundary.sections[i+1];
 const corners=planSidewalkCorners(top,chunk,lat,lon,my,mx,()=>true,()=>true);
 const trim=(idx:number)=>{const node=top.junctions.get(a.pts[idx].key);return (node?.count??1)>=2?Math.min(s.len*.42,(node?.maxHalfW??a.halfW)*.95):0;};
 const trimStart=trim(i),trimEnd=trim(i+1),trims=roadSidewalkTrims(a,i,trimStart,trimEnd,top,byId,corners,false);
 const run=(rc:ResolvedRoadCorridor)=>{const curb=buf(),strips:SurfaceStripCollider[]=[];emitRoadSidewalkSpans({rc,i,segLen:s.len,trimStart,trimEnd,...trims,step:sw.step,width:sw.width,v0:0,v1:s.len/8,left:[lA,lB,sw.left[i],sw.left[i+1]],right:[rA,rB,sw.right[i],sw.right[i+1]],landing:false,curb,strips,supportTriangles:support});return {curb,strips};};
 const previous={...a,rightSidewalkBreaks:a.rightSidewalkBreaks.map((q,k)=>k===i?[...q,old]:q)};
 const before=run(previous),after=run(a);
 const stationOnly=run({...a,leftSidewalkPolygons:undefined,rightSidewalkPolygons:undefined});
 const meshArea=(buf:PosNormUvBuf)=>{let n=0;for(let k=0;k<buf.pos.length;k+=9){
  if(buf.norm[k+1]<.5)continue;
  n+=Math.abs(civilArea([0,3,6].map(i=>({x:buf.pos[k+i],z:buf.pos[k+i+2]}))));
 }return n;};
 const restoredArea=meshArea(after.curb)-meshArea(stationOnly.curb);
 assert.ok(restoredArea>.01,`${label} polygon area restored ${restoredArea}`);
 const point=(t:number,w:number)=>mix({...mix(rA,rB,t),y:mix(rA,rB,t).y+sw.step},mix(sw.right[i],sw.right[i+1],t),w);
 // Independently sample the restored wedge across the exact cross-section.
 // Every newly supported point must also have visible mesh and no support
 // from the particular source vehicle whose finite cut was applied.
 let polygonWitnesses=0;
 const vehicleTriangles=cb.vehicle.map(t=>t.map(project) as unknown as ReturnType<typeof support>[number]);
 for(let k=1;k<100;k++)for(let l=1;l<20;l++){
  const p=point(k/100,l/20),h=elevation(after.strips,p),old=elevation(stationOnly.strips,p);
  if(h===null||old!==null)continue;
  const mesh=meshHeight(after.curb,p);assert.ok(mesh!==null&&Math.abs(mesh-h)<.001);
  const [la,lo]=project(p);assert.equal(deckTriangleElevation(vehicleTriangles,la,lo),null);
  polygonWitnesses++;
 }
 assert.ok(polygonWitnesses>0,`${label} no polygon-only witness`);
 console.log(`${label}: polygon-only ${restoredArea.toFixed(4)}m² restored, ${polygonWitnesses} independent supported witnesses`);
 let recovered=0,negative=0;
 for(const t of [.46,.48,.50,.52,.54])for(const w of [.2,.5,.8]){
  const p=point(t,w),h=elevation(after.strips,p);
  assert.equal(elevation(before.strips,p),null,`${label} old false cut`);
  assert.ok(h!==null,`${label} retained sidewalk ${t},${w}; trims ${JSON.stringify(trims)}`);
  const mesh=meshHeight(after.curb,p);assert.ok(mesh!==null&&Math.abs(h-mesh)<.001,`${label} physical ray/support parity ${h} vs ${mesh}`);assert.equal(meshHeight(before.curb,p),null);recovered++;
  // The restored physical region must not overlap the same-grade vehicle.
  const [la,lo]=project(p);assert.equal(deckTriangleElevation(cb.vehicle.map(t=>t.map(project) as unknown as ReturnType<typeof support>[number]),la,lo),null);
 }
 for(const t of [.65,.75,.85,.95])for(const w of [.2,.5,.8]){assert.equal(elevation(after.strips,point(t,w)),null,`${label} true crossing opening`);assert.equal(meshHeight(after.curb,point(t,w)),null);negative++;}
 let parity=0;
 for(let k=0;k<after.curb.pos.length;k+=9){
  if(after.curb.norm[k+1]<.5)continue;
  const p={x:(after.curb.pos[k]+after.curb.pos[k+3]+after.curb.pos[k+6])/3,y:(after.curb.pos[k+1]+after.curb.pos[k+4]+after.curb.pos[k+7])/3,z:(after.curb.pos[k+2]+after.curb.pos[k+5]+after.curb.pos[k+8])/3};
  const h=elevation(after.strips,p);assert.ok(h!==null&&Math.abs(h-project(p)[2])<.001);parity++;
 }
 assert.ok(parity>=2);
 // Exercise the actual shared numeric emitter across all polygon-candidate
 // road spans in this native chunk, not only the selected junction. This
 // does not construct corner/bridge/water meshes or a GPU world.
 if(label.includes('archived')){
  let candidateSpans=0,topTriangles=0,wallTriangles=0;
  for(const rc of top.roads){
   if(!rc.leftSidewalkPolygons&&!rc.rightSidewalkPolygons)continue;
   const bd=createRoadBoundaryPlan(rc,top.junctions,landings),sides=createRoadSidewalkBoundary(rc,bd,lat,lon,my,mx);
   for(let j=0;j+1<rc.pts.length;j++){
    if(!(rc.leftSidewalkPolygons?.[j]?.length||rc.rightSidewalkPolygons?.[j]?.length))continue;
    const len=seg(rc,j).len;if(len<.05)continue;
    const tr=(k:number)=>{const node=top.junctions.get(rc.pts[k].key);return (node?.count??1)>=2?Math.min(len*.42,(node?.maxHalfW??rc.halfW)*.95):0;};
    const trimStart=tr(j),trimEnd=tr(j+1),sidesTrim=roadSidewalkTrims(rc,j,trimStart,trimEnd,top,byId,corners,false);
    const p=bd.sections[j],q=bd.sections[j+1],curb=buf(),paint=buf(),strips:SurfaceStripCollider[]=[];
    emitRoadSidewalkSpans({rc,i:j,segLen:len,trimStart,trimEnd,...sidesTrim,step:sides.step,width:sides.width,v0:0,v1:len/8,
     left:[p.left,q.left,sides.left[j],sides.left[j+1]],right:[p.right,q.right,sides.right[j],sides.right[j+1]],landing:false,curb,edgePaint:paint,strips,supportTriangles:support});
    candidateSpans++;
    assert.equal(curb.norm.length,curb.pos.length);assert.equal(curb.uv.length,curb.pos.length/3*2);
    assert.ok(curb.pos.every(Number.isFinite)&&curb.norm.every(Number.isFinite)&&paint.pos.every(Number.isFinite));
    for(let k=0;k<curb.pos.length;k+=9){
     if(curb.norm[k+1]<.5){wallTriangles++;continue;}
     topTriangles++;
     const v={x:(curb.pos[k]+curb.pos[k+3]+curb.pos[k+6])/3,y:(curb.pos[k+1]+curb.pos[k+4]+curb.pos[k+7])/3,z:(curb.pos[k+2]+curb.pos[k+5]+curb.pos[k+8])/3};
     const [la,lo,h]=project(v);const supportHeight=deckTriangleElevation(strips.flatMap(s=>s.triangles??[]),la,lo);
     assert.ok(supportHeight!==null&&supportHeight>=h-.001,`missing numeric sidewalk support ${rc.road.id}:${j}`);
    }
   }
  }
  assert.ok(candidateSpans>100&&topTriangles>100);
  console.log(`Native full-chunk numeric polygon audit: ${candidateSpans} candidate spans, ${topTriangles} upward triangle support probes, ${wallTriangles} non-top triangles; all finite`);
 }
 // Source-proven buried drain must no longer impose the old 2.137 m climb.
 if(label.includes('archived'))assert.ok(Math.abs(rB.y-rA.y)<.10);
 console.log(`${label}: ${gained.toFixed(3)}m recovered Cleghorn sidewalk; sampled road rise ${(rB.y-rA.y).toFixed(3)}m over ${s.len.toFixed(3)}m; ${recovered} positive, ${negative} negative, ${parity} numeric mesh/support probes; ${charts.size} eligible source roads`);
}
nativeCase({sampleElevation:()=>2},'Native full-chunk controlled grade');
// Load actual archived DEM and hydrology, not a fabricated surveyed elevation.
const root='public/narco-world/regions/belize/',pipe=new GeospatialPipeline();
for(const id of ['belize','belize_city'] as const){const b=readFileSync(root+'elevation_'+id+'.bin'),g=parseNarcoElevationBinary(id,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));assert.ok(g);if(id==='belize')narcoElevationGrid.setNationalGrid(g);else narcoElevationGrid.setCityInsetGrid(g);}
narcoHydrology.ingestOverview(JSON.parse(readFileSync(root+'overview_vectors.json','utf8')));
for(const name of ['pack_r8_c5.json','pack_r9_c5.json'])for(const c of Object.values(JSON.parse(readFileSync(root+'chunk_packs/'+name,'utf8')) as Record<string,NarcoChunkData>))narcoHydrology.ingestChunk(c);
nativeCase(pipe,'Native full-chunk archived grade');
// A separate controlled oblique/grade fixture checks actual finite triangle
// clipping without assuming a street name or mapped crossing is evidence.
const coord=(x:number,z:number):[number,number]=>[lat-z/my,lon+x/mx];
const road=(id:string,coords:[number,number][]):NarcoRoad=>({id,name:id,highway:'residential',ref:'',width:6,widthEvidence:{source:'osm_width',value:'6'},bridge:false,surface:'concrete',sidewalk:'both',coords});
const aa=road('side',[coord(-20,0),coord(0,0),coord(20,3)]),bb=road('branch',[coord(-2,8),coord(10,-9)]);
const synthetic=resolveChunkCorridorTopology({...chunk,roads:[aa,bb],buildings:[],waterways:[],pois:[],naturalAreas:[]},lat,lon,my,mx,{sampleElevation:()=>2});
const ss=synthetic.roads.find(r=>r.road.id==='side')!,vv=synthetic.roads.find(r=>r.road.id==='branch')!;
const c=createFiniteSidewalkCharts(synthetic.roads,synthetic.junctions,new Map());
let cuts=0;
for(const sa of c.get(ss.road.id)!.values())for(const va of c.get(vv.road.id)!.values())for(const left of [true,false]){
 const intervals=finiteSidewalkCut(sa,va,left);if(!intervals.length)continue;cuts++;
 // Every surviving station quad has no positive vehicle overlap, including
 // changing miter direction. Independent emitted subquad geometry verifies
 // that a diagonal's affine station cannot leak pavement into a cut.
 const q=(left?sa.left:sa.right).quad;
 for(const [u,v] of pedestrianOpenSpans(intervals)){
  const p=[mix(q[0],q[3],u),mix(q[1],q[2],u),mix(q[1],q[2],v),mix(q[0],q[3],v)];
  for(const t of [[p[0],p[1],p[2]],[p[0],p[2],p[3]]])for(const b of va.vehicle)assert.ok(Math.abs(civilArea(intersectCivilConvex(t,b)))<1e-7);
 }
 const elevated={...va,vehicle:va.vehicle.map(t=>t.map(p=>({...p,y:p.y+10})) as unknown as typeof t)};
 assert.deepEqual(finiteSidewalkCut(sa,elevated,left),[]);
}
assert.ok(cuts>0);
// Structure tags must not enter the ordinary ground policy.
const protectedRoad={...vv,road:{...vv.road,sourceTags:{layer:'1'}}};
assert.equal(createFiniteSidewalkCharts([protectedRoad],synthetic.junctions,new Map()).size,0);
console.log(`Oblique miter residual/grade/structure controls PASS (${cuts} positive finite cut pairs)`);

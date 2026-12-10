/**
 * File: tests/broad-width-continuation.ts — preserve physical through seams.
 * Engineering regression, actual continuation classifier and road/sidewalk
 * boundary chart; flat local metric fixtures and archived Freetown source subset.
 * No source mutation, terrain or GPU acceptance claim. Registered by
 * curved-road-continuation.ts; native emitted rays remain in divider-road-edge-reconstruction.ts.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {normalizeVehicleJunctions} from '../src/planet/roadContinuationNodes.ts';
import {createRoadBoundaryPlan} from '../src/planet/roadBoundaryPlan.ts';
import {sidewalkOuterPoint} from '../src/planet/roadSidewalkBoundary.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {roadGradeSubdivisionCount} from '../src/planet/roadGradeSubdivision.ts';
import {inferCarriagewayDimensionContext} from '../src/planet/pairedCarriagewayDimensions.ts';
import {resolveRoadDimensions} from '../src/planet/roadDimensionPolicy.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {CorridorVertex,JunctionNodeInfo,ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
import type {NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const lat=17.5043,lon=-88.1964,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const coord=(x:number,z:number):[number,number]=>[lat-z/my,lon+x/mx];
const fixture=(id:string,points:number[][],over:Partial<NarcoRoad>={}):NarcoRoad=>({id,name:'Shared through route',ref:'',highway:'primary',width:7,bridge:false,surface:'concrete',coords:points.map(([x,z])=>coord(x,z)),...over});
const vertex=([a,b]:[number,number],key=a+','+b):CorridorVertex=>({lat:a,lon:b,e:(b-lon)*mx,s:(lat-a)*my,y:2,rawElev:2,curveDrop:0,key,overCanal:false});
const resolved=(road:NarcoRoad,width:number,legacyPairedWidth=false)=>{
 const source=road.coords.map(p=>vertex(p)),pts=[source[0]];
 for(let i=1;i<source.length;i++){
  const a=source[i-1],b=source[i],count=roadGradeSubdivisionCount(Math.hypot(b.e-a.e,b.s-a.s)).count;
  for(let k=1;k<count;k++)pts.push(vertex([a.lat+(b.lat-a.lat)*k/count,a.lon+(b.lon-a.lon)*k/count],`__sub_${road.id}_${i}_${k}`));
  pts.push(b);
 }
 return {road,pts,width,halfW:width/2,layerY:0,legacyPairedWidth};
};
type R=ReturnType<typeof resolved>;
function classify(roads:R[],key:string,bridge=false){
 const p=roads.flatMap(r=>r.pts).find(p=>p.key===key)!;
 const node:JunctionNodeInfo={...p,count:0,maxHalfW:0,maxLayer:0,insideRoundabout:false};
 const nodes=new Map([[key,node]]);normalizeVehicleJunctions(nodes,roads,new Set(bridge?[key]:[]));
 return {node,nodes};
}
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const distance=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
function seam(roads:[R,R],nodes:Map<string,JunctionNodeInfo>,key:string){
 const parts=roads.map(r=>{const plan=createRoadBoundaryPlan(r as unknown as ResolvedRoadCorridor,nodes,new Map()),i=r.pts.findIndex(p=>p.key===key);assert.ok(i===0||i===r.pts.length-1);return {r,plan,i,s:plan.sections[i]};});
 const [a,b]=parts;const match=(p:{x:number;z:number},q:{x:number;z:number})=>distance(p,q)<1e-7;
 const same=match(a.s.left,b.s.left);
 assert.ok(same?match(a.s.right,b.s.right):match(a.s.left,b.s.right)&&match(a.s.right,b.s.left),'exact common pavement boundary');
 for(const left of [true,false])assert.ok(match(sidewalkOuterPoint(a.s,left,1.55),sidewalkOuterPoint(b.s,same?left:!left,1.55)),'exact common sidewalk boundary');
 for(const part of parts){
  const span=part.plan.span(part.i===0?0:part.i-1)!;
  assert.ok(span);
  const [a,b,c,d]=span.quad;
  const project=createRoadSurfaceProjector(lat,lon,my,mx);
  const tris=project(a,b,c,d);assert.equal(tris.length,2);
  // The support triangles use the identical endpoint vertices as the pavement.
  for(const p of [part.s.left,part.s.right])assert.ok(tris.flat().some(v=>distance(p,{x:(v[1]-lon)*mx,z:(lat-v[0])*my})<1e-7));
 }
 return parts;
}
const a=fixture('a',[[-8,0],[0,0]]),b=fixture('b',[[0,0],[8,0]]),third=fixture('third',[[0,0],[0,8]],{name:'Other',highway:'service',width:4});
const key=vertex(coord(0,0)).key;
for(const reverse of [false,true])for(const swap of [false,true])for(const junction of [false,true]){
 const ra=resolved(a,8.4),rb=resolved(reverse?{...b,coords:[...b.coords].reverse()}:b,7,true),rc=resolved(third,4);
 const roads=swap?[rb,ra]:[ra,rb],before=JSON.stringify(roads);
 const {node,nodes}=classify(junction?[...roads,rc]:roads,key);
 const shared=junction?node.throughSection:node.continuation;
 assert.ok(shared,'broad width override must retain the compatible shared seam');
 assert.equal(node.count,junction?3:1);assert.equal(shared.a.halfW,4.2);assert.equal(shared.b.halfW,4.2);
 const parts=seam([ra,rb],nodes,key);close(distance(parts[1].s.left,parts[1].s.right),8.4);
 const far=parts[1].plan.sections[parts[1].i===0?rb.pts.length-1:0];close(distance(far.left,far.right),7);
 assert.equal(JSON.stringify(roads),before,'nominal width and source geometry remain unchanged');
}
// All existing structural, identity and grade gates remain; uncorroborated
// or measured mismatches and a too-short taper may not create a shared seam.
const base=resolved(a,8.4),other=resolved(b,7,true);
for(const [name,roads,bridge] of [
 ['unwitnessed',[base,resolved(b,7)],false],
 ['measured',[base,resolved({...b,widthEvidence:{source:'osm_width',value:'7'}},7,true)],false],
 ['grade',[base,{...other,layerY:1}],false],
 ['tunnel',[base,resolved({...b,sourceTags:{tunnel:'yes'}},7,true)],false],
 ['raw roundabout',[base,resolved({...b,sourceTags:{junction:'roundabout'}},7,true)],false],
 ['short taper',[base,resolved(fixture('b',[[0,0],[1,0]]),7,true)],false],
 ['unrelated',[base,resolved({...b,name:'Other'},7,true)],false],
 ['bridge node',[base,other],true],
 ['sharp turn',[base,resolved(fixture('b',[[0,0],[0,8]]),7,true)],false],
 ['ambiguous',[base,other,resolved(fixture('c',[[0,0],[8,1]]),8.4)],false],
] as [string,R[],boolean][]){const {node}=classify(roads,key,bridge);assert.equal(node.continuation??node.throughSection,undefined,name);}
console.log('Broad width continuation: 8 orientation/order/junction arrangements, 10 negative controls, pavement/sidewalk/support seam parity PASS');
// Exact archived same-identity source pair and unrelated service leg. The
// original full native topology/ray assertion remains independently registered.
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,{roads:NarcoRoad[]}>;
const archive=pack.bz_r90_c57.roads,ids=['w_25976981','w_25976988','w_375964432','w_924538579'];
const source=ids.map(id=>{const r=archive.find(r=>r.id===id);assert.ok(r,id);return r;});
const ctx=inferCarriagewayDimensionContext(source,lat,lon,my,mx);
const native=source.slice(0,2).map(r=>resolved(r,resolveRoadDimensions(r,ctx.singlePassages.has(r.id),ctx.legacyPairedWidths.has(r.id)).widthM,ctx.legacyPairedWidths.has(r.id)));
assert.deepEqual(native.map(r=>r.width),[7.4,7]);
const nativeKey=vertex(source[0].coords.at(-1)!).key;
const {node,nodes}=classify([...native,resolved(source[3],4)],nativeKey);
assert.equal(node.count,3);assert.equal(node.continuation,undefined);assert.ok(node.throughSection);
assert.deepEqual([node.throughSection.aId,node.throughSection.bId].sort(),ids.slice(0,2));
const parts=seam(native as [R,R],nodes,nativeKey);
close(distance(parts[1].s.left,parts[1].s.right),distance(parts[0].s.left,parts[0].s.right));
console.log('Archived Freetown three-leg source seam: nominal 7.4 / 7.0m, common physical 7.4m before miter scale, support/sidewalk parity PASS');
const second={x:39.324367974799515,z:8.994720780534998};
const cross=(a:{x:number;z:number},b:{x:number;z:number},p:{x:number;z:number})=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
const contains=(q:readonly {x:number;z:number}[],p:{x:number;z:number})=>{const d=q.map((a,i)=>cross(a,q[(i+1)%q.length],p));return d.every(x=>x>=-1e-7)||d.every(x=>x<=1e-7);};
const supported=parts[1].r.pts.slice(0,-1).some((_,i)=>{const span=parts[1].plan.span(i);return !!span&&contains(span.quad,second);});
assert.ok(supported,'preserve prior Freetown second source-boundary pavement witness');
console.log('Exact prior Freetown second source-boundary witness retained (flat chart, not rendered ray)');

// An actual two-owner straight transition between distinct provisional widths
// must have one physical cross-section, not two independently extended caps.
// Both nominal widths already fit the two-lane minimum; no footprint growth.
import {signedPolygonArea,subtractConvexPolygon} from '../src/planet/finitePolygonDifference.ts';
const narrowT=fixture('transition-narrow',[[-24,0],[0,0]],{highway:'tertiary',width:6.4});
const wideT=fixture('transition-wide',[[0,0],[24,0]],{highway:'tertiary',width:8.4});
const intersectionArea=(a:readonly {x:number;z:number}[],b:readonly {x:number;z:number}[])=>Math.abs(signedPolygonArea(a))-subtractConvexPolygon(a,b).reduce((sum,p)=>sum+Math.abs(signedPolygonArea(p)),0);
for(const reverseA of [false,true])for(const reverseB of [false,true])for(const swap of [false,true]){
 const na=resolved(reverseA?{...narrowT,coords:[...narrowT.coords].reverse()}:narrowT,6.4),wi=resolved(reverseB?{...wideT,coords:[...wideT.coords].reverse()}:wideT,8.4);
 const rs:[R,R]=[na,wi],empty=new Map<string,JunctionNodeInfo>();
 const cap=(r:R,nodes:Map<string,JunctionNodeInfo>)=>{const i=r.pts[0].key===key?0:r.pts.length-2;return createRoadBoundaryPlan(r as unknown as ResolvedRoadCorridor,nodes,new Map()).span(i)!.quad;};
 const old=rs.map(r=>cap(r,empty));close(intersectionArea(old[0],old[1]),1.536);
 const {node,nodes}=classify(swap?[wi,na]:rs,key);
 assert.equal(node.count,1,'ordinary unequal-width source split must not be a junction');assert.ok(node.continuation);
 const parts=seam(rs,nodes,key);
 for(const part of parts)close(distance(part.s.left,part.s.right),6.4);
 const repaired=rs.map(r=>cap(r,nodes));close(intersectionArea(repaired[0],repaired[1]),0);
 for(const [i,q] of repaired.entries())close(Math.abs(signedPolygonArea(q))-intersectionArea(q,old[i]),0);
 close(distance(parts[1].plan.sections[parts[1].i===0?1:wi.pts.length-2].left,parts[1].plan.sections[parts[1].i===0?1:wi.pts.length-2].right),8.4);
 assert.equal(na.halfW,3.2);assert.equal(wi.halfW,4.2);
}
for(const [label,n,w,extra,bridge] of [
 ['measured',resolved({...narrowT,widthEvidence:{source:'osm_width',value:'6.4'}},6.4),resolved(wideT,8.4),[],false],
 ['raw-lanes',resolved({...narrowT,sourceTags:{lanes:'2'}},6.4),resolved(wideT,8.4),[],false],
 ['grade',resolved(narrowT,6.4),{...resolved(wideT,8.4),layerY:1},[],false],
 ['bridge-node',resolved(narrowT,6.4),resolved(wideT,8.4),[],true],
 ['tunnel',resolved(narrowT,6.4),resolved({...wideT,sourceTags:{tunnel:'yes'}},8.4),[],false],
 ['short-taper',resolved(narrowT,6.4),resolved(fixture('transition-wide',[[0,0],[2,0]],{highway:'tertiary',width:8.4}),8.4),[],false],
 ['bent',resolved(narrowT,6.4),resolved(fixture('transition-wide',[[0,0],[24,3]],{highway:'tertiary',width:8.4}),8.4),[],false],
 ['true-junction',resolved(narrowT,6.4),resolved(wideT,8.4),[resolved(third,4)],false],
 ['narrow-capacity',resolved({...narrowT,width:4},4),resolved(wideT,8.4),[],false],
 ['three-lane-capacity',resolved(narrowT,6.4),resolved({...wideT,width:9.6},9.6),[],false],
 ['water',resolved(narrowT,6.4),{...resolved(wideT,8.4),pts:resolved(wideT,8.4).pts.map(p=>({...p,overCanal:true}))},[],false],
 ['raw-roundabout',resolved(narrowT,6.4),resolved({...wideT,sourceTags:{junction:'roundabout'}},8.4),[],false],
] as [string,R,R,R[],boolean][]){const {node}=classify([n,w,...extra],key,bridge);assert.equal(node.continuation??node.throughSection,undefined,label);}
console.log('Unequal provisional straight seam: 8 orientation/order controls; 1.536m² -> 0m² overlap, no added pavement, exact sidewalk/support seam, 12 negative controls PASS');

/**
 * File: tests/integrated-carriageway-reconciliation.ts — cumulative narrow/broad fit regression.
 * Engineering layer; uses real width resolver, evidence and canonical boundary plan.
 * Local metres/WGS84 fixtures, no source mutation or survey. Consumer road-width-defaults.ts.
 * Covers grade/direction/raw dimension precedence, narrow physical fit, protected peers,
 * retained broad evidence and source subdivision invariance. No terrain or rendered mesh proof.
 * Status: uncommitted Milestone 1 integrated candidate; full workspace CI pending.
 */
import assert from 'node:assert/strict';
import {inferCarriagewayDimensionContext} from '../src/planet/pairedCarriagewayDimensions.ts';
import {createBuildingCorridorClearance} from '../src/planet/roadBuildingWidthFit.ts';
import {createRoadBoundaryPlan} from '../src/planet/roadBoundaryPlan.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
import type {ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
const lat=17.5,lon=-88.2,my=110700,mx=106100;
const p=(x:number,z:number):[number,number]=>[lat-z/my,lon+x/mx];
const a:NarcoRoad={id:'a',name:'Integrated fixture',ref:'',highway:'primary',width:4,bridge:false,surface:'asphalt',coords:[p(0,0),p(30,0)]};
const b:NarcoRoad={...a,id:'b',coords:[p(30,3.5),p(0,3.5)]};
function fit(roads:NarcoRoad[]){
 const original=JSON.stringify(roads);
 const c=inferCarriagewayDimensionContext(roads,lat,lon,my,mx);
 const f=createBuildingCorridorClearance({roads,buildings:[]} as unknown as NarcoChunkData,lat,lon,my,mx,c.singlePassages,c.legacyPairedWidths);
 const widths=Object.fromEntries(roads.map(r=>[r.id,f.roadWidth(r)]));
 assert.equal(JSON.stringify(roads),original);
 return {c,widths,decisions:f.decisions};
}
type P={x:number;z:number};
type Tri=readonly[P,P,P];
const cross=(a:P,b:P,p:P)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
const area=(p:readonly P[])=>Math.abs(p.reduce((s,a,i)=>s+a.x*p[(i+1)%p.length].z-p[(i+1)%p.length].x*a.z,0)/2);
function intersectionArea(a:Tri,b:Tri):number{
 let poly:P[]=[...a];const sign=Math.sign(cross(...b));
 if(sign===0)return 0;
 for(let i=0;i<3;i++){
  if(!poly.length)return 0;
  const u=b[i],v=b[(i+1)%3],out:P[]=[];
  let p=poly.at(-1)!,dp=sign*cross(u,v,p);
  for(const q of poly){const dq=sign*cross(u,v,q);
   if((dp>=0)!==(dq>=0)){const t=dp/(dp-dq);out.push({x:p.x+t*(q.x-p.x),z:p.z+t*(q.z-p.z)});}
   if(dq>=0)out.push(q);p=q;dp=dq;
  }poly=out;
 }
 return poly.length>=3?area(poly):0;
}
function triangles(r:NarcoRoad,width:number):Tri[]{
 const pts=r.coords.map(([la,lo])=>({e:(lo-lon)*mx,s:(lat-la)*my,y:2,lat:la,lon:lo,key:la+':'+lo,rawElev:2,curveDrop:0,overCanal:false}));
 const rc={road:r,pts,width,halfW:width/2,layerY:0} as ResolvedRoadCorridor;
 const plan=createRoadBoundaryPlan(rc,new Map(),new Map()),out:Tri[]=[];
 for(let i=0;i+1<pts.length;i++){const s=plan.span(i);if(s){const [a,b,c,d]=s.quad;out.push([a,b,c],[a,c,d]);}}
 return out;
}
function overlap(a:NarcoRoad,b:NarcoRoad,aw:number,bw:number){
 const x=triangles(a,aw),y=triangles(b,bw);
 return x.reduce((sum,t)=>sum+y.reduce((s,u)=>s+intersectionArea(t,u),0),0);
}
const x=fit([a,b]);assert.deepEqual(x.widths,{a:3.49,b:3.49});assert.deepEqual([...x.c.singlePassages].sort(),['a','b']);
const before=overlap(a,b,4,4),after=overlap(a,b,x.widths.a,x.widths.b);
assert.ok(before>15&&before<15.2);assert.ok(after<1e-7);
console.log('Canonical finite source-boundary overlap',before.toFixed(6),'->',after.toFixed(6),'m2');
for(const change of [{sourceTags:{tunnel:'yes'}},{sourceTags:{layer:'1'}},{sourceGeometryComplete:false},{sourceTags:{oneway:'no'}},{oneway:'-1',sourceTags:{oneway:'yes'}},{sourceTags:{junction:'roundabout'}}] satisfies Partial<NarcoRoad>[]){
 const roads=[a,{...b,...change}],r=fit(roads);assert.equal(r.c.singlePassages.size,0,JSON.stringify(change));assert.equal(r.decisions.length,0);
}
for(const change of [{sourceTags:{width:'4'}},{sourceTags:{lanes:'1'}}] satisfies Partial<NarcoRoad>[]){
 const r=fit([{...a,...change},b]);assert.deepEqual([...r.c.singlePassages],['b']);assert.equal(r.decisions.length,0);
}
const rawReverse={...b,coords:[...b.coords].reverse(),sourceTags:{oneway:'-1'}};assert.deepEqual(fit([a,rawReverse]).widths,x.widths);
const protectedPeer:NarcoRoad={...b,width:3.4,widthEvidence:{source:'osm_width',value:'3.4'},sourceTags:{width:'3.4'}};
const mixed=fit([a,protectedPeer]);assert.deepEqual(mixed.widths,{a:3.59,b:3.4});assert.ok(overlap(a,protectedPeer,3.59,3.4)<1e-7);
const reviewed={...b,id:'w_25977641',width:3.4};const local=fit([a,reviewed]);assert.deepEqual([...local.c.singlePassages],['a']);assert.equal(local.widths[reviewed.id],3.4);assert.equal(local.widths.a,3.59);
const broadA={...a,width:7},broadB={...b,width:7,coords:[p(30,7.8),p(0,7.8)]};const broad=fit([broadA,broadB]);assert.deepEqual(broad.widths,{a:7,b:7});assert.equal(broad.c.singlePassages.size,0);assert.deepEqual([...broad.c.legacyPairedWidths].sort(),['a','b']);assert.ok(broad.c.legacyPairedPeers.get('a')?.has('b'));assert.ok(broad.c.legacyPairedPeers.get('b')?.has('a'));
const split={...a,coords:[p(0,0),p(15,0),p(30,0)]};const sub=fit([split,b]);assert.deepEqual(sub.widths,x.widths);assert.ok(overlap(split,b,sub.widths.a,sub.widths.b)<1e-7);
const disjoint={...b,id:'disjoint',coords:[p(60,5),p(40,5)]};assert.deepEqual(fit([a,b,disjoint]).widths,{...x.widths,disjoint:8.4});
const offset={...b,coords:[p(30.005,3.5),p(.005,3.5)]};assert.equal(fit([a,offset]).decisions.length,0);
console.log('Integrated canonical boundaries, protected raw metadata, real resolver overlay, broad reciprocity and station controls PASS');
// Short-chain tests: repeat/skip terminal coordinates without inventing a fork;
// same-identity two-way and interior incidence must block both directions.
const chainA={...a,id:'s1',oneway:'-1',coords:[p(0,0),p(4,0),p(4,0)]};
const chainB={...a,id:'s2',oneway:' -1 ',coords:[p(4,0),p(4,0),p(8,0)]};
const opponent={...b,id:'op',coords:[p(0,8),p(8,8)]};
const ids=(rs:NarcoRoad[])=>[...inferCarriagewayDimensionContext(rs,lat,lon,my,mx).singlePassages].sort();
assert.deepEqual(ids([chainA,chainB,opponent]),['op','s1','s2']);
const fork={...a,id:'fork',oneway:'no',coords:[p(4,0),p(4,0),p(4,-8)]};
assert.deepEqual(ids([chainA,chainB,opponent,fork]),['op']);
const interiorFork={...fork,coords:[p(4,-8),p(4,0),p(4,-2)]};assert.deepEqual(ids([chainA,chainB,opponent,interiorFork]),['op']);
const refB={...chainB,ref:'R1'},aliasFork={...fork,name:'Different',ref:'R1'};
assert.deepEqual(ids([chainA,refB,opponent,aliasFork]),['op']);
const longProtected={...protectedPeer,coords:[p(40,3.5),p(-10,3.5)]};assert.deepEqual(fit([a,longProtected]).widths,{a:3.59,b:3.4});
assert.deepEqual(fit([a,{...longProtected,coords:[p(40,3.5),p(.02,3.5)]}]).widths,{a:4,b:3.4});
console.log('Integrated repeated terminal, reciprocal junction, two-way and protected containment regressions PASS');

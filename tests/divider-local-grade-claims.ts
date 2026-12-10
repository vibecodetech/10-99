/**
 * File: tests/divider-local-grade-claims.ts — finite opposing side evidence.
 * Engineering L3 regression; owns only synthetic local metre fixtures.
 * Depends on src/planet/dividerSideOwnership.ts and dividerRoadEdges.ts
 * (edge types); consumer tests/paired-carriageway-paint.ts.
 * Verifies actual interval claims and downstream mode/cut ownership, including
 * reversed station order, local grade/separation boundaries and invalid inputs.
 * Deterministic, no geographic source, mesh, collision or persistence changes.
 * Thresholds are existing provisional policy, not surveyed grades.
 * Knowledge world-reconstruction.md; status candidate, full runtime NOT RUN.
 */
import assert from 'node:assert/strict';
import {recordCorroboratedSideClaims,applyDividerEdgeOwnership,type DividerSideClaim} from '../src/planet/dividerSideOwnership.ts';
import type {DividerAxis,DividerEdge} from '../src/planet/dividerRoadEdges.ts';
import type {ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
const axis:DividerAxis={ux:1,uz:0,nx:0,nz:1};
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
/** Source stations and actual chord endpoints may differ at a miter. All
 * values are metres; descending source order represents the opposing way. */
function edge(reverse:boolean,z0:number,z1:number,y0:number,y1:number,lo=0,hi=10,edgeLo=lo,edgeHi=hi):DividerEdge{
 const pt=(e:number,s:number,y:number)=>({e,s,y,rawElev:y,curveDrop:0,lat:0,lon:0,key:String(e),overCanal:false});
 const p=pt(lo,z0,y0),q=pt(hi,z1,y1);
 // Only the source and mutable ownership fields consumed by the production
 // function are required; no fabricated render or collision fields used.
 const r={road:{id:reverse?'opposing-b':'opposing-a'},pts:reverse?[q,p]:[p,q],pairedSinglePassage:true,
  isFootway:false,roundabout:null,leftEdgeMode:['sidewalk'],rightEdgeMode:['sidewalk'],leftSidewalkBreaks:[[]],rightSidewalkBreaks:[[]]} as unknown as ResolvedRoadCorridor;
 const a={x:edgeLo,z:z0+(reverse?-3:3),y:y0},b={x:edgeHi,z:z1+(reverse?-3:3),y:y1};
 const sourceA={...a,x:lo},sourceB={...b,x:hi},dir=reverse?-1:1;
 return {r,order:reverse?1:0,segment:0,side:1,a:reverse?b:a,b:reverse?a:b,sourceA:reverse?sourceB:sourceA,sourceB:reverse?sourceA:sourceB,
  ux:dir,uz:0,tx:dir,tz:0,kind:reverse?'low':'high',s0:reverse?edgeHi:edgeLo,s1:reverse?edgeLo:edgeHi,
  sourceS0:reverse?hi:lo,sourceS1:reverse?lo:hi,lo:edgeLo,hi:edgeHi,terminalLo:true,terminalHi:true,
  minX:edgeLo,maxX:edgeHi,minZ:Math.min(a.z,b.z),maxZ:Math.max(a.z,b.z)};
}
const claims=(a:DividerEdge,b:DividerEdge)=>{const out:DividerSideClaim[]=[];recordCorroboratedSideClaims(a,b,axis,out);return out;};
function interval(out:DividerSideClaim[],lo:number,hi:number){
 assert.equal(out.length,2,'one finite claim for each opposing carriageway');
 for(const c of out){near(c.lo,lo);near(c.hi,hi);}
}
// The old endpoint-only guard drops the full 10m span. The same-level tail
// begins where the signed grade difference crosses the existing 35cm band.
const a=edge(false,0,0,0,0),b=edge(true,8,8,.6,0),c=claims(a,b);
interval(c,10*(.6-.35)/.6,10);
applyDividerEdgeOwnership([a.r,b.r],[],c);
assert.equal(a.r.rightEdgeMode[0],'sidewalk');assert.equal(b.r.rightEdgeMode[0],'sidewalk');
assert.equal(a.r.rightSidewalkBreaks[0].length,1);assert.equal(b.r.rightSidewalkBreaks[0].length,1);
near(a.r.rightSidewalkBreaks[0][0][0],(.6-.35)/.6);near(a.r.rightSidewalkBreaks[0][0][1],1);
near(b.r.rightSidewalkBreaks[0][0][0],0);near(b.r.rightSidewalkBreaks[0][0][1],.35/.6);
assert.deepEqual(a.r.leftSidewalkBreaks,[[]]);assert.deepEqual(b.r.leftSidewalkBreaks,[[]]);
// Opposite out-of-band endpoints can enclose a compatible interior interval.
interval(claims(edge(false,0,0,0,0),edge(true,8,8,-1,1)),3.25,6.75);
// Constant grade and separation retain full ownership; separate levels and
// uncorroborated or co-directed roads do not acquire an inner reservation.
const fullA=edge(false,0,0,0,0),fullB=edge(true,8,8,.1,.1),full=claims(fullA,fullB);
interval(full,0,10);applyDividerEdgeOwnership([fullA.r,fullB.r],[],full);
assert.equal(fullA.r.rightEdgeMode[0],'median');assert.equal(fullB.r.rightEdgeMode[0],'median');
assert.deepEqual(claims(edge(false,0,0,0,0),edge(true,8,8,.6,.6)),[]);
assert.deepEqual(claims(edge(false,0,0,0,0),edge(true,20,20,0,0)),[]);
assert.deepEqual(claims(edge(false,0,0,0,0),edge(false,8,8,0,0)),[]);
const u=edge(false,0,0,0,0),v=edge(true,8,8,0,0);u.r.pairedSinglePassage=false;v.r.pairedSinglePassage=false;
assert.deepEqual(claims(u,v),[]);
// Separation and grade must be simultaneously valid, not independently
// overlapping scalar ranges. Narrow-to-wide transition intersects 3m..18m.
interval(claims(edge(false,0,0,0,0),edge(true,2,22,0,0)),.5,8);
assert.deepEqual(claims(edge(false,0,0,0,0),edge(true,2,22,1,.4)),[]);
// Edge interpolation clamps at actual chord ends. Split at its breakpoints
// instead of treating the entire station interval as a single affine plane.
interval(claims(edge(false,0,0,0,0),edge(true,8,8,.6,0,0,10,2,8)),4.5,10);
// Finite overlap cannot extend past either original source way.
interval(claims(edge(false,0,0,0,0),edge(true,8,8,.1,.1,2,7)),2,7);
// Adjacent source subdivisions with a continuous grade retain the same
// physical coverage as one long chord (away from the existing 5cm gate).
const splitA=edge(false,0,0,0,0),first=claims(splitA,edge(true,8,8,.6,.24,0,6)),second=claims(splitA,edge(true,8,8,.24,0,6,10));
interval(first,10*(.6-.35)/.6,6);interval(second,6,10);
// Simultaneous partial constraints: valid separation [0.5,8], valid grade
// [6.5,10] gives [6.5,8], not either independent interval.
interval(claims(edge(false,0,0,0,0),edge(true,2,22,1,0)),6.5,8);
assert.deepEqual(claims(edge(false,0,0,0,0),edge(true,16,26,1,0)),[]);
// Corrupt evidence must fail explicitly rather than produce NaN fractions.
assert.throws(()=>claims(edge(false,0,0,0,0),edge(true,8,8,NaN,0)),/Invalid divider side evidence/);
console.log('Divider side ownership: partial grades, interior interval, simultaneous separation, finite endpoints, subdivision, reverse station, negative controls PASS');

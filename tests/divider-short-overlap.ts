/**
 * File: tests/divider-short-overlap.ts — finite divider subdivision regression.
 * Owns deterministic synthetic metric fixtures and independent area assertions.
 * Depends on dividerEdgeCells.ts, medianRoadFootprint.ts, finitePolygonDifference.ts,
 * medianPolygonBudget.ts, chunkCorridorTypes.ts (type), node:assert/strict.
 * Consumer tests/divider-road-edge-reconstruction.ts; no IO, browser, or survey.
 * Local east/up/south metres and WGS84 metadata. Valid source chords overlap
 * by 2cm at an internal subdivision. Assert complete finite area, inner-side
 * ownership, grade-compatible obstacle subtraction and negative controls.
 * Neither source relocation nor widening can satisfy these fixed witnesses.
 * Knowledge core-dependencies.md/recording-audit-register.md; v117 candidate.
 * Status: isolated regression; native location validation outstanding.
 */
import assert from 'node:assert/strict';
import {deriveRoadEdgeDividers,applyDividerEdgeOwnership} from '../src/planet/dividerEdgeCells.ts';
import {medianRoadOverlap,roadTopFootprints,type FootprintContext} from '../src/planet/medianRoadFootprint.ts';
import {signedPolygonArea} from '../src/planet/finitePolygonDifference.ts';
import {boundedResidualFaces,MedianPolygonBudget,polygonBounds} from '../src/planet/medianPolygonBudget.ts';
import type {MedianStripSpec,ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
const my=111132,mx=111320,metric={lat:0,lon:0,my,mx};
const context:FootprintContext={junctions:new Map(),landings:new Map()};
/** Ordinary straight ground carriageways; all source chords exceed 5cm. */
function road(id:string,points:readonly (readonly [number,number])[],y=1,name='Fixture Boulevard'):ResolvedRoadCorridor{
 const coords=points.map(([x,z]):[number,number]=>[-z/my,x/mx]),n=points.length-1;
 return {road:{id:'fixture-'+id,name,ref:'',highway:'primary',surface:'concrete',bridge:false,width:2,coords},
  pts:points.map(([e,s],i)=>({e,s,y,rawElev:y,curveDrop:0,lat:coords[i][0],lon:coords[i][1],key:id+i,overCanal:false})),
  width:2,halfW:1,layerY:.14,isFootway:false,isMajor:true,isResidential:false,roundabout:null,
  leftEdgeMode:Array(n).fill('sidewalk'),rightEdgeMode:Array(n).fill('sidewalk'),leftSidewalkBreaks:Array.from({length:n},()=>[]),
  rightSidewalkBreaks:Array.from({length:n},()=>[]),segIsCulvert:Array(n).fill(false),segInRoundaboutZone:Array(n).fill(false)};
}
const near=(a:number,b:number,label:string)=>assert.ok(Math.abs(a-b)<1e-7,`${label}: ${a} != ${b}`);
/** Independently compute rectangular candidate area, not a sum of sampled points. */
function subdivisionFixture():void{
 for(const delta of [.02,.049,.051])for(const reverse of [false,true]){
  const a=road('a',[[0,0],[10,0],[20,0]]),b=road('b',[[20,5],[10+delta,5],[0,5]]);
  const roads=reverse?[b,a]:[a,b],cells=deriveRoadEdgeDividers(roads,context,[],metric);
  const area=cells.reduce((s,c)=>s+(c.hi-c.lo)*(c.high0-c.low0+c.high1-c.low1)/2,0);
  console.log(`subdivision ${delta}m reverse=${reverse}: cells=${cells.length} candidateArea=${area.toFixed(6)}`);
  near(area,20.24*3,'complete candidate area');
  const short=cells.find(c=>c.lo<=10+delta/2&&c.hi>=10+delta/2);assert.ok(short,'finite gap witness missing');
  near(short.hi-short.lo,delta,'exact overlap width along station');
  if(delta<.05)assert.equal(short.seed,false,'short overlap cannot establish new inference seed');
  applyDividerEdgeOwnership(roads,cells);
  assert.ok(roads.every(r=>r.rightEdgeMode.every(mode=>mode==='median')),'inner-side ownership complete');
  assert.ok(roads.every(r=>r.leftEdgeMode.every(mode=>mode==='sidewalk')),'outer sidewalks preserved');
 }
 // Short isolated coincidence cannot establish a reservation. Real gaps,
 // distinct identities and vertically separated carriageways remain absent.
 for(const pair of [
  [road('a',[[0,0],[1,0]]),road('b',[[2,5],[1.22,5]])],
  [road('a',[[0,0],[1,0]]),road('b',[[2,5],[1.5,5]])],
  [road('a',[[0,0],[20,0]]),road('b',[[20,5],[0,5]],2)],
  [road('a',[[0,0],[20,0]]),road('b',[[20,5],[0,5]],1,'Other Street')],
  [road('a',[[0,0],[20,0]]),road('b',[[20,15],[0,15]])],
 ])assert.equal(deriveRoadEdgeDividers(pair,context,[],metric).length,0,'unanchored/incompatible negative control');
}
/** A short physical cell must still subtract real pavement. Use actual
 * canonical road triangles and exact area difference on the recovered cell. */
function obstructionFixture():void{
 const m:MedianStripSpec={roadId:'fixture-short',roadName:'Median',ax:10,az:2.5,bx:10.02,bz:2.5,
  lat1:-2.5/my,lat2:-2.5/my,lon1:10/mx,lon2:10.02/mx,widthM:3,yStart:1.26,yEnd:1.26,aslStart:1.26,aslEnd:1.26};
 const outline=[{x:10,z:1},{x:10,z:4},{x:10.02,z:4},{x:10.02,z:1}];
 const crossing=road('cross',[[11.01,-2],[11.01,7]],1,'Cross Road');
 const clips=roadTopFootprints(crossing,context).flatMap(tri=>{
  const poly=medianRoadOverlap(m,tri,0,0);
  if(!poly)return [];
  const ring=poly.map(p=>({x:10+.02*p.t,z:2.5+p.l}));
  return [{ring,bounds:polygonBounds(ring)}];
 });
 const area=boundedResidualFaces(outline,clips,new MedianPolygonBudget()).reduce((sum,p)=>sum+Math.abs(signedPolygonArea(p)),0);
 console.log(`short cell obstacle: residual=${area.toFixed(6)}m² removed=${(.06-area).toFixed(6)}m²`);
 near(area,.03,'exact half-cell crossing subtraction');
 // A genuinely separate road stratum cannot remove the short median.
 const high=road('high',[[11.01,-2],[11.01,7]],3,'High Road');
 assert.ok(roadTopFootprints(high,context).every(tri=>medianRoadOverlap(m,tri,0,0)===null));
 const complete=road('complete',[[10.01,-2],[10.01,7]],1,'Complete Road');
 const all=roadTopFootprints(complete,context).flatMap(tri=>{
  const p=medianRoadOverlap(m,tri,0,0);if(!p)return [];
  const ring=p.map(v=>({x:10+.02*v.t,z:2.5+v.l}));return [{ring,bounds:polygonBounds(ring)}];
 });
 near(boundedResidualFaces(outline,all,new MedianPolygonBudget()).reduce((sum,p)=>sum+Math.abs(signedPolygonArea(p)),0),0,'fully occupied short cell');
}
// Collect both independent failures before rejecting the historical algorithm.
const errors:unknown[]=[];
for(const run of [subdivisionFixture,obstructionFixture])try{run();}catch(e){errors.push(e);console.error(e);}
assert.equal(errors.length,0,'short-overlap regressions');
console.log('Short divider overlap: 6 subdivision fixtures, five negative controls and exact partial/full obstacle subtraction PASS');

/**
 * tests/waterway-junction-openings.ts — R241 deterministic finite wet contact.
 * Depends on node:assert/strict, ../src/planet/waterwayJunctionOpenings.ts.
 * Consumer scripts/validateGeometry.mjs. Local east/south metres and ASL;
 * owns disposable fixtures, no source/GPU/collision claim. Throws on missing
 * opening, dry bank removal, grade/cover confusion or orientation dependence.
 * See artifacts/r241-waterway-junction-audit.md, CHANGELOG.md. Candidate.
 */
import assert from 'node:assert/strict';
import {footprintStationCut,channelJunctionBreaks,coastalWaterOpenSpans,type WaterwayFootprint} from '../src/planet/waterwayJunctionOpenings.ts';
const line=(a:number,b:number,c:number,d:number)=>({a:{e:a,s:b},b:{e:c,s:d}});
const channel=(id:string,kind:WaterwayFootprint['kind'],a:number,b:number,c:number,d:number,halfW:number):WaterwayFootprint=>({...line(a,b,c,d),waterwayId:id,kind,halfW,waterY:.04,curveDrop:0});
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
// Exact coastal outlet: a river stops at the shore centreline. The dry
// promenade on both sides remains and its supports cannot cross the gap.
const coast=line(-20,0,20,0),river=channel('river','river',0,-30,0,0,6);
const open=coastalWaterOpenSpans(coast,[river]);
assert.equal(open.length,2);close(open[0][1],.35);close(open[1][0],.65);
// Nearby water not touching shoreline, elevated water and drains are controls.
for(const p of [channel('near','river',-15,-6,15,-6,1),{...river,inlandRiver:{startAsl:5,endAsl:5}},{...river,kind:'drain' as const},{...river,drainCover:{}}])assert.deepEqual(coastalWaterOpenSpans(coast,[p]),[[0,1]]);
// A T-junction removes only the intersected bank of the main channel, plus
// both tributary walls that would otherwise project into the main wet ribbon.
const main=channel('main','river',-20,0,20,0,5),tributary=channel('tributary','canal',0,-20,0,0,2);
const a=channelJunctionBreaks(main,[main,tributary],.85),b=channelJunctionBreaks(tributary,[main,tributary],.48);
assert.equal(a.left.length,1);close(a.left[0][0],.45);close(a.left[0][1],.55);assert.deepEqual(a.right,[]);
for(const cuts of [b.left,b.right]){assert.equal(cuts.length,1);close(cuts[0][0],.75);close(cuts[0][1],1);}assert.equal(b.endOpen,true);
// Distinct but separated parallel ribbons do not lose their retaining banks.
const separated=channel('parallel','canal',-20,-6.1,20,-6.1,1);
assert.deepEqual(channelJunctionBreaks(main,[separated],.85),{left:[],right:[],endOpen:false});
assert.deepEqual(channelJunctionBreaks(main,[{...tributary,waterY:3}],.85),{left:[],right:[],endOpen:false});
assert.deepEqual(channelJunctionBreaks(main,[{...tributary,waterwayId:'main'}],.85),{left:[],right:[],endOpen:false});
// Orientation reversal keeps physical station ownership and flips the bank.
const reversed={...main,a:main.b,b:main.a};const rev=channelJunctionBreaks(reversed,[tributary],.85);
assert.deepEqual(rev.left,[]);close(rev.right[0][0],1-a.left[0][1]);close(rev.right[0][1],1-a.left[0][0]);
// An inline continuation has no interior side-wall collision, but cannot
// receive a transverse terminal. Duplicated peer order cannot affect union.
const continued=channel('next','river',20,0,40,0,5);
assert.deepEqual(channelJunctionBreaks(main,[continued],.85),{left:[],right:[],endOpen:true});
assert.deepEqual(coastalWaterOpenSpans(coast,[river,river]),open);
assert.equal(footprintStationCut(coast,channel('short','river',0,-4,0,-1,1),0,0),null);
assert.throws(()=>footprintStationCut(coast,{...river,halfW:NaN},0,0),RangeError);
console.log('PASS finite coast outlet, T-junction, opposite bank, grade/covered/separated controls, reversal and exact terminal');
// Raw archived source excerpt: Haulover Creek and its two coastline pieces.
// Not a survey or a resolved runtime width. Both exact endpoint contacts
// must remove the inner end of the corresponding coastal structures.
const lat0=17.493786,lon0=-88.185392;
const local=(lat:number,lon:number)=>({e:(lon-lon0)*106200,s:(lat0-lat)*111132});
const outlet:WaterwayFootprint={waterwayId:'rw_947451685',kind:'river',a:local(17.495141,-88.186755),b:local(lat0,lon0),halfW:12,waterY:.04,curveDrop:0};
const west={a:local(17.493432,-88.185693),b:local(lat0,lon0)};
const east={a:local(lat0,lon0),b:local(17.494153,-88.185038)};
const w=coastalWaterOpenSpans(west,[outlet]),e=coastalWaterOpenSpans(east,[outlet]);
assert.equal(w.length,1);assert.equal(e.length,1);assert.ok(w[0][1]<1&&e[0][0]>0);
console.log('PASS archived Haulover Creek raw outlet, retained spans',JSON.stringify({w,e}));

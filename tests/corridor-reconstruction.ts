/**
 * Verify the exact named source correction, shared hydrology and road mesh topology.
 * Tests actual packaged Princess Margaret Drive records, not fabricated road IDs.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {reconstructWaterway,pedestrianDeckWidth,correctedCarriagewayWidth} from '../src/world/reconstructionCorrections.ts';
import {resolveWaterwayDimensions} from '../src/world/waterwayDimensions.ts';
import {resolveChannelConflicts} from '../src/planet/channelCorridorConflicts.ts';
import {isPedestrianOverpass} from '../src/planet/chunkBridgeBuilder.ts';
import {fitBuildingEnvelope} from '../src/planet/buildingEnvelope.ts';
import {WGS84_A,WGS84_B,CHARACTER_CONSTANTS} from '../src/constants.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import type {MedianStripSpec,ResolvedWaterwaySegment} from '../src/planet/chunkCorridorTypes.ts';
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const roads=Object.values(pack).flatMap(c=>c.roads),water=Object.values(pack).flatMap(c=>c.waterways);
const a=roads.find(r=>r.id==='w_25977641')!,b=roads.find(r=>r.id==='w_376125506')!;
assert.ok(a&&b);assert.equal(correctedCarriagewayWidth(a),7);assert.equal(correctedCarriagewayWidth(b),7);
function lonAt(coords:[number,number][],lat:number){
 for(let i=1;i<coords.length;i++){const [la,lo]=coords[i-1], [lb,lob]=coords[i];if(lat>=Math.min(la,lb)&&lat<=Math.max(la,lb)&&la!==lb) return lo+(lob-lo)*(lat-la)/(lb-la);}
 throw Error('Missing source latitude '+lat);
}
for(const id of ['rw_553113466','rw_553113467']){
 const original=water.find(w=>w.id===id)!;assert.ok(original);
 const fixed=reconstructWaterway(original);const {halfW}=resolveWaterwayDimensions(fixed);
 assert.equal(fixed.widthEvidence?.source,'local_corridor_estimate');assert.notEqual(original.coords,fixed.coords);
 for(const [lat,lon] of fixed.coords){
  const left=lonAt(a.coords,lat),right=lonAt(b.coords,lat);
  assert.ok(Math.abs(lon-(left+right)/2)*106100<0.02,'canal not on source carriageway midpoint');
  assert.ok(Math.abs(left-right)*106100-7>=halfW*2,'channel wider than lane gap');
 }
}
const road=roads.find(r=>r.id==='w_295708238')!;assert.ok(road);assert.equal(isPedestrianOverpass(road),true);assert.equal(pedestrianDeckWidth(road),4.2);
assert.equal(isPedestrianOverpass({...road,highway:'primary',name:'Vehicular Overpass'}),false);
const m:MedianStripSpec={roadId:'fixture',ax:0,az:0,bx:0,bz:10,lat1:0,lon1:0,lat2:0,lon2:0,widthM:3,yStart:1,yEnd:1,aslStart:1,aslEnd:1,roadName:'Median'};
const w:ResolvedWaterwaySegment={waterwayId:'fixture',kind:'canal',a:{e:0,s:0,lat:0,lon:0,elev:0},b:{e:0,s:10,lat:0,lon:0,elev:0},len:10,ux:0,uz:1,nx:-1,nz:0,halfW:1,waterY:0,bankTopY:1,bankTopAsl:1,curveDrop:0,crossingBreaks:[]};
assert.equal(resolveChannelConflicts([m],[],[w]).length,0);
assert.equal(resolveChannelConflicts([{...m,ax:30,bx:30}],[],[w]).length,1);
assert.equal(resolveChannelConflicts([m],[],[{...w,kind:'drain'}]).length,1);
const e=fitBuildingEnvelope(5.4,5.4,0.7,3.4);assert.ok(Math.abs(e.wallM+e.plinthM+e.roofM-5.4)<1e-9);
assert.equal(WGS84_A*2,12756274);assert.ok(Math.abs(WGS84_B*2-12713504.628)<0.01);assert.equal(CHARACTER_CONSTANTS.heightMeters,1.8);
console.log('Princess Margaret Drive canal centerline, width, median conflicts, overpass classification, building envelope and WGS84 units verified');

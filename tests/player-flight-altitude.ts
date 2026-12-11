/**
 * File: tests/player-flight-altitude.ts — altitude-adaptive playable flight policy.
 * L3 CPU regression; synthetic flat surface, no actor/controller, terrain or GPU.
 * Depends on src/character/characterFlight.ts and node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. ENU m/s, clearance m, fixed-step seconds.
 * Deterministic ascent/descent simulation, explicit failure; no IO except evidence.
 * Tests actual speed policy, not real-world aviation or browser acceptance.
 * Knowledge: artifacts/r177-player-flight-audit.md; CHANGELOG v0.1.140-alpha.
 * R178 asserts exact doubled caps (not just upper bounds); preserves existing controls.
 * Status: scoped engineering regression; artifacts/r178-orbit-audit.md.
 */
import assert from 'node:assert/strict';
import {playerFlightVelocity,PLAYER_FLIGHT} from '../src/character/characterFlight.ts';
const zero={east:0,north:0,up:0};
const dt=1/60;
let checks=0;
const failures:string[]=[];
// Retain all controls when comparing old and new policy, rather than stop at first failure.
function check(label:string,fn:()=>void){checks++;try{fn();}catch(error){failures.push(label+': '+String(error));}}
function steady(clearance:number,boost:boolean,east=0,north=0,up=1){
 let v=zero;for(let i=0;i<240;i++)v=playerFlightVelocity(v,east,north,up,boost,dt,clearance);return v;
}
// Both dry depressions and high mountains use clearance, not absolute altitude.
for(const clearance of [-100,0,5,15])for(const boost of [false,true]){
 check('low altitude vertical',()=>assert.ok(Math.abs(steady(clearance,boost).up-5)<1e-8));
 check('low altitude horizontal',()=>assert.ok(Math.abs(Math.hypot(steady(clearance,boost,1,1,0).east,steady(clearance,boost,1,1,0).north)-(boost?24:12))<1e-8));
}
const heights=[15,50,100,1000,10000,100000];
for(const boost of [false,true]){
 for(let i=1;i<heights.length;i++)check('monotonic '+boost+' '+heights[i],()=>assert.ok(steady(heights[i],boost).up>steady(heights[i-1],boost).up));
 check('exact doubled vertical cap',()=>assert.ok(Math.abs(steady(1e9,boost).up-(boost?24000:12000))<1e-7));
 check('exact doubled horizontal cap',()=>assert.ok(Math.abs(Math.hypot(steady(1e9,boost,1,1,0).east,steady(1e9,boost,1,1,0).north)-(boost?24000:12000))<1e-7));
}
check('boost speeds high ascent',()=>assert.ok(steady(1000,true).up>steady(1000,false).up));
check('descent uses same magnitude',()=>assert.ok(Math.abs(steady(1000,false,0,0,-1).up+steady(1000,false).up)<1e-8));
check('speed clamps when clearance collapses',()=>{const v=playerFlightVelocity({east:10000,north:10000,up:-12000},1,1,-1,false,dt,5);assert.ok(Math.hypot(v.east,v.north)<=12+1e-9&&Math.abs(v.up)<=5);});
check('zero dt preserves current',()=>assert.deepEqual(playerFlightVelocity({east:100,north:0,up:-100},0,0,0,false,0,0),{east:100,north:0,up:-100}));
for(const bad of [NaN,Infinity,-Infinity])check('invalid clearance',()=>assert.throws(()=>playerFlightVelocity(zero,0,0,1,false,dt,bad),RangeError));
// Integrate the same 60 Hz policy on an independent flat reference surface.
function climb(boost:boolean){let h=0,v=zero,t=0;const milestones:Record<number,number>={};for(let i=0;i<60*120&&h<100000;i++){v=playerFlightVelocity(v,0,0,1,boost,dt,h);h+=v.up*dt;t+=dt;for(const m of [100,1000,10000,100000])if(h>=m&&milestones[m]===undefined)milestones[m]=t;}return {h,t,milestones,v};}
const normal=climb(false),boosted=climb(true);
check('normal space ascent within 60 simulated seconds',()=>assert.ok(normal.h>=100000&&normal.t<60));
check('boosted space ascent faster',()=>assert.ok(boosted.h>=100000&&boosted.t<normal.t));
// Descent must slow to street-level values without a negative clearance crossing.
let h=100000,v={east:0,north:0,up:0},elapsed=0;
while(h>0.1&&elapsed<120){v=playerFlightVelocity(v,0,0,-1,true,dt,h);h+=v.up*dt;elapsed+=dt;}
check('descent reaches low clearance with controlled speed',()=>assert.ok(h>=0&&h<=.1&&Math.abs(v.up)<=5));
console.log('PLAYER_FLIGHT_ALTITUDE',JSON.stringify({checks,failures:failures.length,examples:failures,normal,boosted,descent:{h,elapsed,v}}));
assert.deepEqual(failures,[]);

/**
 * File: tests/analytic-surface-admission.ts — legacy analytic top admission.
 * L3 controlled CPU regression, no state or IO except result reporting.
 * Responsibilities: reject invalid used metric and geometry operands before a
 * footprint miss; preserve legitimate strip/disk hits, misses and triangle authority.
 * Non-responsibilities: surveyed dimensions, index publication, GPU or player acceptance.
 * Depends on src/planet/surfaceTopElevation.ts and worldCollisionTypes.ts (type).
 * Consumer: scripts/validateGeometry.mjs. Units: degrees, metres, metres/degree.
 * Deterministic, same synthetic geometry in three local charts; no external data.
 * Contract: malformed inputs and nonfinite derived arithmetic throw RangeError.
 * Knowledge: artifacts/r172-analytic-surface-audit.md, r172-dependency-delta.md;
 * CHANGELOG.md pending R175. Status: scoped R172 regression.
 */
import assert from 'node:assert/strict';
import {diskTopElevation,stripTopElevation} from '../src/planet/surfaceTopElevation.ts';
import type {SurfaceDiskCollider,SurfaceStripCollider} from '../src/planet/worldCollisionTypes.ts';
let checks=0;
const failures:string[]=[];
/** Record each failed control independently to compare exact before/after counts. */
function reject(label:string,fn:()=>unknown):void{
 checks++;try{fn();failures.push(label);}catch(e){if(!(e instanceof RangeError))failures.push(`${label}: ${String(e)}`);}
}
function equal(label:string,fn:()=>unknown,expected:unknown):void{
 checks++;try{if(!Object.is(fn(),expected))failures.push(label);}catch(e){failures.push(`${label}: ${String(e)}`);}
}
// Exercise actual analytic helpers in three geographic charts, not survey data.
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const m=100000, p=(east:number,north:number)=>[lat+north/m,lon+east/m] as const;
 const disk:SurfaceDiskCollider={centerLat:lat,centerLon:lon,outerRadiusM:4,innerRadiusM:0,elevM:-2,kind:'junction',name:'controlled'};
 const strip:SurfaceStripCollider={lat1:lat-.00002,lon1:lon,lat2:lat+.00002,lon2:lon,halfWidthM:3,startElevM:-2,endElevM:-2,kind:'road',roadName:'controlled',roadWidthM:6};
 const [farLat,farLon]=p(20,20);
 // Reject invalid scales at occupied and unoccupied points. No zero-axis chart.
 for(const bad of [NaN,Infinity,-Infinity,0,-1])for(const [a,b] of [[lat,lon],[farLat,farLon]]){
  reject('disk metric latitude',()=>diskTopElevation(disk,a,b,bad,m));
  reject('disk metric longitude',()=>diskTopElevation(disk,a,b,m,bad));
  reject('strip metric latitude',()=>stripTopElevation(strip,a,b,bad,m));
  reject('strip metric longitude',()=>stripTopElevation(strip,a,b,m,bad));
 }
 // Validate only physical fields used by analytic geometry. Test misses too.
 for(const bad of [NaN,Infinity,-Infinity])for(const [a,b] of [[lat,lon],[farLat,farLon]]){
  for(const field of ['centerLat','centerLon','outerRadiusM','innerRadiusM','elevM'] as const)
   reject(`disk ${field}`,()=>diskTopElevation({...disk,[field]:bad},a,b,m,m));
  for(const field of ['lat1','lon1','lat2','lon2','halfWidthM','startElevM','endElevM'] as const)
   reject(`strip ${field}`,()=>stripTopElevation({...strip,[field]:bad},a,b,m,m));
 }
 for(const [a,b] of [[lat,lon],[farLat,farLon]]){
  reject('negative outer',()=>diskTopElevation({...disk,outerRadiusM:-1},a,b,m,m));
  reject('negative inner',()=>diskTopElevation({...disk,innerRadiusM:-1},a,b,m,m));
  reject('inverted annulus',()=>diskTopElevation({...disk,innerRadiusM:5},a,b,m,m));
  reject('negative strip width',()=>stripTopElevation({...strip,halfWidthM:-1},a,b,m,m));
  reject('disk latitude domain',()=>diskTopElevation({...disk,centerLat:91},a,b,m,m));
  reject('disk longitude domain',()=>diskTopElevation({...disk,centerLon:181},a,b,m,m));
  reject('strip first latitude domain',()=>stripTopElevation({...strip,lat1:91},a,b,m,m));
  reject('strip second longitude domain',()=>stripTopElevation({...strip,lon2:181},a,b,m,m));
 }
 // Finite inputs can overflow derived lengths; do not convert them into a miss.
 reject('disk projected distance overflow',()=>diskTopElevation({...disk,centerLat:lat>0?-80:80},lat,lon,Number.MAX_VALUE,m));
 reject('strip squared length overflow',()=>stripTopElevation(strip,lat,lon,Number.MAX_VALUE,m));
 reject('strip grade overflow',()=>stripTopElevation({...strip,startElevM:-Number.MAX_VALUE,endElevM:Number.MAX_VALUE},lat,lon,m,m));
 // Retain signed heights, inclusive boundary and triangle authority. The metric
 // is unused for real triangles; invalid unused analytic metadata stays irrelevant.
 equal('disk signed top',()=>diskTopElevation(disk,lat,lon,m,m),-2);
 equal('strip signed top',()=>stripTopElevation(strip,lat,lon,m,m),-2);
 equal('disk miss',()=>diskTopElevation(disk,farLat,farLon,m,m),null);
 equal('strip miss',()=>stripTopElevation(strip,farLat,farLon,m,m),null);
 equal('annular hole',()=>diskTopElevation({...disk,innerRadiusM:1},lat,lon,m,m),null);
 equal('zero-radius disk at center',()=>diskTopElevation({...disk,outerRadiusM:0},lat,lon,m,m),-2);
 equal('degenerate strip',()=>stripTopElevation({...strip,lat2:strip.lat1},lat,lon,m,m),null);
 const triangle=[[...p(-2,-2),3],[...p(2,-2),3],[...p(0,2),3]] as const;
 equal('triangle disk authority',()=>diskTopElevation({...disk,triangles:[triangle],elevM:NaN},lat,lon,NaN,NaN),3);
 equal('triangle strip authority',()=>stripTopElevation({...strip,triangles:[triangle],halfWidthM:NaN},lat,lon,NaN,NaN),3);
}
console.log('ANALYTIC_SURFACE_ADMISSION',JSON.stringify({checks,failures:failures.length,examples:failures.slice(0,12)}));
assert.deepEqual(failures,[],'Analytic surface queries must reject malformed used operands');

/**
 * File: src/planet/buildingInteriorGrade.ts — sampled terrain/floor reconciliation.
 * Purpose: prevent modest terrain penetration into a provisional floor when a
 * safe threshold and headroom can be retained; surface unresolved conflicts.
 * v0.1.24: optional caller-owned physical approach validator permits a dry
 * bounded adjustment up to .80 m only when the same doorway and ceiling fit.
 * No approval of a larger raise from direct threshold samples alone.
 * Layer L3 construction; owns no terrain or source data. Depends on three,
 * buildingInteriorShell.ts, buildingEntryPolicy.ts, ../constants.ts.
 * Consumer chunkBuildingBuilder.ts. Public resolveInteriorGrade.
 * Units east/up/south metres, WGS84 degrees, ASL. Deterministic sample callback.
 * Invariants: preserve original footprint, external total envelope and ceiling;
 * no terrain edits, wet-area fill, fabricated foundations or unsafe access.
 * A bounded sampled grid is not proof of every terrain triangle; larger conflicts
 * remain unresolved and retain prior shell until a measured reconstruction.
 * Tests tests/reality-first.ts, tests/coastal-building-ground.ts; owner issue #1.
 * Knowledge world-reconstruction.md; CHANGELOG.md v0.1.16-alpha.
 * Status experimental; independent live terrain/owner acceptance pending.
 */
import {ShapeUtils,Vector2} from 'three';
import {resolveGroundInterior} from './buildingEntryPolicy.ts';
import {createInteriorShell,type InteriorPoint,type InteriorShell} from './buildingInteriorShell.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';

type Result={shell:InteriorShell;note:string;sampleCount:number;wetCount:number;maxPenetrationM:number|null};
const CLEARANCE_M=.025,MAX_ADJUSTMENT_M=.25,MAX_CHECKED_ADJUSTMENT_M=.80;

/** Probe only points on/in the real polygon, including its concave boundaries.
 * Deduplicate at centimetre resolution. Bounded subdivision limits construction
 * work; the 8-step cap explicitly makes large triangles a coarse audit. */
export function resolveInteriorGrade(ring:readonly InteriorPoint[],shell:InteriorShell,
 sampleElevation:(lat:number,lon:number)=>number,
 hasPhysicalApproach?:(candidate:InteriorShell)=>boolean):Result{
 const triangles=ShapeUtils.triangulateShape(ring.map(p=>new Vector2(p.e,p.s)),[]);
 let highest=-Infinity,wetCount=0,invalidCount=0;
 const seen=new Set<string>();
 const sample=(e:number,z:number)=>{
  const key=Math.round(e*100)+','+Math.round(z*100);
  if(seen.has(key))return;
  seen.add(key);
  const asl=sampleElevation(shell.lat-z/shell.my,shell.lon+e/shell.mx);
  if(!Number.isFinite(asl)){invalidCount++;return;}
  if(asl<0)wetCount++;
  const local=asl-(e*e+z*z)/(2*WGS84_MEAN_RADIUS);
  highest=Math.max(highest,local);
 };
 // Barycentric grid remains inside every valid triangulated footprint.
 for(const [i,j,k] of triangles){
  const a=ring[i],b=ring[j],c=ring[k];
  const length=Math.max(Math.hypot(a.e-b.e,a.s-b.s),Math.hypot(a.e-c.e,a.s-c.s),Math.hypot(b.e-c.e,b.s-c.s));
  const n=Math.max(2,Math.min(8,Math.ceil(length/4)));
  for(let u=0;u<=n;u++)for(let v=0;v<=n-u;v++){
   const x=u/n,y=v/n;
   sample(a.e+(b.e-a.e)*x+(c.e-a.e)*y,a.s+(b.s-a.s)*x+(c.s-a.s)*y);
  }
 }
 const maxPenetrationM=Number.isFinite(highest)?Math.max(0,highest-shell.floorY):null;
 const base={shell,sampleCount:seen.size,wetCount,maxPenetrationM};
 const metrics=seen.size+' samples, '+wetCount+' wet';
 // Never use a terrain raise to conceal a hydrology or bad source problem.
 if(!triangles.length||invalidCount||wetCount||maxPenetrationM===null)
  return {...base,note:'floor grade unresolved ('+metrics+', '+invalidCount+' invalid)'};
 const delta=highest+CLEARANCE_M-shell.floorY;
 if(delta<=0)return {...base,note:'sampled floor grade clear ('+metrics+'; not surveyed)'};
 if(delta>(hasPhysicalApproach?MAX_CHECKED_ADJUSTMENT_M:MAX_ADJUSTMENT_M))
  return {...base,note:'floor grade conflict '+delta.toFixed(2)+' m; measured foundation/approach required ('+metrics+')'};
 // Preserve the ceiling and overall building dimensions; only raise the floor
 // if the same ordinary doorway remains reachable and headroom remains valid.
 const candidate=resolveGroundInterior({ring,edge:shell.entryEdge,floorY:shell.floorY+delta,
  ceilingY:shell.ceilingY,lat:shell.lat,lon:shell.lon,my:shell.my,mx:shell.mx,name:shell.name,
  doorWidth:shell.doorWidth,doorHeight:shell.doorHeight,sampleElevation});
 // Larger adjustments or non-flush thresholds require caller-owned physical
 // approach validation. Reuse the same opening/headroom contract and do not
 // change the external envelope. Never approve a merely decorative stair.
 if(delta<=MAX_ADJUSTMENT_M&&candidate.shell)return {...base,shell:candidate.shell,note:'sampled floor raised '+delta.toFixed(3)+' m; threshold/headroom checked ('+metrics+'; provisional)'};
 const raised=createInteriorShell(ring,shell.entryEdge,shell.floorY+delta,shell.ceilingY,
  shell.lat,shell.lon,shell.my,shell.mx,shell.name,shell.doorWidth,shell.doorHeight);
 if(raised&&hasPhysicalApproach?.(raised))return {...base,shell:raised,note:'sampled floor raised '+delta.toFixed(3)+' m; physical threshold approach checked ('+metrics+'; provisional)'};
 return {...base,note:'floor grade conflict; safe threshold/headroom unavailable ('+metrics+')'};
}

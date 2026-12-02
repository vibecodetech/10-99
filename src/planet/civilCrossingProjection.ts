/**
 * File: src/planet/civilCrossingProjection.ts — zebra and ladder paint on actual pavement.
 * L3 pure presentation geometry; depends on civilConstructionPlan.ts,
 * civilPathFootprint.ts, civilFootprintGeometry.ts,
 * civilCrossingSurfaceOwnership.ts. Consumer
 * civilCrossingMesh.ts; tests/civil-physical-footprints.ts, tests/native-crossing-ladder.ts.
 * Public projectCivilZebra, projectCivilCrossing, CivilRoadTriangle, CivilPaintTriangle.
 * Local east/up/south metres. Does not emit collision, a raised slab,
 * median opening, ramp or a road surface. Caller supplies only actual
 * ground pavement triangles, with explicit source-grade agreement.
 * Stripe width/gap, 0.15m ladder rails and 2mm visual lift are provisional presentation values,
 * not measurements. No paint for an unmarked, unknown or conflicting style.
 * Deterministic across input path subdivision. Explicit work budget.
 * Knowledge world-reconstruction.md. Status: staged, uncommitted.
 */
import type {CivilPathPlan} from './civilConstructionPlan.ts';
import {civilPathSlice} from './civilPathFootprint.ts';
import {civilArea,intersectCivilConvex,type CivilXZ} from './civilFootprintGeometry.ts';
import {paintPlaneHeight,visibleCrossingPieces} from './civilCrossingSurfaceOwnership.ts';
export type CivilPaintPoint=CivilXZ&{y:number};
export type CivilRoadTriangle=readonly [CivilPaintPoint,CivilPaintPoint,CivilPaintPoint];
export type CivilPaintTriangle=CivilRoadTriangle;
const BAR=.5,GAP=.5,LIFT=.002,EPS=1e-9;
const LADDER_EDGE_M=.15; // provisional paint finish, not survey
/** Build each finite stripe in global path station space, then intersect
 * it against actual ground road triangles. Islands and real openings
 * without pavement triangles receive no paint or synthetic support. */
export function projectCivilCrossing(path:CivilPathPlan,road:readonly CivilRoadTriangle[],gradeAgrees:(p:CivilPaintPoint)=>boolean):CivilPaintTriangle[]{
 if(path.role!=='crossing'||!(path.marking==='zebra'||path.marking==='ladder'))return [];
 const length=path.sections.at(-1)?.station??0;
 if(!Number.isFinite(length)||length<=0||length>250)throw Error('Invalid civil crossing path length '+path.id);
 const out:CivilPaintTriangle[]=[];
 let work=0;
 const charge=(n:number)=>{work+=n;if(work>2_000_000)throw Error('Civil crossing projection budget exceeded '+path.id);};
 // Ladder rails are continuous along the crossing direction, with
 // transverse bars between them. Nonoverlapping bands avoid z-fighting.
 const edge=path.marking==='ladder'?LADDER_EDGE_M/path.widthM:0;
 if(!Number.isFinite(edge)||edge>=.5)throw Error('Invalid ladder width '+path.id);
 const bands:[number,number,number,number][]=[];
 if(edge>0)bands.push([0,length,0,edge],[0,length,1-edge,1]);
 for(let start=0;start<length;start+=BAR+GAP)bands.push([start,Math.min(length,start+BAR),edge,1-edge]);
 for(const [start,end,left,right] of bands){
  for(const ring of civilPathSlice(path.sections,start,end,left,right)){
   const candidates:{ring:CivilXZ[];plane:CivilRoadTriangle}[]=[];
   for(const t of road){
    charge(1);
    if(!t.every(p=>[p.x,p.y,p.z].every(Number.isFinite)))throw Error('Invalid civil road triangle');
    if(Math.abs(civilArea(t))<=EPS)continue;
    const clip=intersectCivilConvex(ring,t);
    if(clip.length<3)continue;
    // Grade checks concern the finite intersection, not a remote triangle
    // endpoint. No painting on an unrelated elevated/underground surface.
    const points=clip.map(p=>({...p,y:paintPlaneHeight(t,p)}));
    if(!points.every(gradeAgrees))continue;
    candidates.push({ring:clip,plane:t});
   }
   // Resolve overlapping pavement planes at finite points, not by a
   // whole-road priority. Coplanar duplicate surfaces emit paint once.
   for(const {ring:visible,plane} of visibleCrossingPieces(candidates,charge)){
    const points=visible.map(p=>({...p,y:paintPlaneHeight(plane,p)}));
    if(civilArea(points)>0)points.reverse();
    for(let i=1;i+1<points.length;i++){
     const q=[points[0],points[i],points[i+1]] as const;
     if(civilArea(q)>=-EPS)continue;
     const lifted=q.map(p=>({x:Math.fround(p.x),y:Math.fround(p.y+LIFT),z:Math.fround(p.z)})) as unknown as CivilPaintTriangle;
     // A collapsed Float32 triangle must not enter the rendered buffer.
     if(civilArea(lifted)<-EPS)out.push(lifted);
    }
   }
  }
 }
 return out;
}

/** Backward-compatible zebra-only projection used by existing callers/tests. */
export function projectCivilZebra(path:CivilPathPlan,road:readonly CivilRoadTriangle[],gradeAgrees:(p:CivilPaintPoint)=>boolean):CivilPaintTriangle[]{
 return path.marking==='zebra'?projectCivilCrossing(path,road,gradeAgrees):[];
}

/**
 * File: src/planet/medianPolygonBudget.ts — bounded convex residual work.
 * L3 pure geometry, caller-owned temporary faces. Depends on
 * finitePolygonDifference.ts. Production consumer dividerAreaPlan.ts; historical
 * consumer medianPolygonMesh.ts. Tests divider-area-reconstruction.ts and
 * complex-divider-polygons.ts. Zero-area subjects never enter a bounds index.
 * Public PolygonBudgetExceeded, MedianPolygonBudget, boundedResidualFaces,
 * polygonBounds, BoundedPolygon. Local metres; deterministic; no IO/state.
 * Reject nonoverlapping AABBs before difference. Bound operations, faces and
 * vertices before appending; never return partial unchecked geometry on overflow.
 * Limits are engineering safety ceilings, not surveyed geometry constraints.
 * Knowledge core-dependencies.md/recording-audit-register.md; v0.1.92 candidate.
 */
import {cleanPolygonRing,signedPolygonArea,subtractConvexPolygon,type XZ} from './finitePolygonDifference.ts';
export class PolygonBudgetExceeded extends Error{
 constructor(){super('Complex divider polygon work budget exceeded');this.name='PolygonBudgetExceeded';}
}
type Bounds={minX:number;maxX:number;minZ:number;maxZ:number};
export type BoundedPolygon={ring:readonly XZ[];bounds:Bounds};
export function polygonBounds(ring:readonly XZ[]):Bounds{
 // Incremental extrema avoid large spread arguments.
 let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
 for(const p of ring){minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z);}
 return {minX,maxX,minZ,maxZ};
}
const intersects=(a:Bounds,b:Bounds)=>a.maxX>b.minX&&a.minX<b.maxX&&a.maxZ>b.minZ&&a.minZ<b.maxZ;
/** One budget per emitted layer, shared across every base triangle. */
export class MedianPolygonBudget{
 private work=0;private output=0;
 constructor(private readonly maxWork=2_000_000,private readonly maxOutput=12_000){}
 charge(n:number){this.work+=n;if(this.work>this.maxWork)throw new PolygonBudgetExceeded();}
 retain(n:number){this.output+=n;if(this.output>this.maxOutput)throw new PolygonBudgetExceeded();}
}
/** Every surviving face has been checked against every relevant obstacle. */
export function boundedResidualFaces(subject:readonly XZ[],obstacles:readonly BoundedPolygon[],budget:MedianPolygonBudget):XZ[][]{
 // A clipped material span can be empty or collapse to a line. Apply the
 // same numerical area contract as convex subtraction even without obstacles.
 const clean=cleanPolygonRing(subject);
 if(Math.abs(signedPolygonArea(clean))<=1e-9)return [];
 let pieces:BoundedPolygon[]=[{ring:clean,bounds:polygonBounds(clean)}];
 for(const obstacle of obstacles){
  if(!pieces.length)break;
  budget.charge(pieces.length);
  const next:BoundedPolygon[]=[];let vertices=0;
  for(const face of pieces){
   if(!intersects(face.bounds,obstacle.bounds)){next.push(face);vertices+=face.ring.length;}
   else{
    // Charge the actual clip-edge / face-vertex product before allocation.
    budget.charge(face.ring.length*obstacle.ring.length);
    for(const ring of subtractConvexPolygon(face.ring,obstacle.ring)){
     next.push({ring,bounds:polygonBounds(ring)});vertices+=ring.length;
    }
   }
   if(next.length>512||vertices>8192)throw new PolygonBudgetExceeded();
  }
  pieces=next;
 }
 const result=pieces.map(p=>[...p.ring]);
 budget.retain(result.reduce((s,p)=>s+p.length,0));
 return result;
}

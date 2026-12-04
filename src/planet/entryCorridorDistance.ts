/**
 * File: src/planet/entryCorridorDistance.ts — finite directional facade clearance.
 * Purpose: measure distance from a protected road capsule centerline to the
 * swept, rectangular entry footprint in its own along/outward metre chart.
 * Responsibilities: exact finite segment/rectangle distance and conservative
 * first-contact depth. Non-responsibilities: road width resolution, indexing,
 * terrain, sidewalk elevation/support, source mutation, mesh or player state.
 * Layer L3 pure construction math; caller owns inputs; no dependencies or IO.
 * Consumers: src/planet/buildingRoadClearance.ts; tests/building-facade-directional-clearance.ts.
 * Public: EntryCorridorSegment, corridorDistanceSquared, safeEntryCorridorDepth.
 * Units: metres, squared metres; normalized entry chart with wall at out=0.
 * Invariant: the swept rectangle grows monotonically with depth; returned run
 * is on the safe side of capsule contact, to within 0.1 micrometres for 2 m.
 * Deterministic; no geographic rules. Invalid/non-finite inputs throw; this is
 * finite geometric clearance against estimated source widths, not a survey or
 * complete rendered corridor ownership/grade check.
 * Knowledge: .aistudio/knowledge/project_engineering_reference/artifacts/consolidated-repair-working.md;
 * CHANGELOG.md. R40 candidate; pure geometry regression required.
 */
export type EntryCorridorSegment={ax:number;ay:number;bx:number;by:number};

/** Squared distance from a point to a finite segment (including point segments). */
function pointSegmentSquared(x:number,y:number,s:EntryCorridorSegment):number{
 const dx=s.bx-s.ax,dy=s.by-s.ay,l2=dx*dx+dy*dy;
 if(!Number.isFinite(l2))throw Error('Unrepresentable entry corridor segment');
 const t=l2===0?0:Math.max(0,Math.min(1,((x-s.ax)*dx+(y-s.ay)*dy)/l2));
 return (x-s.ax-t*dx)**2+(y-s.ay-t*dy)**2;
}

/** Clip the segment parametrically against the closed rectangle slabs. */
function intersects(s:EntryCorridorSegment,half:number,depth:number):boolean{
 let lo=0,hi=1;
 for(const [origin,delta,min,max] of [[s.ax,s.bx-s.ax,-half,half],[s.ay,s.by-s.ay,0,depth]]){
  // A parallel segment is either in this slab or wholly outside it.
  if(delta===0){if(origin<min||origin>max)return false;continue;}
  const a=(min-origin)/delta,b=(max-origin)/delta;
  lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
  if(lo>hi)return false;
 }
 return true;
}

/** For disjoint convex segment/rectangle pairs the minimum is attained by
 * an endpoint against the rectangle or a rectangle corner against the segment.
 * This includes a zero-depth wall interval and zero-length source segment. */
export function corridorDistanceSquared(s:EntryCorridorSegment,half:number,depth:number):number{
 if(![s.ax,s.ay,s.bx,s.by,half,depth].every(Number.isFinite)||half<0||depth<0)
  throw Error('Invalid finite entry corridor');
 if(intersects(s,half,depth))return 0;
 const rect=(x:number,y:number)=>Math.max(-half-x,0,x-half)**2+Math.max(-y,0,y-depth)**2;
 let min=Math.min(rect(s.ax,s.ay),rect(s.bx,s.by));
 for(const x of [-half,half])for(const y of [0,depth])min=Math.min(min,pointSegmentSquared(x,y,s));
 if(!Number.isFinite(min))throw Error('Unrepresentable entry corridor distance');
 return min;
}

/** Return the greatest safe run up to maxDepth. Do not grant clearance at
 * tangent contact: a conservative lower bracket retains the source margin. */
export function safeEntryCorridorDepth(s:EntryCorridorSegment,half:number,radius:number,maxDepth:number):number{
 if(!Number.isFinite(radius)||radius<0||!Number.isFinite(maxDepth)||maxDepth<0)throw Error('Invalid protected corridor radius/depth');
 const threshold=radius*radius;
 if(!Number.isFinite(threshold))throw Error('Unrepresentable protected corridor radius');
 // The no-contact fast path handles most nearby indexed roads in one query.
 if(corridorDistanceSquared(s,half,maxDepth)>threshold)return maxDepth;
 if(corridorDistanceSquared(s,half,0)<=threshold)return 0;
 let lo=0,hi=maxDepth;
 // Fixed count gives deterministic bounded work; 26 steps are <3e-8 m at 2 m.
 for(let i=0;i<26;i++){
  const mid=(lo+hi)/2;
  if(corridorDistanceSquared(s,half,mid)>threshold)lo=mid;else hi=mid;
 }
 return lo;
}

/**
 * File: src/planet/civilFootprintGeometry.ts — finite native civil footprints.
 * L3 construction math; owns transient local rings and triangles, no source,
 * elevation, material, rendering, persistence, network or runtime state.
 * Depends on no modules. Consumers civilConstructionPlan.ts,
 * civilCrossingProjection.ts, dividerPhysicalExclusions.ts and
 * measuredPavementGeometry.ts, buildingGradeSampling.ts;
 * tests/civil-physical-footprints.ts, tests/building-compound-grade.ts.
 * Generic triangulation retains original vertex objects, including grade.
 * Public CivilXZ, CivilTriangle, civilArea, triangulateCivilRing,
 * intersectCivilConvex. East/south metres; negative winding is upward.
 * Deterministic. Closed simple rings retain their concavity; self-touching,
 * self-intersecting, degenerate or over-budget boundaries fail explicitly.
 * Convex intersection has no geometric expansion. No inferred holes or
 * multipolygon assembly. 1e-9 m² is a numerical, not geographic, tolerance.
 * Knowledge world-reconstruction.md and continuation.md. Staged, uncommitted.
 */
export type CivilXZ = {x:number;z:number};
export type CivilTriangle = readonly [CivilXZ,CivilXZ,CivilXZ];
const EPS=1e-9, MAX_VERTICES=2048;
const cross=(a:CivilXZ,b:CivilXZ,p:CivilXZ)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
const same=(a:CivilXZ,b:CivilXZ)=>a.x===b.x&&a.z===b.z;

/** Relative coordinates avoid area cancellation at a distant local origin. */
export function civilArea(ring:readonly CivilXZ[]):number{
 let sum=0;
 for(let i=1;i+1<ring.length;i++)sum+=cross(ring[0],ring[i],ring[i+1]);
 return sum/2;
}

/** Consecutive exact duplicate vertices are not physical edges. */
function clean<P extends CivilXZ>(ring:readonly P[]):P[]{
 if(ring.length>MAX_VERTICES+1)throw Error('Civil polygon vertex budget exceeded');
 const out:P[]=[];
 for(const p of ring){
  if(!Number.isFinite(p.x)||!Number.isFinite(p.z))throw RangeError('Nonfinite civil footprint');
  if(!out.length||!same(out[out.length-1],p))out.push(p);
 }
 if(out.length>1&&same(out[0],out[out.length-1]))out.pop();
 return out;
}

/** Inclusive finite segment intersection rejects crossing and touching
 * non-adjacent boundary edges, rather than accepting invalid polygon area. */
function segmentsMeet(a:CivilXZ,b:CivilXZ,c:CivilXZ,d:CivilXZ):boolean{
 const on=(u:CivilXZ,v:CivilXZ,p:CivilXZ)=>cross(u,v,p)===0&&
  p.x>=Math.min(u.x,v.x)&&p.x<=Math.max(u.x,v.x)&&p.z>=Math.min(u.z,v.z)&&p.z<=Math.max(u.z,v.z);
 const ab1=cross(a,b,c),ab2=cross(a,b,d),cd1=cross(c,d,a),cd2=cross(c,d,b);
 return (ab1>0&&ab2<0||ab1<0&&ab2>0)&&(cd1>0&&cd2<0||cd1<0&&cd2>0)||
  on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
}

/** Only redundant collinear vertices on the same finite edge may be removed.
 * A reversing or overlapping boundary is malformed, not simplifiable. */
function simpleRing<P extends CivilXZ>(input:readonly P[]):P[]{
 const ring=clean(input);
 if(ring.length<3)throw Error('Degenerate civil polygon');
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length];
  for(let j=i+2;j<ring.length;j++){
   if(i===0&&j===ring.length-1)continue;
   if(segmentsMeet(a,b,ring[j],ring[(j+1)%ring.length]))throw Error('Self-intersecting or self-touching civil polygon');
  }
 }
 let changed=true;
 while(changed&&ring.length>3){
  changed=false;
  for(let i=0;i<ring.length;i++){
   const a=ring[(i+ring.length-1)%ring.length],b=ring[i],c=ring[(i+1)%ring.length];
   if(cross(a,b,c)!==0)continue;
   if((b.x-a.x)*(c.x-b.x)+(b.z-a.z)*(c.z-b.z)<0)throw Error('Reversing civil boundary');
   ring.splice(i,1);changed=true;break;
  }
 }
 if(Math.abs(civilArea(ring))<=EPS)throw Error('Degenerate civil polygon area');
 return civilArea(ring)<0?ring:ring.reverse();
}

/** Ear clipping on the original simple boundary, never its convex hull.
 * Reject an untriangulable polygon and verify independent area conservation. */
export function triangulateCivilRing<P extends CivilXZ>(input:readonly P[]):(readonly [P,P,P])[]{
 const ring=simpleRing(input),remaining=[...ring],out:(readonly [P,P,P])[]=[];
 let work=0;
 while(remaining.length>3){
  let found=false;
  for(let i=0;i<remaining.length;i++){
   const a=remaining[(i+remaining.length-1)%remaining.length],b=remaining[i],c=remaining[(i+1)%remaining.length];
   if(cross(a,b,c)>=-EPS)continue;
   work+=remaining.length;if(work>8_000_000)throw Error('Civil triangulation work budget exceeded');
   // A point on the candidate diagonal also blocks that ear; preserve seams.
   if(remaining.some(p=>p!==a&&p!==b&&p!==c&&cross(a,b,p)<=EPS&&cross(b,c,p)<=EPS&&cross(c,a,p)<=EPS))continue;
   // A nearly collinear final triple is avoidable when another valid ear
   // leaves a finite final triangle. Keep original vertices and try it.
   if(remaining.length===4&&civilArea(remaining.filter(p=>p!==b))>=-EPS)continue;
   out.push([a,b,c]);remaining.splice(i,1);found=true;break;
  }
  if(!found)throw Error('Untriangulable civil polygon');
 }
 const last=[remaining[0],remaining[1],remaining[2]] as const;
 if(civilArea(last)>=-EPS)throw Error('Degenerate final civil triangle');
 out.push(last);
 const expected=Math.abs(civilArea(ring)),actual=out.reduce((sum,t)=>sum-civilArea(t),0);
 if(Math.abs(actual-expected)>Math.max(EPS,expected*1e-10))throw Error('Civil polygon area conservation failure');
 return out;
}

/** Intersection of a convex subject and convex clip, preserving exact
 * finite boundaries. Boundary-only contact does not create positive area. */
export function intersectCivilConvex(subject:readonly CivilXZ[],clip:readonly CivilXZ[]):CivilXZ[]{
 let out=clean(subject);
 const edges=clean(clip),sign=Math.sign(civilArea(edges));
 if(!sign||Math.abs(civilArea(edges))<=EPS||Math.abs(civilArea(out))<=EPS)return [];
 // This operation is intentionally convex-only; concave areas are first
 // triangulated. Reject misuse instead of quietly clipping the wrong region.
 for(let i=0;i<edges.length;i++)if(sign*cross(edges[i],edges[(i+1)%edges.length],edges[(i+2)%edges.length])< -EPS)
  throw Error('Nonconvex civil clip');
 for(let i=0;i<edges.length&&out.length;i++){
  const a=edges[i],b=edges[(i+1)%edges.length],next:CivilXZ[]=[];
  let p=out[out.length-1],dp=sign*cross(a,b,p);
  for(const q of out){
   const dq=sign*cross(a,b,q);
   if((dp>=0)!==(dq>=0)){const t=dp/(dp-dq);next.push({x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t});}
   if(dq>=0)next.push(q);
   p=q;dp=dq;
  }
  out=clean(next);
 }
 return Math.abs(civilArea(out))>EPS?out:[];
}

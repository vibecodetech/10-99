/**
 * File: src/planet/terrainConstraintIntersection.ts — finite constraint edge tests.
 * L3 numeric geometry; no state, source queries, renderer or collision ownership.
 * Depends on no runtime modules. Consumer canalTerrainGrade.ts; tests/terrain-feature-refinement.ts.
 * Public: triangleTouchesRingBoundary; east/south metre coordinates, inclusive contact.
 * Deterministic bounded edge tests; nonfinite or degenerate triangles reject.
 * No polygon clipping, elevation inference or proof of GPU coverage. Assumes a simple
 * finite ring produced by canalMaskSections.ts. R236 implemented; r236-audit.md.
 * R237 integration and dependencies in artifacts/r237-audit.md and CHANGELOG.md.
 */
export type ConstraintPoint=readonly [number,number];
export type ConstraintTriangle=readonly [ConstraintPoint,ConstraintPoint,ConstraintPoint];
const EPS=1e-9;
/** Signed double-area in square metres; use translated differences for stability. */
function orient(a:ConstraintPoint,b:ConstraintPoint,c:ConstraintPoint):number{
 return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
}
/** An inclusive bounded triangle test works for either winding. */
function inside(p:ConstraintPoint,t:ConstraintTriangle):boolean{
 const a=orient(t[0],t[1],p),b=orient(t[1],t[2],p),c=orient(t[2],t[0],p);
 return (a>=-EPS&&b>=-EPS&&c>=-EPS)||(a<=EPS&&b<=EPS&&c<=EPS);
}
/** Finite segment intersection: reject disjoint bounding boxes before signs,
 * otherwise collinear but separated edges would be false positives. */
function crosses(a:ConstraintPoint,b:ConstraintPoint,c:ConstraintPoint,d:ConstraintPoint):boolean{
 for(const axis of [0,1] as const){
  if(Math.max(a[axis],b[axis])+EPS<Math.min(c[axis],d[axis])||
     Math.max(c[axis],d[axis])+EPS<Math.min(a[axis],b[axis]))return false;
 }
 const p=orient(a,b,c),q=orient(a,b,d),r=orient(c,d,a),s=orient(c,d,b);
 const straddles=(x:number,y:number)=>(x<=EPS&&y>=-EPS)||(y<=EPS&&x>=-EPS);
 return straddles(p,q)&&straddles(r,s);
}
/** Detect a ring edge passing through a triangle, including a feature entirely
 * between original vertices. A triangle wholly inside a wide ring needs no
 * refinement merely because its interior is covered by the mask. */
export function triangleTouchesRingBoundary(t:ConstraintTriangle,ring:readonly ConstraintPoint[]):boolean{
 if(!t.every(p=>p.every(Number.isFinite))||Math.abs(orient(...t))<=EPS||ring.length<3||!ring.every(p=>p.every(Number.isFinite)))
  throw new RangeError('Invalid terrain constraint geometry');
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length];
  if(inside(a,t)||inside(b,t))return true;
  for(let j=0;j<3;j++)if(crosses(a,b,t[j],t[(j+1)%3]))return true;
 }
 return false;
}

/**
 * File src/planet/deckGradeClip.ts — finite vehicular deck ownership.
 * L3 construction. Owns one transient triangle index per road build.
 * Depends on ../constants.ts, finiteBoundsIndex.ts, medianPolygonBudget.ts,
 * finitePolygonDifference.ts, roadSurfaceTriangles.ts, worldCollisionSystem.ts.
 * Consumer chunkRoadBuilder.ts via civilPavementClip.ts. Export createDeckGradeClip.
 * Inputs WGS84 degrees and ASL, output convex local east/south metre blockers.
 * Deterministic, read-only. No survey, source relocation, IO or player state.
 * Keep distinct upper levels. Requires a resident deck record, including scratch reservations.
 * Invalid metrics or planes throw. Degenerate projected faces cannot cover area.
 * Tests tests/deck-grade-clip.ts and tests/city-landing-smoke.ts.
 * Implemented R230. ADR in r230-audit.md, CHANGELOG.md.
 */
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import {FiniteBoundsIndex} from './finiteBoundsIndex.ts';
import {polygonBounds,type BoundedPolygon} from './medianPolygonBudget.ts';
import {signedPolygonArea} from './finitePolygonDifference.ts';
import type {RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';
import type {SurfaceStripCollider} from './worldCollisionSystem.ts';

type Vertex=P & {delta:number};
type Face=readonly [P,P,P];
// Intersect with a signed half-space of the approach plane. Both cuts are
// linear on a deck triangle, including where only part of a ramp meets grade.
function trim(poly:Vertex[],sign:number):Vertex[]{
 const result:Vertex[]=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length];
  const u=.35-sign*a.delta,v=.35-sign*b.delta;
  if(u>=0)result.push(a);
  // Opposite classifications guarantee a nonzero denominator.
  if((u>=0)!==(v>=0)){
   const t=u/(u-v);
   result.push({x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z),y:a.y+t*(b.y-a.y),delta:sign*.35});
  }
 }
 return result;
}

/** Snapshot only real deck support before ordinary surface construction. */
export function createDeckGradeClip(strips:readonly SurfaceStripCollider[],lat:number,lon:number,my:number,mx:number){
 if(![lat,lon,my,mx].every(Number.isFinite)||my<=0||mx<=0)throw Error('Invalid deck chart');
 const entries:Array<BoundedPolygon['bounds'] & {points:P[]}>=[];
 for(const s of strips){
  // Overpasses and raised walks have independent vertical ownership.
  if(s.kind!=='bridge')continue;
  for(const tri of s.triangles??[]){
   // Invert the local tangent chart used by the renderer.
   const points=tri.map(([a,b,h])=>{
    const x=(b-lon)*mx,z=(lat-a)*my,y=h-(x*x+z*z)/(2*WGS84_MEAN_RADIUS);
    if(![x,y,z].every(Number.isFinite))throw Error('Invalid deck support');
    return {x,y,z};
   });
   if(Math.abs(signedPolygonArea(points))>1e-9)entries.push({...polygonBounds(points),points});
  }
 }
 // Skip the extra query entirely on cells with no vehicular bridge.
 if(!entries.length)return undefined;
 const index=new FiniteBoundsIndex(entries);
 return (face:Face):BoundedPolygon[]=>{
  const [a,b,c]=face,det=2*signedPolygonArea(face);
  if(!Number.isFinite(det)||Math.abs(det)<=2e-9)throw Error('Invalid approach plane');
  // Solve height gradients separately for each original diagonal half.
  const gx=((b.y-a.y)*(c.z-a.z)-(c.y-a.y)*(b.z-a.z))/det;
  const gz=((b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y))/det;
  const out:BoundedPolygon[]=[];
  for(const {points} of index.query(polygonBounds(face))){
   // WGS84 round trips can split a shared diagonal by nanometres.
   // Snap only matching horizontal vertices within 0.1 micrometre. Keep
   // the measured vertical separation for the actual grade decision.
   const relative=points.map(p=>{
    const {x,z}=face.find(v=>Math.hypot(v.x-p.x,v.z-p.z)<1e-7)??p;
    return {x,z,y:p.y,delta:p.y-a.y-gx*(x-a.x)-gz*(z-a.z)};
   });
   const ring=trim(trim(relative,1),-1);
   if(ring.length>=3&&Math.abs(signedPolygonArea(ring))>1e-9)out.push({ring,bounds:polygonBounds(ring)});
  }
  return out;
 };
}

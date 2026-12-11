/**
 * File: src/planet/pedestrianDeckSupport.ts — interpolate actual deck triangles.
 * L3 pure collision query; caller owns immutable geographic triangles.
 * Consumers: worldCollisionSystem.ts, buildingRoofSupport.ts, buildingSlabCollision.ts.
 * Public DeckVertex, DeckTriangle, SurfaceElevationSelection, eligibleSurfaceElevation,
 * deckTriangleElevation, requireValidSelection. Deterministic, no IO.
 * v0.1.93: scale-relative determinant error bound rather than fixed degree²
 * area rejection; small representable polygon triangles retain support.
 * Tests complex-divider-polygons.ts and civil-corridor-integration.ts.
 * Status: R171 scoped candidate; full application and owner gates open.
 * Responsibilities: pure barycentric point-in-triangle and elevation query.
 * R166: apply caller-owned vertical interval before min/max selection so a
 * triangle collection is equivalent to separate single-top colliders.
 * Also surfaceTopElevation.ts; complete consumer map: artifacts/generated-file-map.md.
 * R168: explicit finite ordered selection bounds; omitted bounds alone are unbounded.
 * Validate once before traversing even an empty triangle collection.
 * Tests: tests/layered-surface-support.ts; artifacts/r166-layered-support-audit.md, r168-vertical-query-audit.md.
 * Non-responsibilities: mesh generation, registration or terrain sampling.
 * Depends on collisionQueryInput.ts; units: degrees for coordinates and metres ASL.
 * Invariants: bounded barycentric edge tolerance; singular triangles skipped; invalid intervals throw.
 * R171: canonical coordinate admission before traversal; export interval guard
 * for scalar top consumers. Tests: tests/direct-physical-query-admission.ts;
 * artifacts/r171-direct-query-audit.md, r171-dependency-delta.md; CHANGELOG.md pending R175.
 * Limitations: local geographical interpolation, no ceiling or volumetric collision.
 */
import {requireCollisionPosition} from './collisionQueryInput.ts';

export type DeckVertex=readonly [lat:number,lon:number,elev:number];
export type DeckTriangle=readonly [DeckVertex,DeckVertex,DeckVertex];
/** Caller-owned inclusive vertical interval; omitted bounds are unbounded.
 * An optional pure predicate preserves the caller's physical interval arithmetic.
 * Explicit bounds are finite and ordered; highest is the default for spawn/diagnostic/volume. */
export type SurfaceElevationSelection=Readonly<{minElevM?:number;maxElevM?:number;lowest?:boolean;accept?:(elevM:number)=>boolean}>;

/** Reject malformed caller intervals rather than treating NaN as unbounded. */
export function requireValidSelection(selection?:SurfaceElevationSelection):void{
 if(!selection)return;
 const {minElevM,maxElevM}=selection;
 if((minElevM!==undefined&&!Number.isFinite(minElevM))||
  (maxElevM!==undefined&&!Number.isFinite(maxElevM))||
  (minElevM!==undefined&&maxElevM!==undefined&&minElevM>maxElevM))
  throw new RangeError('Invalid physical top selection interval');
}

/** Evaluate an already admitted interval; avoid repeating validation per face. */
function selectElevation(elev:number,selection?:SurfaceElevationSelection):number|null{
 if(!Number.isFinite(elev))throw new RangeError('Invalid physical top elevation');
 return elev<(selection?.minElevM??-Infinity)||elev>(selection?.maxElevM??Infinity)||
  (selection?.accept&&!selection.accept(elev))?null:elev;
}

/** Apply the same vertical eligibility to analytic and triangle-backed tops. */
export function eligibleSurfaceElevation(elev:number,selection?:SurfaceElevationSelection):number|null{
 requireValidSelection(selection);
 return selectElevation(elev,selection);
}

export function deckTriangleElevation(triangles:readonly DeckTriangle[],lat:number,lon:number,selection?:SurfaceElevationSelection):number|null{
 // Direct callers must obey the registry contract even without triangles.
 requireCollisionPosition(lat,lon);
 requireValidSelection(selection);
 let best:number|null=null;
 for(const [a,b,c] of triangles){
  // Subtract origin before multiplying to avoid cancellation at longitude ~ -88 degrees.
  const ax=a[1]-lon,ay=a[0]-lat,bx=b[1]-lon,by=b[0]-lat,cx=c[1]-lon,cy=c[0]-lat;
  // Reject only a numerically singular determinant, not an arbitrary
  // physical area expressed in degrees squared. Small but well-conditioned
  // clipped triangles must remain traversable if their mesh is visible.
  const left=(bx-ax)*(cy-ay),right=(by-ay)*(cx-ax),det=left-right;
  if(!Number.isFinite(det)||Math.abs(det)<=8*Number.EPSILON*(Math.abs(left)+Math.abs(right)))continue;
  const u=(-ax*(cy-ay)+ay*(cx-ax))/det,v=((bx-ax)*(-ay)+(by-ay)*ax)/det;
  if(u < -1e-7 || v < -1e-7 || u+v > 1+1e-7)continue;
  const y=a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);
  // Reject ineligible tops before reducing the collection. A higher slab
  // cannot hide a reachable lower face, and seating may request the lowest.
  if(selectElevation(y,selection)===null)continue;
  if(best===null||(selection?.lowest?y<best:y>best))best=y;
 }
 return best;
}

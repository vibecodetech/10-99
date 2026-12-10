/**
 * File: src/planet/sweptBarrierContact.ts — bounded capsule sweep contact.
 * Purpose: recover finite capsule side/cap intersections missed by centerline
 * crossing and destination overlap.
 * Responsibilities: earliest entering intersection with either side or rounded cap;
 * return the actual contact normal and a separate conservative correction.
 * Non-responsibilities: vertical admission, index lookup, centerline contact,
 * initial penetration, velocity integration, sliding or general 3D CCD.
 * L3 pure math, no ownership of mutable state or IO. Depends on no modules.
 * Consumers: finiteBarrierContact.ts, gradedBarrierContact.ts; public
 * sweepBarrierContact and sweepPointBarrierContact (only height-clipped points).
 * Units: local east/north metres relative to requested destination. Finite
 * inputs are validated by caller. Start inside the capsule is not re-swept.
 * Invariants: finite offset sides and semicircular caps, no infinite extension, stop just
 * outside the first entering boundary; tangent/retreat motion remains eligible.
 * Failure: null for no entering contact or numerical degeneracy. Deterministic.
 * Limits: caller's fixed-step sweep policy, constant query altitude; not
 * complete multi-obstacle time-of-impact or polar/antimeridian physics.
 * R44: expose normalized entry time for global first-contact arbitration.
 * Tests: tests/ordered-barrier-entry.ts, tests/finite-barrier-sweep.ts, finite-short-barrier-contact.ts,
 * graded-barrier-sweep.ts. R43 shares the cap calculation for exact height tangencies.
 * Knowledge: consolidated-repair-working.md, geodesy-physics.md; CHANGELOG.md.
 * Status: R44 candidate; actual registry regressions pass under local TS adapter,
 * pinned toolchain and browser/performance acceptance pending.
 */
export interface CapsuleSweepContact {
  nx:number;ny:number;push:number;t:number;
  correctionX:number;correctionY:number;fraction:number;
}

/** First entering root against a circle; callers decide whether a finite
 * segment's semicircle owns this root. A tangent or retreat is not entry. */
function circleEntry(ex:number,ey:number,fromX:number,fromY:number,clear:number){
 const vx=-fromX,vy=-fromY,speedSq=vx*vx+vy*vy;
 if(clear<=0||speedSq<=1e-12)return null;
 const sx=fromX-ex,sy=fromY-ey;
 const dot=sx*vx+sy*vy,c=sx*sx+sy*sy-clear*clear;
 const discriminant=dot*dot-speedSq*c;
 if(c<0||dot>=0||discriminant<=0)return null;
 const f=(-dot-Math.sqrt(discriminant))/speedSq;
 if(f<0||f>1)return null;
 const hx=fromX+vx*f,hy=fromY+vy*f;
 return {f,hx,hy,nx:(hx-ex)/clear,ny:(hy-ey)/clear};
}

/** An original nondegenerate graded wall may be admitted at exactly one
 * station. Its horizontal contact is a point/circle, not an invented segment.
 * Do not use this for degenerate source barriers. */
export function sweepPointBarrierContact(x:number,y:number,fromX:number,fromY:number,clear:number):CapsuleSweepContact|null{
 const hit=circleEntry(x,y,fromX,fromY,clear);
 if(!hit)return null;
 const {hx,hy,nx,ny}=hit,correctionX=hx+nx*.015,correctionY=hy+ny*.015;
 return {nx,ny,push:Math.hypot(correctionX,correctionY),t:0,correctionX,correctionY,fraction:hit.f};
}

/** Clip motion from the supplied source to origin at the first capsule entry. */
export function sweepBarrierContact(ax:number,ay:number,bx:number,by:number,
  fromX:number,fromY:number,clear:number):CapsuleSweepContact|null {
  const dx=bx-ax,dy=by-ay,lenSq=dx*dx+dy*dy;
  const vx=-fromX,vy=-fromY,speedSq=vx*vx+vy*vy;
  if(clear<=0||lenSq<=1e-12||speedSq<=1e-12)return null;
  // Preserve escape from initial overlap: the existing destination-based
  // depenetration handles that case, not a newly fabricated sweep obstacle.
  const startT=Math.max(0,Math.min(1,((fromX-ax)*dx+(fromY-ay)*dy)/lenSq));
  if(Math.hypot(fromX-ax-startT*dx,fromY-ay-startT*dy)<clear)return null;
  let earliest=Infinity,result:CapsuleSweepContact|null=null;
  // Intersect the two finite offset side segments. A side-entry followed by
  // a cap exit can miss both centerline intersection and destination overlap.
  const len=Math.sqrt(lenSq),ux=dx/len,uy=dy/len;
  const nxSide=-uy,nySide=ux;
  const initial=(fromX-ax)*nxSide+(fromY-ay)*nySide;
  const velocity=vx*nxSide+vy*nySide;
  for(const sign of [-1,1] as const){
    if(velocity*sign>=0)continue;
    const f=(sign*clear-initial)/velocity;
    if(f<0||f>1||f>=earliest)continue;
    const hx=fromX+vx*f,hy=fromY+vy*f;
    const along=((hx-ax)*ux+(hy-ay)*uy)/len;
    if(along<0||along>1)continue;
    const nx=nxSide*sign,ny=nySide*sign;
    const correctionX=hx+nx*.015,correctionY=hy+ny*.015;
    earliest=f;result={nx,ny,push:Math.hypot(correctionX,correctionY),t:along,correctionX,correctionY,fraction:f};
  }
  for(const [ex,ey,t] of [[ax,ay,0],[bx,by,1]] as const){
    // Share the exact circle-entry equation with height-clipped points.
    const hit=circleEntry(ex,ey,fromX,fromY,clear);
    if(!hit||hit.f>=earliest)continue;
    const {f,hx,hy,nx,ny}=hit;
    // The semicircular cap owns only the region beyond its finite endpoint.
    const along=((hx-ax)*dx+(hy-ay)*dy)/lenSq;
    if((t===0&&along>1e-9)||(t===1&&along<1-1e-9))continue;
    // Correction and normal differ at a grazing cap. Preserve the radial
    // normal for velocity resolution, stop this step at the entry point.
    const correctionX=hx+nx*.015,correctionY=hy+ny*.015;
    earliest=f;
    result={nx,ny,push:Math.hypot(correctionX,correctionY),t,correctionX,correctionY,fraction:f};
  }
  return result;
}

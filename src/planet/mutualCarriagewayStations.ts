/**
 * File: src/planet/mutualCarriagewayStations.ts — common reciprocal station coverage.
 * Purpose/responsibilities: intersect two already admitted directed source
 * chord windows in one symmetric local bisector chart, returning only the
 * corresponding finite station intervals on both original chords.
 * Layer: L3 pure metric source evidence; immutable transient values, no IO.
 * Depends on: no runtime modules. Consumer: pairedCarriagewayDimensions.ts.
 * Public: directedCarriagewayStationWitness, intersectReciprocalStations,
 * StationChord, StationWindow, StationWitnessChord.
 * Units: east/south metres; source station in metres; unit chord tangents.
 * Contracts: nondegenerate finite chords, unit tangents, each ordered window
 * inside its chord. Opposing/parallel direction sign is immaterial. Never
 * extrapolate a chord, increase its witness length or move a source point.
 * Deterministic: common bisector of unoriented tangents; one origin per pair.
 * Null means no shared positive interval of at least 5cm on both chords.
 * Invalid input or ill-conditioned projection throws. No lane/grade/identity
 * inference, survey, physical surface clipping, persistence, or mesh ownership.
 * The common chart is a conservative evidence model, not surveyed stations.
 * Tests: tests/reciprocal-station-coverage.ts, tests/narrow-mutual-stations.ts
 * via tests/road-width-defaults.ts.
 * Knowledge consolidated-repair-working.md/core-dependencies.md; CHANGELOG.
 * Status: uncommitted Milestone 1 candidate; full integration not verified.
 */
export type StationChord=Readonly<{
 a:Readonly<{x:number;z:number}>;ux:number;uz:number;len:number;station:number;
}>;
export type StationWindow=[number,number];
export type StationWitnessChord=StationChord&Readonly<{b:Readonly<{x:number;z:number}>}>;
const EPS=1e-8,MIN_SPAN=.05;

/** Validate the existing directed window without expanding it. */
function validate(c:StationChord,w:StationWindow):void{
 if(![c.a.x,c.a.z,c.ux,c.uz,c.len,c.station,...w].every(Number.isFinite)||
  c.len<=0||Math.abs(Math.hypot(c.ux,c.uz)-1)>EPS||
  w[0]<c.station-EPS||w[1]>c.station+c.len+EPS||w[1]<w[0])
  throw RangeError('Invalid reciprocal station chord/window');
}

/** Compute a directed finite witness using the original 3–18m separation
 * band and 5cm minimum. The caller owns identity and direction admission.
 * A witness alone does not certify common coverage: intersect its reverse. */
export function directedCarriagewayStationWitness(a:StationWitnessChord,b:StationWitnessChord):{span:StationWindow;side:number}|null{
 const along=(p:StationChord['a'])=>(p.x-a.a.x)*a.ux+(p.z-a.a.z)*a.uz;
 const lateral=(p:StationChord['a'])=>-(p.x-a.a.x)*a.uz+(p.z-a.a.z)*a.ux;
 const u=along(b.a),v=along(b.b),lo=Math.max(0,Math.min(u,v)),hi=Math.min(a.len,Math.max(u,v));
 if(hi-lo<MIN_SPAN||Math.abs(v-u)<MIN_SPAN)return null;
 // Both finite overlap endpoints must preserve lateral order and the
 // existing separation band; no extrapolation or desired median width.
 const at=(s:number)=>lateral(b.a)+(lateral(b.b)-lateral(b.a))*(s-u)/(v-u);
 const l=at(lo),h=at(hi);
 if(![lo,hi,l,h].every(Number.isFinite))throw RangeError('Invalid directed carriageway station witness');
 if(l*h<=0||Math.min(Math.abs(l),Math.abs(h))<3||Math.max(Math.abs(l),Math.abs(h))>18)return null;
 return {span:[a.station+lo,a.station+hi],side:Math.sign(l)};
}

/** Intersect both witnesses in a shared metric chart. Different directional
 * perpendicular projections do not by themselves establish mutual length.
 * Return both original station intervals, not a transferred source length. */
export function intersectReciprocalStations(a:StationChord,aw:StationWindow,b:StationChord,bw:StationWindow):[StationWindow,StationWindow]|null{
 validate(a,aw);validate(b,bw);
 // Align the second tangent without assuming its source digitization matches
 // traffic direction. Use a pair-local origin for stable metre arithmetic.
 const sign=a.ux*b.ux+a.uz*b.uz<0?-1:1;
 const x=a.ux+sign*b.ux,z=a.uz+sign*b.uz,n=Math.hypot(x,z);
 if(n<=EPS)throw Error('Degenerate reciprocal station chart');
 const ux=x/n,uz=z/n;
 const chart=(c:StationChord,w:StationWindow)=>{
  const origin=(c.a.x-a.a.x)*ux+(c.a.z-a.a.z)*uz;
  const slope=c.ux*ux+c.uz*uz;
  if(Math.abs(slope)<=EPS)throw Error('Degenerate reciprocal station projection');
  // Only project the accepted finite source interval; do not project the
  // entire peer chord or infer overlap by chord identity alone.
  const first=origin+(w[0]-c.station)*slope,last=origin+(w[1]-c.station)*slope;
  return {origin,slope,lo:Math.min(first,last),hi:Math.max(first,last)};
 };
 const ac=chart(a,aw),bc=chart(b,bw),lo=Math.max(ac.lo,bc.lo),hi=Math.min(ac.hi,bc.hi);
 if(hi<=lo)return null;
 const restore=(c:StationChord,w:StationWindow,p:ReturnType<typeof chart>):StationWindow=>{
  const first=c.station+(lo-p.origin)/p.slope,last=c.station+(hi-p.origin)/p.slope;
  // Bound roundoff by the already admitted window and actual chord extent.
  return [Math.max(w[0],c.station,Math.min(first,last)),Math.min(w[1],c.station+c.len,Math.max(first,last))];
 };
 const aa=restore(a,aw,ac),bb=restore(b,bw,bc);
 // Preserve the pre-existing minimum finite witness length on each side.
 if(aa[1]-aa[0]<MIN_SPAN||bb[1]-bb[0]<MIN_SPAN)return null;
 return [aa,bb];
}

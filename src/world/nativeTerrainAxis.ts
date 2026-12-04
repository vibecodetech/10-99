/**
 * File: src/world/nativeTerrainAxis.ts — checked native geographic sample axis.
 * L2 research; owns floating-point coordinate-to-index calculation only.
 * Depends on JS Number arithmetic; consumers src/world/maskedRegionalHeightfield.ts,
 * src/world/regionalHeightfield.ts and src/world/nativeTerrainMosaicGrid.ts.
 * Public nativeTerrainAxis, resolveNativeLongitude; degrees in a nonwrapping chart, integer node count.
 * Reject grids whose floating-point uncertainty exceeds 0.001 native sample;
 * bound snapping by coordinate representation and index arithmetic error.
 * R55: contains admits only machine-scale endpoint roundoff, not geographic extrapolation.
 * R73: admit exact signed meridian aliases only when the original spelling is
 * absent from the regional chart; do not wrap adjacent exterior coordinates.
 * No datum conversion, terrain mutation, I/O or physical accuracy claim.
 * Deterministic, immutable closure; RangeError on unresolvable axis.
 * Tests: tests/masked-regional-heightfield.ts, tests/regional-heightfield.ts,
 * tests/regional-heightfield-mosaic.ts; R51/R52 registers, world-reconstruction.md.
 * Status: experimental RHE1/RHE2 research readers only.
 */
export function nativeTerrainAxis(origin:number,end:number,count:number){
 // Reject malformed public axis inputs independently of the pack readers.
 if(!Number.isSafeInteger(count)||count<2||!Number.isFinite(origin)||!Number.isFinite(end)){
  throw new RangeError('Native terrain axis: invalid extent or count');
 }
 const last=count-1,extent=end-origin,spacing=Math.abs(extent)/last;
 // The subtraction of geographic coordinates is limited by the magnitude of
 // both operands, not just by the number of native grid indices. Include a
 // bounded arithmetic allowance for the subsequent ratio and multiplication.
 const endpointRoundoff=4*Number.EPSILON*Math.max(Math.abs(origin),Math.abs(end),1);
 const tolerance=Math.max(1e-8, endpointRoundoff/spacing+4*Number.EPSILON*last);
 if(!Number.isFinite(spacing)||spacing<=0||!Number.isFinite(tolerance)||tolerance>0.001){
  throw new RangeError('Native terrain axis cannot resolve sample positions');
 }
 const indexAt=(coordinate:number):number=>{
  // Caller checks contains first. Clamp only representational ambiguity,
  // never a genuinely exterior coordinate.
  const index=Math.min(last,Math.max(0,(coordinate-origin)/extent*last));
  const rounded=Math.round(index);
  // Ignore only a representationally ambiguous fraction, not a significant
  // missing neighbor. The cap prohibits broad snapping on collapsed grids.
  return Math.abs(index-rounded)<=tolerance?rounded:index;
 };
 // Crop affine arithmetic can describe the same endpoint one ULP apart. Use
 // the coordinate-scale part of the already bounded admission tolerance,
 // not the larger native-index query tolerance or any physical halo.
 const contains=(coordinate:number):boolean=>Number.isFinite(coordinate)&&
  coordinate>=Math.min(origin,end)-endpointRoundoff&&coordinate<=Math.max(origin,end)+endpointRoundoff;
 return Object.freeze(Object.assign(indexAt,{contains}));
}

/** Resolve a conventional longitude against a bounded native chart. The two
 * exact signed meridian endpoints denote one geographic position. Only use the
 * opposite spelling if the original is absent; a full periodic lattice needs
 * independent duplicate-endpoint validation, not this regional alias helper. */
export function resolveNativeLongitude(lon:number,contains:(coordinate:number)=>boolean):number|null{
 if(!Number.isFinite(lon)||Math.abs(lon)>180)return null;
 if(contains(lon))return lon;
 if(Math.abs(lon)===180&&contains(-lon))return -lon;
 return null;
}

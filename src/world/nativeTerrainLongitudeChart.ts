/**
 * File: src/world/nativeTerrainLongitudeChart.ts — bounded regional longitude chart selection.
 * L2/L3 research; owns circular interval placement, not source admission, lattice
 * spacing, interpolation, node ownership, datum conversion, transport or physical authority.
 * Depends on finite parsed native pack bounds. Consumer nativeTerrainMosaicGrid.ts;
 * tests/terrain-antimeridian-mosaic.ts through RHE1 and sync/async RHE2 mosaics.
 * Public NativeTerrainLongitudeChart, planNativeTerrainLongitudeChart. WGS84 degrees.
 * A regional union shorter than 180 degrees may cross the signed antimeridian;
 * select its chart only when a strictly greater than 180 degree interior gap
 * proves an unambiguous cut outside every selected source interval. No node moves:
 * positive/negative longitude representations differ by exactly one revolution.
 * Ordinary charts retain their previous coordinates. Broad/global periodic grids
 * and mixed resolutions are not resolved here. Deterministic, bounded by input pack
 * count, no I/O or persistent mutation. R72 register, world-reconstruction.md.
 * Status: experimental construction reader; no live terrain authority.
 */
export type NativeTerrainLongitudeChart=Readonly<{westDeg:number;eastDeg:number;wrapsAntimeridian:boolean}>;
type Interval=readonly [west:number,east:number];

/** Select a cut from the finite source intervals, independent of source order. */
export function planNativeTerrainLongitudeChart(intervals:readonly Interval[]){
 if(!intervals.length)throw RangeError('Native terrain longitude chart: empty source selection');
 // The caller has already checked geographic bounds. Sort a private copy and
 // merge overlapping interval ends so an interior gap cannot cut through a pack.
 const ordered=[...intervals].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const west=ordered[0][0];let east=ordered[0][1],cut:number|null=null;
 for(let i=1;i<ordered.length;i++){
  const [w,e]=ordered[i];
  if(w-east>180)cut=w;
  east=Math.max(east,e);
 }
 // At most one interior gap can exceed 180 degrees within a 360 degree domain.
 // Use the existing chart for ordinary/broad selections; do not infer global periodicity.
 const offsetFor=(lon:number)=>cut!==null&&lon<cut?360:0;
 const lift=(lon:number)=>lon+offsetFor(lon);
 const chart=Object.freeze({westDeg:cut??west,eastDeg:cut===null?east:Math.max(...ordered.map(([w,e])=>e+offsetFor(w))),wrapsAntimeridian:cut!==null});
 /** Shift a complete native interval together; never wrap its endpoints independently. */
 const place=([w,e]:Interval):Interval=>{
  const offset=offsetFor(w);
  return [w+offset,e+offset];
 };
 return {chart,place,lift};
}

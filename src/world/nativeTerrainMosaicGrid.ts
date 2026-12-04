/**
 * File: src/world/nativeTerrainMosaicGrid.ts — common native mosaic lattice.
 * L2 research; owns placement and union coordinate resolution, not source admission,
 * overlap payload validation, cache, resampling, datum conversion or rendering.
 * Depends on nativeTerrainAxis.ts, nativeTerrainLongitudeChart.ts and nativeTerrainPeriodicAxis.ts; consumers regionalHeightfieldMosaic.ts and
 * maskedTerrainMosaicOwnership.ts (masked sync/async mosaics). Public placeNativeTerrainPacks, NativePlacement.
 * R73: exact signed antimeridian aliases for one-sided regions.
 * R72: bounded regional antimeridian chart; public bounds remain conventional WGS84
 * bounding box, longitudeChart explicitly describes unwrapped lookup. R74 exact
 * full-span period; R75 closes a one-cell trimmed circular lattice only when the
 * native spacing divides 360 degrees within the strict index alignment gate.
 * R77 exact polar rows expose a canonical longitude only after ownership validation.
 * No multi-cell gap fill or mixed resolution admission here. WGS84 sample-centre degrees; offsets are safe integer native grid indices.
 * Caller supplies canonical, compatible, bounded, parsed source list. Preserve the
 * strict RHE1 1e-9 index alignment gate, not the looser query snapping tolerance.
 * Axis contains handles representational endpoint roundoff, not physical extrapolation.
 * Deterministic; incompatible spacing/phase or unresolvable union throws RangeError.
 * Tests: tests/regional-heightfield-mosaic.ts, tests/masked-regional-heightfield-mosaic.ts.
 * R47/R49/R52/R55/R72 registers, world-reconstruction.md, CHANGELOG.md. Experimental.
 */
import {nativeTerrainAxis,resolveNativeLongitude} from './nativeTerrainAxis.ts';
import {planNativeTerrainLongitudeChart} from './nativeTerrainLongitudeChart.ts';
import {oneCellLongitudePeriod} from './nativeTerrainPeriodicAxis.ts';
import {nativePoleRows,nativePoleRow} from './nativeTerrainPolarRows.ts';

type GridPack={readonly meta:{readonly bounds:readonly [number,number,number,number];readonly width:number;readonly height:number}};
export type NativePlacement<P>={pack:P;row:number;col:number;lastRow:number;lastCol:number};
const ALIGN_EPS=1e-9;

/** Place compatible grids without moving a native sample or inventing a halo. */
export function placeNativeTerrainPacks<P extends GridPack>(packs:readonly P[],fail:(message:string)=>never){
 // The alignment gate is intentionally tighter than query rounding. A shifted
 // pack can otherwise lose its own exact boundary to a missing neighboring node.
 const gridIndex=(value:number):number=>{
  const i=Math.round(value);
  if(!Number.isSafeInteger(i)||Math.abs(value-i)>ALIGN_EPS)return fail('incompatible native grid');
  return i;
 };
 if(!packs.length)return fail('invalid pack count');
 const first=packs[0].meta;
 const north=Math.max(...packs.map(p=>p.meta.bounds[1])),west=Math.min(...packs.map(p=>p.meta.bounds[2]));
 const south=Math.min(...packs.map(p=>p.meta.bounds[0])),east=Math.max(...packs.map(p=>p.meta.bounds[3]));
 const dx=(first.bounds[3]-first.bounds[2])/(first.width-1),dy=(first.bounds[1]-first.bounds[0])/(first.height-1);
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||dx<=0||dy<=0)return fail('invalid grid spacing');
 // Keep geographic bounds separate from the finite unwrapped sampling chart.
 const longitude=planNativeTerrainLongitudeChart(packs.map(p=>[p.meta.bounds[2],p.meta.bounds[3]] as const));
 const chartWest=longitude.chart.westDeg,chartEast=longitude.chart.eastDeg;
 const placements:NativePlacement<P>[]=packs.map(pack=>{
  const m=pack.meta,[s,n,w,e]=m.bounds;
  const [chartW,chartE]=longitude.place([w,e]);
  const row=gridIndex((north-n)/dy),col=gridIndex((chartW-chartWest)/dx);
  const lastRow=gridIndex((north-s)/dy),lastCol=gridIndex((chartE-chartWest)/dx);
  if(lastRow-row!==m.height-1||lastCol-col!==m.width-1)return fail('incompatible native spacing');
  return {pack,row,col,lastRow,lastCol};
 });
 const bounds=Object.freeze([south,north,west,east] as const);
 const maxRow=gridIndex((north-south)/dy),maxCol=gridIndex((chartEast-chartWest)/dx);
 // Validate the representable union before exposing any lookup or reading overlaps.
 // A broad pixel-centre chart can stop one sample short of a complete
 // revolution. Only an integral period and exactly one closing cell prove
 // that the last native node and first native node are immediate neighbors.
 const fullSpan=chartWest===-180&&chartEast===180;
 const trimmedPeriod=longitude.chart.wrapsAntimeridian?null:oneCellLongitudePeriod(dx,maxCol);
 const closesTrimmed=trimmedPeriod!==null;
 const period=fullSpan?maxCol:trimmedPeriod;
 // The extra column is an index alias, never an allocated or invented sample.
 const lookupEast=closesTrimmed?chartWest+360:chartEast;
 const longitudeChart=closesTrimmed?Object.freeze({westDeg:chartWest,eastDeg:lookupEast,wrapsAntimeridian:lookupEast>180}):longitude.chart;
 const xIndex=nativeTerrainAxis(chartWest,lookupEast,(period??maxCol)+1),yIndex=nativeTerrainAxis(north,south,maxRow+1);
 const union={bounds,width:maxCol+1,height:maxRow+1};
 const polarRows=nativePoleRows(union).map(p=>p.row);
 const locate=(lat:number,lon:number):readonly [number,number]|null=>{
  if(!Number.isFinite(lat)||!Number.isFinite(lon))return fail('invalid query');
  // Reject genuinely outside geography; tolerate only affine endpoint roundoff.
  if(Math.abs(lat)>90||Math.abs(lon)>180||!yIndex.contains(lat))return null;
  const pole=nativePoleRow(union,lat);if(pole!==null)return [0,pole];
  // Preserve machine-scale endpoint admission before applying the periodic lift.
  const direct=resolveNativeLongitude(lon,xIndex.contains);
  const x=direct??(closesTrimmed&&lon<chartWest?lon+360:longitude.lift(lon));
  if(!xIndex.contains(x))return null;
  return [xIndex(x),yIndex(lat)];
 };
 return {placements,bounds,longitudeChart,locate,period,polarRows};
}

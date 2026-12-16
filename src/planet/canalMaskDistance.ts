/**
 * src/planet/canalMaskDistance.ts — L3 finite channel union rasterizer.
 * buildCanalDistance consumes ./canalTerrainGrade.ts section rings for
 * ./localCanalMask.ts. Owns temporary scan lines and returns detached R8
 * samples, no texture upload, grade resolution, geometry edits or I/O.
 * Deterministic east/south metres to texel centres, positive inside.
 * Invalid coordinates and odd intersection counts abort publication.
 * Axis distances reproduce straight edges, with limited resolution at
 * corners and subpixel openings. No claims about surveyed channel widths.
 * Implemented R239. tests/canal-edge-continuity.ts, tests/local-canal-mask-transaction.ts,
 * artifacts/r239-audit.md (decision and evidence), CHANGELOG.md.
 */
import type {CanalGradeSection} from './canalTerrainGrade.ts';

type Span=[number,number];
// Cover the interpolation footprint while retaining sub-2 mm centre precision.
const BAND=1.65;

/** Accumulate per-polygon spans before merging so overlaps never cancel.
 * Horizontal and vertical scans share one half-open vertex convention. */
function scan(sections:readonly CanalGradeSection[],side:number,half:number,axis:0|1){
 const lines:Span[][]=Array.from({length:side},()=>[]);
 const scale=side/(2*half);
 for(const {ring} of sections){
  // Translate by half a texel so integer coordinates denote sample centres.
  const points=ring.map(p=>[(p[axis]+half)*scale-.5,(p[1-axis]+half)*scale-.5]);
  if(points.length<3||points.some(p=>!p.every(Number.isFinite)))throw RangeError('Invalid canal raster ring');
  const rows=points.map(p=>p[1]),cols=points.map(p=>p[0]);
  // Retain crossings beyond the chart so clipping produces no artificial cap.
  if(Math.max(...cols)<-BAND||Math.min(...cols)>side-1+BAND)continue;
  const end=Math.min(side,Math.ceil(Math.max(...rows)));
  for(let row=Math.max(0,Math.ceil(Math.min(...rows)));row<end;row++){
   const hits:number[]=[];
   for(let k=0;k<points.length;k++){
    const [x,y]=points[k],[u,v]=points[(k+1)%points.length];
    // Ignore parallel edges and count a shared vertex only on its upper run.
    if((y>row)!==(v>row))hits.push(x+(row-y)/(v-y)*(u-x));
   }
   if(hits.length%2||!hits.every(Number.isFinite))throw RangeError('Invalid canal scan intersections');
   hits.sort((a,b)=>a-b);
   for(let i=0;i<hits.length;i+=2)lines[row].push([hits[i],hits[i+1]]);
  }
 }
 return lines;
}

/** Encode the shortest distance along either chart axis. On a straight bank
 * this is a constant multiple of perpendicular distance, so interpolation
 * reconstructs its zero exactly before quantization. No blur or width bias. */
export function buildCanalDistance(sections:readonly CanalGradeSection[],side:number,half:number):Uint8Array{
 if(!Number.isInteger(side)||side<1||side>2048||!Number.isFinite(half)||half<=0)
  throw RangeError('Invalid canal raster extent');
 const red=new Uint8Array(side*side);
 if(!sections.length)return red;
 for(const axis of [0,1] as const){
  const lines=scan(sections,side,half,axis);
  for(let row=0;row<side;row++){
   const spans=lines[row].sort((a,b)=>a[0]-b[0]);
   for(let i=0;i<spans.length;i++){
    // Remove internal caps before measuring. Roundoff tolerance is in pixels.
    let [left,right]=spans[i];
    while(i+1<spans.length&&spans[i+1][0]<=right+1e-8)right=Math.max(right,spans[++i][1]);
    const stop=Math.min(side-1,Math.floor(right+BAND));
    for(let x=Math.max(0,Math.ceil(left-BAND));x<=stop;x++){
     const d=Math.min(x-left,right-x);
     const j=axis===0?row*side+x:x*side+row;
     // Outside bands can overlap across a dry gap. Keep the nearest edge
     // without allowing an exterior sample to erase an occupied pixel.
     const value=Math.round(127.5*(1+Math.min(1,d/BAND)));
     if(d<0)red[j]=Math.max(red[j],value);
     else red[j]=red[j]<128?value:Math.min(red[j],value);
    }
   }
  }
 }
 return red;
}

/**
 * File: src/world/regionalHeightfield.ts — immutable regional source-pack reader.
 * L2 research, not active world authority. Owns the structurally validated RHE1 buffer and
 * metadata; no fetching, datum conversion, rendering, LOD, or terrain mutation.
 * Depends on native ArrayBuffer/DataView/TextDecoder and nativeTerrainAxis.ts. Producer:
 * scripts/narco/importRegionalElevation.py; consumers tests/regional-heightfield.ts,
 * src/world/regionalHeightfieldMosaic.ts and explicit engineering source probes. Public parseRegionalHeightfield,
 * RegionalHeightfield, RegionalHeightfieldMeta. WGS84 sample-centre degrees,
 * metres in declared datum. Deterministic constant-work node/bilinear lookup.
 * Shared quantization across overlapping tile edges, exact size, bounded metadata.
 * Fail closed on malformed packs or seam disagreement. External pack SHA-256
 * verification is the caller’s responsibility; structural parsing is not authenticity. No extrapolation or
 * automatic DSM/bathymetry replacement of ground. R47 research mosaic is
 * separate; production datum normalization and terrain admission remain pending.
 * R55 shared axis endpoint roundoff repair; genuine exterior coordinates remain absent.
 * R46/R47/R49/R52/R55 Master Register, world-reconstruction.md, CHANGELOG.md. Experimental.
 */
import {nativeTerrainAxis} from './nativeTerrainAxis.ts';

export interface RegionalHeightfieldMeta {
 readonly version:1; readonly width:number; readonly height:number;
 readonly bounds:readonly [number,number,number,number];
 readonly tileCells:number; readonly minHeight:number; readonly step:number;
 readonly maxErrorM:number; readonly surfaceKind:'DSM'|'DTM'|'bathymetry';
 readonly verticalDatum:string; readonly horizontalCrs:'EPSG:4326';
 /** Absent only in historical RHE1 packs; no automatic production admission. */
 readonly verticalUnit?:'m'; readonly verticalUnitEvidence?:'band-tag'|'product-declaration';
 /** Historical packs predate explicit registration/datum evidence and remain research-only. */
 readonly sourceRegistration?:'Point'|'Area';
 readonly verticalDatumEvidence?:'raster-tag'|'product-declaration';
 readonly sourceSha256:string; readonly sourceName:string; readonly sourceUri:string;
 readonly attribution:string; readonly admission:'research-only';
}
export interface RegionalHeightfield {
 readonly meta:RegionalHeightfieldMeta;
 node(row:number,col:number):number;
 sample(lat:number,lon:number):number|null;
}

/** Decode untrusted metadata and verify each shared edge before exposing queries. */
export function parseRegionalHeightfield(buffer:ArrayBuffer):RegionalHeightfield {
 const fail=(reason:string):never=>{throw new RangeError('RHE1: '+reason);};
 const view=new DataView(buffer);
 if(view.byteLength<8||view.getUint32(0,false)!==0x52484531)fail('invalid magic');
 const size=view.getUint32(4,true),header=8+size;
 if(!size||size>65536||header>view.byteLength)fail('invalid header length');
 let m:RegionalHeightfieldMeta;
 try{m=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,8,size)));}
 catch{return fail('invalid metadata');}
 if(!m||typeof m!=='object'||Array.isArray(m))fail('missing metadata');
 const {width,height,tileCells:c,minHeight:base,step,bounds}=m;
 // Bounds and dimensions encode actual native node positions, not raster outer edges.
 if(m.version!==1||m.horizontalCrs!=='EPSG:4326'||m.admission!=='research-only'||
 !Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<2||height<2||width*height>100_000_000||
 !Number.isInteger(c)||c<16||c>1024||!Array.isArray(bounds)||bounds.length!==4||
 ![...bounds,base,step,m.maxErrorM,base+65535*step].every(Number.isFinite)||
 bounds[0]<-90||bounds[1]>90||bounds[0]>=bounds[1]||bounds[2]<-180||bounds[3]>180||bounds[2]>=bounds[3]||
 ((m.verticalUnit!==undefined||m.verticalUnitEvidence!==undefined)&&(m.verticalUnit!=='m'||!['band-tag','product-declaration'].includes(m.verticalUnitEvidence??'')))||
 (m.sourceRegistration!==undefined&&!['Point','Area'].includes(m.sourceRegistration))||
 (m.verticalDatumEvidence!==undefined&&!['raster-tag','product-declaration'].includes(m.verticalDatumEvidence))||
 step<0||m.maxErrorM<=0||step/2>m.maxErrorM||!['DSM','DTM','bathymetry'].includes(m.surfaceKind)||
 typeof m.sourceSha256!=='string'||!/^[a-f0-9]{64}$/.test(m.sourceSha256)||
 ![m.sourceName,m.sourceUri,m.attribution,m.verticalDatum].every(v=>typeof v==='string'&&v.trim().length>0))fail('invalid source contract');
 const [south,north,west,east]=bounds;
 // Admit the same representable native axes as the masked sibling format.
 const xIndex=nativeTerrainAxis(west,east,width),yIndex=nativeTerrainAxis(north,south,height);
 const rows=Math.ceil((height-1)/c),cols=Math.ceil((width-1)/c),stride=width+cols-1;
 if(view.byteLength!==header+2*stride*(height+rows-1))fail('payload length mismatch');
 // Copy once; the caller cannot mutate validated geometry through the input buffer.
 const bytes=new DataView(buffer.slice(header));
 const tileHeight=(r:number)=>Math.min(c+1,height-r*c);
 const tileWidth=(k:number)=>Math.min(c+1,width-k*c);
 const raw=(r:number,k:number,y:number,x:number)=>bytes.getUint16(2*((r*c+r)*stride+(k*c+k)*tileHeight(r)+y*tileWidth(k)+x),true);
 // Overlapping native boundary nodes must be byte-identical, including corners.
 for(let r=0;r<rows;r++)for(let k=0;k<cols;k++){
  if(k+1<cols)for(let y=0;y<tileHeight(r);y++)if(raw(r,k,y,c)!==raw(r,k+1,y,0))fail('east/west seam mismatch');
  if(r+1<rows)for(let x=0;x<tileWidth(k);x++)if(raw(r,k,c,x)!==raw(r+1,k,0,x))fail('north/south seam mismatch');
 }
 // Flat packs have an unambiguous zero encoding, not hidden nonzero payload.
 if(step===0)for(let i=0;i<bytes.byteLength;i+=2)if(bytes.getUint16(i,true)!==0)fail('invalid flat payload');
 const node=(row:number,col:number):number=>{
  if(!Number.isInteger(row)||!Number.isInteger(col)||row<0||row>=height||col<0||col>=width)return fail('invalid sample index');
  const r=Math.min(rows-1,Math.floor(row/c)),k=Math.min(cols-1,Math.floor(col/c));
  return base+step*raw(r,k,row-r*c,col-k*c);
 };
 const sample=(lat:number,lon:number):number|null=>{
  if(!Number.isFinite(lat)||!Number.isFinite(lon))return fail('invalid query');
  // Reject genuinely outside geography; tolerate only affine endpoint roundoff.
  if(Math.abs(lat)>90||Math.abs(lon)>180||!yIndex.contains(lat)||!xIndex.contains(lon))return null;
  // Snap only within machine-scale bounds; no extrapolation across missing source.
  const gx=xIndex(lon),gy=yIndex(lat);
  const x=Math.floor(gx),y=Math.floor(gy),x1=Math.min(width-1,x+1),y1=Math.min(height-1,y+1),fx=gx-x,fy=gy-y;
  return (node(y,x)*(1-fx)+node(y,x1)*fx)*(1-fy)+(node(y1,x)*(1-fx)+node(y1,x1)*fx)*fy;
 };
 Object.freeze(bounds);Object.freeze(m);
 return Object.freeze({meta:m,node,sample});
}

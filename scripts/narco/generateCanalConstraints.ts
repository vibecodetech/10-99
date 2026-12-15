/**
 * scripts/narco/generateCanalConstraints.ts — offline L2 canal width compiler.
 * Run node --import tsx scripts/narco/generateCanalConstraints.ts [--check].
 * Reads public/narco-world/regions/* chunk packs through node:fs and node:path.
 * Uses ../../src/{world/worldRegistryTypes,world/subsurfaceWaterwayPolicy,
 * geodesy/localWgs84Metric,planet/roadPathOwnership}.ts and surfaceWaterwayOverview.mjs.
 * Owns ephemeral per-region indices. Writes only src/world/canalConstraints.json
 * for src/world/canalWidthEvidence.ts. No exports, runtime scans or bank surveys.
 * WGS84 degrees to normal metres. Sorted, deterministic. Conflicting IDs, stale
 * output or unreadable packs fail. Straight spans only. See tests/canal-constraints.ts,
 * r232-audit.md and CHANGELOG.md. Implemented, estimates provisional.
 */
import fs from 'node:fs';
import path from 'node:path';
import type {NarcoRoad,NarcoWaterway,NarcoChunkData} from '../../src/world/worldRegistryTypes.ts';
import {restoreArchivedSubsurfaceEvidence} from '../../src/world/subsurfaceWaterwayPolicy.ts';
import {localWgs84Metric} from '../../src/geodesy/localWgs84Metric.ts';
import {isNonVehiclePath} from '../../src/planet/roadPathOwnership.ts';
import {waterwayOverviewRecord} from './surfaceWaterwayOverview.mjs';

type Point=[number,number];
type Span={id:string,width:number,vehicle:boolean};
type Fit={width:number,spans:Span[]};
const cross=(a:Point,b:Point,p:Point)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const round=(x:number)=>Math.round(x*10)/10;

// Require opposite banks and a finite axis intersection. A chord across a bent
// bridge, a strongly offset crossing or a second intersection is ambiguous.
function span(w:NarcoWaterway,r:NarcoRoad):Span|undefined{
 if(r.coords.length!==2)return;
 const [p,q]=r.coords;
 let result:Span|undefined;
 for(let i=1;i<w.coords.length;i++){
  const a=w.coords[i-1],b=w.coords[i];
  const u=cross(a,b,p),v=cross(a,b,q);
  if(u*v>=0||cross(p,q,a)*cross(p,q,b)>0)continue;
  if(result||Math.min(Math.abs(u/v),Math.abs(v/u))<.35)return;
  // Determinant divided by axis length gives the transverse projection.
  const {metersPerLat:y,metersPerLon:x}=localWgs84Metric((a[0]+b[0])/2);
  const width=Math.abs(u-v)*x*y/Math.hypot((b[0]-a[0])*y,(b[1]-a[1])*x);
  if(!Number.isFinite(width)||width<1||width<.7*Math.hypot((p[0]-q[0])*y,(p[1]-q[1])*x))return;
  result={id:r.id,width:round(width),vehicle:!isNonVehiclePath(r)};
 }
 return result;
}

// A majority cluster with independent vehicle evidence protects against long
// overpasses. Only narrow a clearly excessive legacy default.
function fit(samples:Span[]):Fit|undefined{
 if(samples.length<2)return;
 const sorted=samples.sort((a,b)=>a.width-b.width);
 const median=(s:Span[])=>round((s[Math.floor((s.length-1)/2)].width+s[Math.floor(s.length/2)].width)/2);
 const centre=median(sorted);
 const spans=sorted.filter(s=>Math.abs(s.width-centre)<=centre*.25);
 if(spans.length<2||spans.length*2<=samples.length||!spans.some(s=>s.vehicle))return;
 const width=median(spans);
 if(width<11)return {width,spans};
}

const root='public/narco-world/regions';
const rows:{id:string,name:string,coords:Point[],overview:Point[]|null,width:number,spans:Span[]}[]=[];
const owners=new Map<string,number>();
const ids=new Set<string>();
// Never mix witnesses across regions. Count all overview owners before admission.
for(const region of fs.readdirSync(root).sort()){
 const packs=path.join(root,region,'chunk_packs');
 if(!fs.existsSync(packs))continue;
 const canals=new Map<string,NarcoWaterway>(),bridges=new Map<string,NarcoRoad>();
 for(const file of fs.readdirSync(packs).filter(f=>f.endsWith('.json')).sort()){
  const data:Record<string,NarcoChunkData>=JSON.parse(fs.readFileSync(path.join(packs,file),'utf8'));
  for(const c of Object.values(data)){
   // Complete ways can be repeated across packs. One ID gets one vote.
   for(const r of c.roads)if(r.bridge){
    if(bridges.has(r.id)&&JSON.stringify(bridges.get(r.id))!==JSON.stringify(r))throw Error(r.id);
    bridges.set(r.id,r);
   }
   for(const w of c.waterways)if(w.kind==='canal'&&w.coords.length>=2){
    if(canals.has(w.id)&&JSON.stringify(canals.get(w.id))!==JSON.stringify(w))throw Error(w.id);
    canals.set(w.id,w);
   }
  }
 }
 const fits=new Map<string,Fit>();
 const eligible:NarcoWaterway[]=[];
 for(const w of canals.values()){
  if(ids.has(w.id))throw Error('Ambiguous region '+w.id);
  ids.add(w.id);
  const signature=JSON.stringify(waterwayOverviewRecord(w));
  owners.set(signature,(owners.get(signature)??0)+1);
  // Enclosures and widths with better provenance always take precedence.
  if(w.width!==14||restoreArchivedSubsurfaceEvidence(w).enclosure||
   (w.widthEvidence&&w.widthEvidence.source!=='type_estimate'))continue;
  eligible.push(w);
  const samples:Span[]=[];
  for(const r of bridges.values()){
   const s=span(w,r);
   if(s)samples.push(s);
  }
  const match=fit(samples);
  if(match)fits.set(w.id,match);
 }
 for(const w of eligible){
  const result=fits.get(w.id);
  if(result)rows.push({id:w.id,name:w.name,coords:w.coords,overview:waterwayOverviewRecord(w).coords,...result});
 }
}
// Reject ambiguous overview keys while preserving exact detail records.
for(const row of rows)if(owners.get(JSON.stringify({name:row.name,kind:'canal',coords:row.overview}))!==1)row.overview=null;
const out='src/world/canalConstraints.json',bytes=JSON.stringify(rows)+'\n';
if(process.argv.includes('--check')){
 if(fs.readFileSync(out,'utf8')!==bytes)throw Error('Recompile canal evidence');
}else fs.writeFileSync(out,bytes);
console.log('Canal fits',rows.map(r=>[r.id,r.name,r.width,r.spans.length]));

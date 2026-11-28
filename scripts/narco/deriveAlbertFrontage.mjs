/**
 * File: scripts/narco/deriveAlbertFrontage.mjs
 * Purpose: reproduce provisional Albert frontage records from the immutable legacy pack.
 * Responsibilities: local-plane finite frontage selection, half-plane clipping, original
 * vertex guards, segment provenance and area retention. Output JSON to stdout only.
 * Non-responsibilities: external source acquisition, measured curb/wall data, runtime mesh,
 * publishing assets, automatic acceptance or overwriting original records.
 * Layer: L2 construction tool. Input: exact legacy r8_c5 JSON file; no writes/network.
 * Depends on: node:fs. Consumer: tests/albert-frontage-repair.ts; derived table
 * src/world/albertFrontageOverlayData.ts. Public: CLI <pack.json> -> JSON records.
 * Units: WGS84 degrees, local east/north metres, zero-based segment indexes, area fraction.
 * Invariants: no translated vertices; clipping only; reject split or degenerate output;
 * deterministic source order and nine-decimal coordinate serialization.
 * Failure: missing source, invalid clip or pack parse error causes nonzero exit.
 * Limits: conservative provisional ground-wall envelope from same-source road/path evidence,
 * not surveyed; no claim of correct actual building depth, shape or ground/roof distinction.
 * Tests: tests/albert-frontage-repair.ts; CHANGELOG.md; Belize City research.md.
 * Status: reproducibility tool, validation pending.
 */
import fs from 'node:fs';
const input=process.argv[2];
if(!input)throw Error('Usage: node scripts/narco/deriveAlbertFrontage.mjs <legacy pack.json>');
const chunks=Object.values(JSON.parse(fs.readFileSync(input,'utf8')));
const roads=new Map(),buildings=new Map();
// Preserve the actual pack traversal and exact source feature identity.
for(const chunk of chunks){
 for(const road of chunk.roads??[])roads.set(road.id,road);
 for(const b of chunk.buildings??[])buildings.set(b.id,b);
}
const xy=([la,lo])=>[(lo+88.1875)*106200,(la-17.493)*110675];
const ll=([x,y])=>[+(17.493+y/110675).toFixed(9),+(-88.1875+x/106200).toFixed(9)];
function path(id){
 const r=roads.get(id);if(!r)throw Error('Missing legacy source way '+id);
 return r.coords.map(xy);
}
const road=path('w_30669714'),west=path('w_1249370876'),east=path('w_1249358023');
function distance(p,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
 if(l===0)throw Error('Degenerate reference segment');
 const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(l*l)));
 return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
}
const area=p=>Math.abs(p.reduce((sum,a,i)=>{const b=p[(i+1)%p.length];return sum+a[0]*b[1]-a[1]*b[0];},0)/2);
function halfplane(a,b,side,margin){
 const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
 if(len===0)throw Error('Degenerate clipping halfplane');
 return p=>side*((p[0]-a[0])*dy-(p[1]-a[1])*dx)/len-margin;
}
function clip(ring,fn){
 const out=[];let crosses=0;
 // Sutherland-Hodgman against one halfplane; >2 edge crossings may split
 // a nonconvex footprint and therefore require manual reconstruction.
 for(let i=0;i<ring.length;i++){
   const p=ring[i],q=ring[(i+1)%ring.length],u=fn(p),v=fn(q);
   if(u>=0)out.push(p);
   if((u>=0)!==(v>=0)){const t=u/(u-v);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);crosses++;}
 }
 return {out,crosses};
}
const entries=[];
for(const b of buildings.values()){
 // Deliberate local way envelope; no other city records are altered.
 if(!b.footprint?.some(([la,lo])=>la>=17.49015&&la<=17.49512&&lo>=-88.189&&lo<=-88.1867))continue;
 const ring=b.footprint.map(xy);
 if(Math.hypot(ring[0][0]-ring.at(-1)[0],ring[0][1]-ring.at(-1)[1])<.001)ring.pop();
 if(ring.length<3||area(ring)<6)continue;
 const center=xy(b.center),minY=Math.min(...ring.map(p=>p[1])),maxY=Math.max(...ring.map(p=>p[1]));
 // Restrict each candidate to source segments intersecting its north/south span.
 const relevant=road.slice(1).map((z,i)=>[road[i],z,i]).filter(([a,z])=>Math.min(a[1],z[1])<=maxY&&Math.max(a[1],z[1])>=minY);
 if(!relevant.length)continue;
 const [a,z]=[...relevant].sort((a,b)=>distance(center,a[0],a[1])-distance(center,b[0],b[1]))[0];
 const side=halfplane(a,z,1,0)(center)>0?1:-1;
 const constraints=relevant.map(([a,z])=>halfplane(a,z,side,5.5));
 const walks=side===1?west:east;
 const sidewalkSegments=walks.slice(1).map((z,i)=>[walks[i],z,i]).filter(([a,z])=>
   Math.min(a[1],z[1])<=maxY&&Math.max(a[1],z[1])>=minY&&Math.abs(z[1]-a[1])>2&&distance(center,a,z)<30);
 constraints.push(...sidewalkSegments.map(([a,z])=>halfplane(a,z,side,1.35)));
 // Ignore negligible sub-5cm variations and nonfrontage parcels.
 if(!constraints.some(fn=>ring.some(p=>fn(p)<-.05)))continue;
 if(!ring.some(p=>Math.min(...relevant.map(([a,z])=>distance(p,a,z)))<7.5))continue;
 let out=ring;
 for(const fn of constraints){
   const clipped=clip(out,fn);
   if(clipped.crosses>2)throw Error('Disconnected clip '+b.id);
   out=clipped.out;
 }
 if(out.length<3||area(out)<6)throw Error('Degenerate clip '+b.id);
 const corrected=out.map(ll);corrected.push(corrected[0]);
 entries.push({id:b.id,name:b.name,source:b.footprint,corrected,retained:+(area(out)/area(ring)).toFixed(4),
   roadSegments:relevant.map(x=>x[2]).sort((a,b)=>a-b),sidewalkSegments:sidewalkSegments.map(x=>x[2]),side:side===1?'west':'east'});
}
// stdout is a reproducible audit artifact; no permanent data is modified.
console.log(JSON.stringify(entries));

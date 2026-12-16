/**
 * src/planet/terrainBreaklineTopology.ts — shared finite terrain edge partition.
 * L3 CPU index topology. Depends on terrainBreaklineStations.ts. Consumer
 * terrainBoundaryMesh.ts; tests/terrain-breakline-topology.ts. Chart metres,
 * Float32 encoded points and dimensionless indices. Caller owns sampled
 * vertices, height/classification and budget. No mesh disposal, IO or L2 edits.
 * All original edges share one ordered station sequence across incident faces.
 * Preserve winding and coverage; fan from an interior witness or centroid.
 * Not a full planar constrained triangulator: new fan edges and multiple
 * enclosed rings may still require further refinement. R248 candidate.
 * See artifacts/r248-breakline-audit.md and CHANGELOG.md.
 */
import {finiteBreaklineStations,breaklineSideStations,enclosedBreaklineWitness,type BreaklinePoint,type BreaklineRing,type BreaklineTriangle} from './terrainBreaklineStations.ts';
type Edge={a:number;b:number;hits:Set<number>;ids:number[]};
const key=(a:number,b:number)=>a<b?`${a}:${b}`:`${b}:${a}`;

/** Discover first, then emit. Even a triangle with no own ring receives the
 * stations discovered by its neighbour; no hanging edges or per-face skip. */
export function partitionTerrainBreaklines(input:ArrayLike<number>,point:(id:number)=>BreaklinePoint,
 ringsAt:(t:BreaklineTriangle)=>readonly BreaklineRing[],append:(p:BreaklinePoint)=>number):ArrayLike<number>{
 const edges=new Map<string,Edge>(),witnesses=new Map<number,BreaklinePoint>();
 for(let i=0;i<input.length;i+=3){
  const ids=[input[i],input[i+1],input[i+2]],t:BreaklineTriangle=[point(ids[0]),point(ids[1]),point(ids[2])];
  const rings=ringsAt(t);
  if(!rings.length)continue;
  // Capture an enclosed feature independently of the sampled corner labels.
  const witness=enclosedBreaklineWitness(t,rings);
  if(witness)witnesses.set(i,witness);
  for(let j=0;j<3;j++){
   const a=Math.min(ids[j],ids[(j+1)%3]),b=Math.max(ids[j],ids[(j+1)%3]);
   const hits=finiteBreaklineStations(point(a),point(b),rings);
   if(!hits.length)continue;
   const k=key(a,b),edge=edges.get(k)??{a,b,hits:new Set<number>(),ids:[]};
   for(const h of hits)edge.hits.add(h);
   edges.set(k,edge);
  }
 }
 if(!edges.size&&!witnesses.size)return input;
 // Encode each shared edge once. Float32 can merge submillimetre stations;
 // reuse its original endpoints and discard only duplicate encoded points.
 for(const edge of edges.values()){
  const a=point(edge.a),b=point(edge.b),dx=b[0]-a[0],dz=b[1]-a[1];
  const hits=[...edge.hits].sort((x,y)=>x-y).filter((v,i,all)=>i===0||v-all[i-1]>1e-10);
  let last=a;
  for(const s of breaklineSideStations(hits,Math.hypot(dx,dz))){
   const p:BreaklinePoint=[Math.fround(a[0]+s*dx),Math.fround(a[1]+s*dz)];
   if((p[0]===last[0]&&p[1]===last[1])||(p[0]===b[0]&&p[1]===b[1]))continue;
   edge.ids.push(append(p));last=p;
  }
 }
 const out:number[]=[];
 for(let i=0;i<input.length;i+=3){
  const ids=[input[i],input[i+1],input[i+2]],ring:number[]=[];
  for(let j=0;j<3;j++){
   const a=ids[j],b=ids[(j+1)%3],edge=edges.get(key(a,b));
   ring.push(a);
   if(edge)ring.push(...(a<b?edge.ids:[...edge.ids].reverse()));
  }
  const witness=witnesses.get(i);
  if(ring.length===3&&!witness){out.push(...ids);continue;}
  // The centroid is strictly interior for every nondegenerate triangle.
  const p=witness??[ids.reduce((s,id)=>s+point(id)[0],0)/3,ids.reduce((s,id)=>s+point(id)[1],0)/3];
  const center=append([Math.fround(p[0]),Math.fround(p[1])]);
  for(let j=0;j<ring.length;j++)out.push(ring[j],ring[(j+1)%ring.length],center);
 }
 return out;
}

/**
 * File: src/planet/dividerCellContinuity.ts — finite road-edge area connectivity.
 * L3 pure topology, owns transient union-find only. Depends on dividerRoadEdges.ts
 * and chunkCorridorTypes.ts (types). Consumer dividerEdgeCells.ts.
 * Public DividerEdgeCell, retainAnchoredDividerCells. Stations/lateral metres.
 * Connect only touching cross-sections in the same group; unanchored broad
 * gaps and isolated sub-25cm cells are not invented islands. No gap bridging,
 * cap geometry, rendering, source mutation, survey or IO. Deterministic.
 * Tests divider-road-edge-reconstruction.ts; knowledge core-dependencies.md;
 * CHANGELOG v0.1.102 candidate.
 */
import type {DividerEdge} from './dividerRoadEdges.ts';
import type {MedianStripSpec} from './chunkCorridorTypes.ts';
export type DividerEdgeCell={
 source:MedianStripSpec;edges:readonly[DividerEdge,DividerEdge];
 lo:number;hi:number;low0:number;high0:number;low1:number;high1:number;
 seed:boolean;terminal:boolean;
};
const EPS=1e-6;
type End={i:number;lo:number;hi:number;s:number};
/** Join actual shared station intervals, not merely nearby centre points.
 * A wide region is admitted only if connected to a narrow corroborating gap. */
export function retainAnchoredDividerCells(cells:readonly DividerEdgeCell[]):DividerEdgeCell[]{
 const parent=cells.map((_,i)=>i),ends:End[]=[];
 const root=(i:number):number=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
 for(const [i,c] of cells.entries()){
  ends.push({i,lo:c.low0,hi:c.high0,s:c.lo},{i,lo:c.low1,hi:c.high1,s:c.hi});
 }
 ends.sort((a,b)=>a.s-b.s||a.lo-b.lo||a.i-b.i);
 for(let i=0;i<ends.length;){
  let end=i+1;while(end<ends.length&&ends[end].s-ends[i].s<=EPS)end++;
  // Sweep the lateral intervals at each identical station. A true point-only
  // contact does not create a walkable solid connection.
  const group=ends.slice(i,end).sort((a,b)=>a.lo-b.lo||a.hi-b.hi);
  let active:End|undefined;
  for(const e of group){
   if(active&&e.lo<active.hi-EPS){parent[root(e.i)]=root(active.i);if(e.hi>active.hi)active=e;}
   else active=e;
  }
  i=end;
 }
 const sizes=new Map<number,number>(),seeds=new Set<number>();
 for(const [i,c] of cells.entries()){
  const k=root(i);sizes.set(k,(sizes.get(k)??0)+1);
  if(c.seed)seeds.add(k);
 }
 return cells.filter((c,i)=>seeds.has(root(i))&&
  (c.hi-c.lo>=.25||(sizes.get(root(i))??0)>1));
}

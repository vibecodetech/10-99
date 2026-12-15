/**
 * File: src/world/coastlineVertexIndex.ts — directed coastline endpoint topology.
 * L2 derived index; owns transient endpoint incidence, never source geometry.
 * Depends on hydrologySegmentMetric.ts; consumer narcoHydrology.ts.
 * Exports CoastlineVertexIndex; WGS84 degrees and query-local ENU metres.
 * Exact matching endpoints only (±180 aliases); ignore retired edges through
 * caller predicate. Deduplicate identical directed chords. No fuzzy joins.
 * A unique incoming/outgoing pair defines a corner; ambiguous/open/degenerate
 * vertices return undefined so the caller retains the existing segment rule.
 * Deterministic for active source set. No runtime IO, rendering or mutation of L2.
 * Tests tests/hydrology-candidate-window.ts; r213-coast-audit.md.
 * R213 candidate; full archived and live validation pending.
 */
import type {HydrologyMetricEndpoints,HydrologyMetricQuery} from './hydrologySegmentMetric.ts';

interface Edge extends HydrologyMetricEndpoints{
 readonly lat1:number;readonly lon1:number;readonly lat2:number;readonly lon2:number;
}
type Vertex<T>={incoming:T[];outgoing:T[]};

// Exact source identity; canonicalize the seam without snapping coordinates.
function key(lat:number,lon:number):string{
 return lat+','+(lon===180?-180:lon);
}

export class CoastlineVertexIndex<T extends Edge>{
 private readonly vertices=new Map<string,Vertex<T>>();

 // Preserve incidence across split source ways and closed rings.
 add(edge:T):void{
  const from=key(edge.lat1,edge.lon1),to=key(edge.lat2,edge.lon2);
  if(from===to)return;
  let start=this.vertices.get(from),end=this.vertices.get(to);
  if(!start){start={incoming:[],outgoing:[]};this.vertices.set(from,start);}
  if(!end){end={incoming:[],outgoing:[]};this.vertices.set(to,end);}
  start.outgoing.push(edge);end.incoming.push(edge);
 }

 // The closest finite endpoint belongs to two directed edges only when
 // source topology proves a single uninterrupted land-left coastline.
 signAt(edge:T,t:number,frame:HydrologyMetricQuery,isActive:(edge:T)=>boolean):number|undefined{
  if(t!==0&&t!==1)return undefined;
  const vertex=this.vertices.get(t===0?key(edge.lat1,edge.lon1):key(edge.lat2,edge.lon2));
  if(!vertex)return undefined;
  const unique=(edges:readonly T[],incoming:boolean):T|undefined=>{
   let selected:T|undefined,endpoint:string|undefined;
   for(const candidate of edges){
    if(!isActive(candidate))continue;
    const other=incoming?key(candidate.lat1,candidate.lon1):key(candidate.lat2,candidate.lon2);
    if(selected&&endpoint!==other)return undefined;
    selected=candidate;endpoint=other;
   }
   return selected;
  };
  const incoming=unique(vertex.incoming,true),outgoing=unique(vertex.outgoing,false);
  if(!incoming||!outgoing)return undefined;
  return frame.vertexSide(incoming,outgoing);
 }
}

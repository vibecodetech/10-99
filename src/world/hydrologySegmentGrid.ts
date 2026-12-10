/**
 * File: src/world/hydrologySegmentGrid.ts — local hydrology candidate index.
 * Purpose: discover finite geographic segments using metre-sized query bounds.
 * Responsibilities: sparse degree cells, shortest longitude seam insertion,
 * conservative query envelope, duplicate-free traversal.
 * Non-responsibilities: distance ranking, coastline authority, source edits,
 * global geodesic arc topology or terrain construction.
 * Layer/state: derived hydrology index; owns rows/cells, not source records.
 * Depends on: no modules. Consumer: src/world/narcoHydrology.ts.
 * Public: HydrologySegmentGrid.insert, nearby; degrees and SI metres.
 * Contract: valid WGS84 coordinates, nonnegative finite radius, shortest
 * angular longitude chord; closed cell bounds, no arbitrary longitude clamp.
 * Determinism: row and cell traversal; insertion order within each cell.
 * Lifecycle: index grows on ingestion; bounded transient candidate cache is
 * invalidated on every insert. No external IO or permanent writes.
 * v0.1.37 candidate repair: reuse immutable candidate lists for identical
 * cell envelopes; never cache distances or source-authority decisions.
 * Cache budget: 32 envelopes / 32768 total item references; oversized lists
 * remain complete but uncached. No query result truncation.
 * Limits: endpoint angular bounds for local source chords, not polar-spanning
 * geodesic arcs. Very broad queries traverse existing sparse cells.
 * Tests: tests/hydrology-metric-scale.ts; geodesy-physics.md; CHANGELOG.md.
 * Status: implemented, exact revision CI pending.
 */
const CELLS_PER_DEG=100,LON_CELLS=360*CELLS_PER_DEG;
const DEG=Math.PI/180;
// Below the minimum WGS84 meridional radius (6335439 m), providing a
// conservative angular envelope for local physical distances.
const LOWER_RADIUS_M=6300000;
const rowOf=(lat:number)=>Math.floor(lat*CELLS_PER_DEG);
const colOf=(lon:number)=>Math.floor((lon+180)*CELLS_PER_DEG);
const wrap=(col:number)=>((col%LON_CELLS)+LON_CELLS)%LON_CELLS;
export function shortestLongitudeDelta(degrees:number):number{
 return ((degrees+180)%360+360)%360-180;
}
function validate(lat:number,lon:number):void{
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)
  throw new RangeError('Invalid hydrology geographic coordinate');
}
export class HydrologySegmentGrid<T>{
 private readonly rows=new Map<number,Map<number,T[]>>();
 private readonly candidates=new Map<string,readonly T[]>();
 private cachedReferences=0;
 insert(lat1:number,lon1:number,lat2:number,lon2:number,item:T):void{
  validate(lat1,lon1);validate(lat2,lon2);
  // Every insertion may affect an existing envelope, including an empty hit.
  this.candidates.clear();this.cachedReferences=0;
  // Unwrap the endpoint near its predecessor, not across the entire Earth.
  const end=lon1+shortestLongitudeDelta(lon2-lon1);
  const r0=rowOf(Math.min(lat1,lat2)),r1=rowOf(Math.max(lat1,lat2));
  const c0=colOf(Math.min(lon1,end)),c1=colOf(Math.max(lon1,end));
  for(let r=r0;r<=r1;r++){
   let row=this.rows.get(r);
   if(!row){row=new Map();this.rows.set(r,row);}
   for(let c=c0;c<=c1;c++){
    const key=wrap(c);
    let list=row.get(key);
    if(!list){list=[];row.set(key,list);}
    list.push(item);
   }
  }
 }
 nearby(lat:number,lon:number,radiusM:number):readonly T[]{
  validate(lat,lon);
  if(!Number.isFinite(radiusM)||radiusM<0)throw new RangeError('Invalid hydrology search radius');
  // Expand by 1 m for local chord/projection and floating-point edge error.
  const angular=Math.min(Math.PI,(radiusM+1)/LOWER_RADIUS_M);
  const phi=lat*DEG;
  const dLat=angular/DEG;
  const dLon=Math.abs(phi)+angular>=Math.PI/2?180:
    Math.asin(Math.min(1,Math.sin(angular)/Math.cos(phi)))/DEG;
  const r0=rowOf(Math.max(-90,lat-dLat)),r1=rowOf(Math.min(90,lat+dLat));
  const c0=colOf(lon-dLon),c1=colOf(lon+dLon);
  const span=Math.min(LON_CELLS,c1-c0+1),first=wrap(c0);
  const key=`${r0}:${r1}:${first}:${span}`;
  const cached=this.candidates.get(key);
  if(cached!==undefined)return cached;
  // Spatial envelope membership is identical across nearby sample points.
  // Build it once; physical distances still evaluate for each query point.
  const seen=new Set<T>();
  for(let r=r0;r<=r1;r++){
   const row=this.rows.get(r);if(!row)continue;
   // Visit only present columns for broad or polar envelopes. Normal local
   // queries use a small bounded cell loop; neither path duplicates segments.
   const keys=span<=row.size?Array.from({length:span},(_,i)=>wrap(first+i)):
     [...row.keys()].filter(c=>wrap(c-first)<span).sort((a,b)=>wrap(a-first)-wrap(b-first));
   for(const c of keys){
    for(const item of row.get(c)??[]){
     if(seen.has(item))continue;
     seen.add(item);
    }
   }
  }
  const result=Object.freeze([...seen]);
  // Bound both cache entries and total retained references, not query coverage.
  if(result.length<=32768){
   while(this.candidates.size>=32||this.cachedReferences+result.length>32768){
    const oldest=this.candidates.keys().next();
    if(oldest.done)break;
    this.cachedReferences-=this.candidates.get(oldest.value)!.length;
    this.candidates.delete(oldest.value);
   }
   this.candidates.set(key,result);this.cachedReferences+=result.length;
  }
  return result;
 }
}

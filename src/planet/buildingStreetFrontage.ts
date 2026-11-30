/**
 * File: src/planet/buildingStreetFrontage.ts — finite street-facing facade ranking.
 * L3 immutable source-derived entrance preference; no geometry, source alteration,
 * cadastral survey or runtime state. Depends on worldRegistryTypes.ts,
 * buildingInteriorShell.ts and chunkCorridorTypes.ts. Consumer chunkBuildingBuilder.ts.
 * Public buildStreetFrontageRanker; local east/south metres, clockwise footprint.
 * Index finite nonbridge vehicle segments, prefer outward-facing walls, not
 * proximity to sparse vertices or longest wall alone. No road within 80 m
 * returns no evidence; actual entrance position and parcel access remain unknown.
 * Deterministic bounded local search; tests street-frontage-median.ts.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.47-alpha. Candidate.
 */
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import type {InteriorPoint} from './buildingInteriorShell.ts';
import {pointToSegmentDist2D} from './chunkCorridorTypes.ts';
type Segment={ax:number;az:number;bx:number;bz:number;service:boolean};
const CELL=40,REACH=80;
export function buildStreetFrontageRanker(roads:readonly NarcoRoad[],lat:number,lon:number,my:number,mx:number){
 const grid=new Map<string,Segment[]>();
 // Include every finite segment, even if both endpoints are far from a facade.
 for(const road of roads){
  if(road.bridge||['footway','path','steps','cycleway','pedestrian','track'].includes(road.highway))continue;
  for(let i=1;i<road.coords.length;i++){
   const a=road.coords[i-1],b=road.coords[i];
   const s={ax:(a[1]-lon)*mx,az:-(a[0]-lat)*my,bx:(b[1]-lon)*mx,bz:-(b[0]-lat)*my,service:road.highway==='service'};
   if(Math.hypot(s.bx-s.ax,s.bz-s.az)<.05)continue;
   for(let x=Math.floor(Math.min(s.ax,s.bx)/CELL);x<=Math.floor(Math.max(s.ax,s.bx)/CELL);x++)
   for(let z=Math.floor(Math.min(s.az,s.bz)/CELL);z<=Math.floor(Math.max(s.az,s.bz)/CELL);z++){
    const key=x+'_'+z,list=grid.get(key)??[];list.push(s);grid.set(key,list);
   }
  }
 }
 return (ring:readonly InteriorPoint[],minEdge:number):number[]=>{
  const scores:{i:number;score:number}[]=[];
  for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length],dx=b.e-a.e,dz=b.s-a.s,len=Math.hypot(dx,dz);
   if(len<minEdge)continue;
   const x=(a.e+b.e)/2,z=(a.s+b.s)/2,nx=-dz/len,nz=dx/len;
   let best=Infinity;const seen=new Set<Segment>();
   // Compare the outward normal to the nearest point on actual finite road
   // geometry. Roads behind the wall or tangent to it are not its frontage.
   for(let gx=Math.floor((x-REACH)/CELL);gx<=Math.floor((x+REACH)/CELL);gx++)
   for(let gz=Math.floor((z-REACH)/CELL);gz<=Math.floor((z+REACH)/CELL);gz++)
   for(const s of grid.get(gx+'_'+gz)??[]){
    if(seen.has(s))continue;seen.add(s);
    const q=pointToSegmentDist2D(x,z,s.ax,s.az,s.bx,s.bz);
    if(q.dist<.05||q.dist>REACH)continue;
    const ex=s.ax+(s.bx-s.ax)*q.t-x,ez=s.az+(s.bz-s.az)*q.t-z;
    const facing=(ex*nx+ez*nz)/q.dist;
    if(facing<.45)continue;
    // Prefer public frontage over nearby parking/service roads, without
    // claiming any inferred street-facing door is the surveyed real entrance.
    best=Math.min(best,q.dist+(1-facing)*18+(s.service?10:0)-Math.min(len,14)*.1);
   }
   if(Number.isFinite(best))scores.push({i,score:best});
  }
  return scores.sort((a,b)=>a.score-b.score||a.i-b.i).map(s=>s.i);
 };
}

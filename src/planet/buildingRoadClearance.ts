/**
 * File: src/planet/buildingRoadClearance.ts — directional facade projection clearance.
 * Purpose: bound physical entry construction against protected finite road corridors.
 * Responsibilities: resolve shared source widths, transient capsule spatial index,
 * exact oriented doorway sweep and conservative first-contact depth (0–2 m).
 * Non-responsibilities: source footprint movement, measured parcel boundaries,
 * actual miter/sidewalk polygons, sidewalk support/grade, terrain or occupancy.
 * Layer L3 read-only construction; caller owns index lifetime; deterministic, no IO.
 * Depends on src/world/worldRegistryTypes.ts (type), albertStreetEvidence.ts,
 * roadDimensionPolicy.ts, entryCorridorDistance.ts. Consumers chunkBuildingBuilder.ts,
 * tests/building-compound-grade.ts, tests/albert-street-evidence.ts,
 * tests/urban-engine-continuity.ts, tests/building-facade-directional-clearance.ts;
 * builder passes this clearance query into buildingAccessResolution.ts.
 * Public buildFacadeClearance; inputs WGS84 degrees and local east/south metres;
 * direction is the unit tangent, outward normal is (-dirZ,dirX).
 * Invariants: preserve 2 m cap, 0.25 m reserve, shared widths, bridge/path ownership
 * and all source coordinates. Index every finite segment; oversized bounds use
 * exact fallback scanning, never silent clipping. Invalid numeric frames throw.
 * R40 replaces isotropic closest-road distance (which falsely blocks outward
 * routes due to roads behind or beside the facade) with the actual swept rectangle.
 * Limits: protected source capsules are conservative approximations; no grant of
 * stairs on mapped pedestrian paths or claim of continuous real-world clearance.
 * Knowledge consolidated-repair-working.md; CHANGELOG.md. R40 candidate.
 */
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import {isAlbertMappedSidewalk} from '../world/albertStreetEvidence.ts';
import {getEffectiveRoadWidth} from './roadDimensionPolicy.ts';
import {safeEntryCorridorDepth} from './entryCorridorDistance.ts';
type Segment={ax:number;az:number;bx:number;bz:number;radius:number};
type Cells={x0:number;x1:number;z0:number;z1:number};
const CELL=32,MAX_PROJECTION=2,RESERVE=.25,MAX_CELLS=4096;

/** A conservative box only selects candidates; exact geometry decides clearance. */
function cellRange(x0:number,x1:number,z0:number,z1:number):Cells{
 const range={x0:Math.floor(x0/CELL),x1:Math.floor(x1/CELL),z0:Math.floor(z0/CELL),z1:Math.floor(z1/CELL)};
 if(!Object.values(range).every(Number.isSafeInteger))throw Error('Invalid facade spatial bounds');
 return range;
}
function excessive(c:Cells):boolean{
 return (c.x1-c.x0+1)*(c.z1-c.z0+1)>MAX_CELLS;
}

/** Build once per construction batch; do not mutate source road records. */
export function buildFacadeClearance(roads:readonly NarcoRoad[],lat:number,lon:number,my:number,mx:number,protectPaths=false){
 if(![lat,lon,my,mx].every(Number.isFinite)||my<=0||mx<=0)throw Error('Invalid facade coordinate chart');
 const cells=new Map<string,Segment[]>(),all:Segment[]=[],oversized:Segment[]=[];
 for(const r of roads){
  // Keep the prior ownership contract, including reviewed mapped paths and
  // grade-separated bridges; direct support on sidewalks is a separate concern.
  if(r.bridge||(!protectPaths&&['footway','path','steps','cycleway','pedestrian'].includes(r.highway)&&!isAlbertMappedSidewalk(r)))continue;
  // A source record without a segment has no finite corridor to index.
  if(r.coords.length<2)continue;
  const radius=getEffectiveRoadWidth(r)/2+RESERVE;
  for(let i=1;i<r.coords.length;i++){
   const a=r.coords[i-1],b=r.coords[i];
   const s={ax:(a[1]-lon)*mx,az:-(a[0]-lat)*my,bx:(b[1]-lon)*mx,bz:-(b[0]-lat)*my,radius};
   if(!Object.values(s).every(Number.isFinite)||radius<=0)throw Error('Invalid facade road segment: '+r.id);
   all.push(s);
   const range=cellRange(Math.min(s.ax,s.bx)-radius,Math.max(s.ax,s.bx)+radius,Math.min(s.az,s.bz)-radius,Math.max(s.az,s.bz)+radius);
   // Long source segments must still be checked without allocating an enormous
   // rectangle of mostly empty cells. Exact fallback is bounded by source size.
   if(excessive(range)){oversized.push(s);continue;}
   for(let x=range.x0;x<=range.x1;x++)for(let z=range.z0;z<=range.z1;z++){
    const key=x+'_'+z,list=cells.get(key)??[];list.push(s);cells.set(key,list);
   }
  }
 }
 return (x:number,z:number,dirX:number,dirZ:number,halfEntrance:number):number=>{
  if(![x,z,dirX,dirZ,halfEntrance].every(Number.isFinite)||halfEntrance<0||Math.abs(Math.hypot(dirX,dirZ)-1)>1e-8)
   throw Error('Invalid facade clearance query');
  // Query the full oriented sweep's AABB, including both jambs and the actual
  // outward normal. Roads behind or beside this finite rectangle are not in its path.
  const corners=[-halfEntrance,halfEntrance].flatMap(a=>[0,MAX_PROJECTION].map(out=>({x:x+dirX*a-dirZ*out,z:z+dirZ*a+dirX*out})));
  const range=cellRange(Math.min(...corners.map(p=>p.x)),Math.max(...corners.map(p=>p.x)),Math.min(...corners.map(p=>p.z)),Math.max(...corners.map(p=>p.z)));
  const candidates=new Set<Segment>(excessive(range)?all:oversized);
  if(!excessive(range))for(let gx=range.x0;gx<=range.x1;gx++)for(let gz=range.z0;gz<=range.z1;gz++)
   for(const s of cells.get(gx+'_'+gz)??[])candidates.add(s);
  let available=MAX_PROJECTION;
  for(const s of candidates){
   // Transform each exact finite centerline into doorway-relative along/out
   // coordinates. The capsule radius already contains the preserved reserve.
   const ax=s.ax-x,az=s.az-z,bx=s.bx-x,bz=s.bz-z;
   available=safeEntryCorridorDepth({ax:ax*dirX+az*dirZ,ay:-ax*dirZ+az*dirX,bx:bx*dirX+bz*dirZ,by:-bx*dirZ+bz*dirX},halfEntrance,s.radius,available);
   if(available===0)break;
  }
  return available;
 };
}

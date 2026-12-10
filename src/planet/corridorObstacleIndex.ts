/**
 * File: corridorObstacleIndex.ts — chunk-local finite obstacle broad phase.
 * L3 pure local east/south metre AABBs. Consumer roundaboutApproachSidewalks.ts;
 * test roundabout-approach-sidewalks.ts. Public Bounds, CorridorObstacleIndex.
 * Inclusive exact overlap; 32m cells, oversized fallback, no source mutation,
 * IO, mesh or collision policy changes. Invalid bounds throw RangeError.
 * Chunk-lifetime memory; deterministic. v0.1.72, core-dependencies.md.
 */
export type Bounds={minX:number;maxX:number;minZ:number;maxZ:number};
const CELL=32,LIMIT=256;
const overlap=(a:Bounds,b:Bounds)=>a.minX<=b.maxX&&a.maxX>=b.minX&&a.minZ<=b.maxZ&&a.maxZ>=b.minZ;
function cells(b:Bounds):[number,number,number,number]|null{
 if(![b.minX,b.maxX,b.minZ,b.maxZ].every(Number.isFinite)||b.minX>b.maxX||b.minZ>b.maxZ)throw RangeError('Invalid obstacle bounds');
 const x0=Math.floor(b.minX/CELL),x1=Math.floor(b.maxX/CELL),z0=Math.floor(b.minZ/CELL),z1=Math.floor(b.maxZ/CELL);
 return [x0,x1,z0,z1].every(Number.isSafeInteger)&&(x1-x0+1)*(z1-z0+1)<=LIMIT?[x0,x1,z0,z1]:null;
}
export class CorridorObstacleIndex{
 private grid=new Map<string,Bounds[]>();private large:Bounds[]=[];private all:Bounds[]=[];
 constructor(obstacles:readonly Bounds[]){
  for(const source of obstacles){const b={...source},c=cells(b);this.all.push(b);
   if(!c){this.large.push(b);continue;}
   for(let x=c[0];x<=c[1];x++)for(let z=c[2];z<=c[3];z++){const k=x+','+z,a=this.grid.get(k);if(a)a.push(b);else this.grid.set(k,[b]);}
  }
 }
 /** Exact overlap after bounded candidate lookup; oversized queries scan all. */
 intersects(b:Bounds):boolean{
  const c=cells(b);if(!c)return this.all.some(a=>overlap(a,b));
  if(this.large.some(a=>overlap(a,b)))return true;
  for(let x=c[0];x<=c[1];x++)for(let z=c[2];z<=c[3];z++)if(this.grid.get(x+','+z)?.some(a=>overlap(a,b)))return true;
  return false;
 }
}

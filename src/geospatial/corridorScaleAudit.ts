/**
 * File: src/geospatial/corridorScaleAudit.ts
 * Purpose: audit physical corridor space from persistent road and building coordinates.
 * Responsibilities: project source geometry to a WGS84 tangent plane; sample finite
 * cross-sections; identify centreline/footprint conflicts and nearest mapped boundaries.
 * Non-responsibilities: surveyed curb widths, automatic relocation, runtime collision,
 * rendering, geographic acquisition or correction of the original source.
 * Layer: L2 construction/engineering diagnostics; immutable inputs, transient results.
 * Depends on: src/geodesy/wgs84.ts, src/world/worldRegistryTypes.ts.
 * Consumed by: tests/downtown-scale.ts, tests/albert-street-evidence.ts.
 * Public surface: auditCorridorScale, CorridorScaleSample.
 * Units: WGS84 degrees, ENU metres, along-centreline metres; local tangent approximation.
 * Samples include interpolated source coordinates for evidence-window filtering.
 * Contracts: exact source IDs preserved; missing boundary is null, never zero;
 * centreline inside a mapped polygon is reported independently of boundary distance.
 * Deterministic, synchronous, read-only; no IO or gameplay dependencies.
 * Limits: sampled rather than exhaustive polygon intersection; building outlines
 * may represent roof overhangs; road edge/sidewalk/parcel boundaries are not inferred.
 * Failure: invalid/degenerate road or sampling parameters throw explicit errors.
 * Tests: tests/downtown-scale.ts. Knowledge: .aistudio/knowledge/project_engineering_reference/artifacts/world-reconstruction.md;
 * CHANGELOG.md (0.1.8-alpha). Status: implemented, validation pending.
 */
import {geodeticToEcef,getEnuBasis} from '../geodesy/wgs84.ts';
import type {NarcoBuilding,NarcoRoad} from '../world/worldRegistryTypes.ts';

type Point={x:number;y:number};
type Ring={id:string;points:Point[];minX:number;maxX:number;minY:number;maxY:number};
export interface CorridorScaleSample {
  alongM:number;
  latDeg:number;
  lonDeg:number;
  leftM:number|null;
  rightM:number|null;
  insideIds:string[];
}
const cross=(a:Point,b:Point)=>a.x*b.y-a.y*b.x;

/** Project coordinates independently of mesh dimensions and atlas zoom. */
function projector(lat:number,lon:number){
  const anchor=geodeticToEcef(lat,lon,0),{east,north}=getEnuBasis(lat,lon);
  return ([la,lo]:readonly [number,number]):Point=>{
    const p=geodeticToEcef(la,lo,0),x=p.x-anchor.x,y=p.y-anchor.y,z=p.z-anchor.z;
    return {x:x*east.x+y*east.y+z*east.z,y:x*north.x+y*north.y+z*north.z};
  };
}

/** Return ray/finite-edge intersections; use a half-open endpoint convention
 * so a shared polygon vertex is not counted twice by the inside test. */
function boundaryHits(p:Point,n:Point,ring:Ring):number[]{
  const hits:number[]=[];
  for(let i=0;i<ring.points.length;i++){
    const a=ring.points[i],b=ring.points[(i+1)%ring.points.length];
    const v={x:b.x-a.x,y:b.y-a.y},w={x:a.x-p.x,y:a.y-p.y};
    const den=cross(n,v);
    if(Math.abs(den)<1e-9)continue;
    const t=cross(w,v)/den,u=cross(w,n)/den;
    if(u>=0&&u<1)hits.push(t);
  }
  return hits;
}

/** Sample every nondegenerate source segment at <=stepM midpoint intervals.
 * Search only within a finite distance on each side, but retain all polygon
 * crossings for an accurate parity test even if the exit is beyond that limit. */
export function auditCorridorScale(road:NarcoRoad,buildings:readonly NarcoBuilding[],stepM=1,maxBoundaryM=30){
  if(road.coords.length<2||!Number.isFinite(stepM)||stepM<=0||!Number.isFinite(maxBoundaryM)||maxBoundaryM<=0)
    throw new Error('Invalid corridor audit input: '+road.id);
  if(road.coords.some(p=>p.some(x=>!Number.isFinite(x))))
    throw new Error('Nonfinite corridor coordinate: '+road.id);
  const project=projector(...road.coords[0]),points=road.coords.map(project);
  // Deduplicate exact source IDs across persisted chunk copies, not coordinates.
  const rings:Ring[]=[];
  const seen=new Set<string>();
  for(const b of buildings){
    if(seen.has(b.id)||b.footprint.length<3)continue;
    seen.add(b.id);
    const p=b.footprint.map(project);
    const xs=p.map(v=>v.x),ys=p.map(v=>v.y);
    rings.push({id:b.id,points:p,minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)});
  }
  const samples:CorridorScaleSample[]=[];
  let lengthM=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
    if(len<.001)continue;
    const n={x:-dy/len,y:dx/len},count=Math.ceil(len/stepM);
    for(let j=0;j<count;j++){
      const f=(j+.5)/count,p={x:a.x+f*dx,y:a.y+f*dy};
      let leftM:number|null=null,rightM:number|null=null;
      const insideIds:string[]=[];
      // Bounding-box rejection cannot remove a polygon containing the sample,
      // or a polygon intersecting the finite left/right measurement ray.
      for(const ring of rings){
        if(p.x+maxBoundaryM<ring.minX||p.x-maxBoundaryM>ring.maxX||
           p.y+maxBoundaryM<ring.minY||p.y-maxBoundaryM>ring.maxY)continue;
        const hits=boundaryHits(p,n,ring);
        if(hits.filter(t=>t>0).length%2===1||hits.some(t=>Math.abs(t)<1e-6))insideIds.push(ring.id);
        for(const t of hits){
          if(t>=0&&t<=maxBoundaryM&&(leftM===null||t<leftM))leftM=t;
          if(t<=0&&-t<=maxBoundaryM&&(rightM===null||-t<rightM))rightM=-t;
        }
      }
      // Retain source-space location, allowing a recorded HUD window to be
      // selected without interpreting approximate along-distance as latitude.
      const start=road.coords[i-1],end=road.coords[i];
      samples.push({alongM:lengthM+f*len,latDeg:start[0]+f*(end[0]-start[0]),
        lonDeg:start[1]+f*(end[1]-start[1]),leftM,rightM,insideIds:insideIds.sort()});
    }
    lengthM+=len;
  }
  if(!samples.length)throw new Error('Degenerate corridor: '+road.id);
  return {roadId:road.id,lengthM,samples};
}

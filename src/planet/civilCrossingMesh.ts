/**
 * File: src/planet/civilCrossingMesh.ts — emitted road crossing paint adapter.
 * L3 presentation; appends to caller-owned white paint buffers only.
 * Depends on civilConstructionPlan.ts, civilCrossingProjection.ts,
 * civilFootprintGeometry.ts, ../world/civilSourceEvidence.ts; structural
 * roadSurfaceTriangles.ts / pedestrianDeckSupport.ts / chunkGeometryUtils.ts
 * contracts. Consumer chunkRoadBuilder.ts; tests/resident-civil-crossings.ts.
 * Public emitCivilCrossingPaint, CivilCrossingAudit. Local east/up/south
 * metres, geographic support [lat,lon,ASL], caller's mean Earth radius.
 * Invert the exact existing support projection; only actual non-elevated
 * ordinary road/roundabout top triangles own paint. No new collision/roads,
 * grade survey, curb ramps, source mutation or IO. Caller passes active
 * source evidence independently of whole-road ownership. Unknown width or style is reported; a matching native footway type estimate
 * is admitted only for explicitly styled paint and recorded in the audit.
 * Exact source-node binding: civilCrossingSourceBinding.ts. Grade agreement uses a provisional
 * 0.4m ground tolerance; actual surveyed grade remains required.
 * Limitations: no node-only crossings, styles other than zebra/ladder, junction disks,
 * culverts, bridge decks or full multi-owner overlap resolution. Staged.
 */
import type {CivilSourceEvidence,CivilSourceCoordinate} from '../world/civilSourceEvidence.ts';
import {civilArea} from './civilFootprintGeometry.ts';
import {planCivilConstruction,type CivilPlanIssue} from './civilConstructionPlan.ts';
import {projectCivilCrossing,type CivilRoadTriangle,type CivilPaintTriangle} from './civilCrossingProjection.ts';
import {bindCivilCrossingRoads} from './civilCrossingSourceBinding.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
type Vertex=readonly [number,number,number];
type GeoTriangle=readonly [Vertex,Vertex,Vertex];
type GroundStrip={kind:string;sourceRoadIds?:readonly string[];isElevated?:boolean;excludeFromSpawn?:boolean;solidThicknessM?:number;nonEnterableCover?:boolean;triangles?:readonly GeoTriangle[]};
type Buffer={pos:number[];norm:number[];uv:number[]};
type Chart={lat:number;lon:number;my:number;mx:number;radiusM:number};
export type CivilCrossingAudit={sourceRecords:number;paintedSourceIds:string[];paintTriangles:number;estimatedWidthSourceIds?:string[];issues:CivilPlanIssue[]};
type Bounds={minX:number;maxX:number;minZ:number;maxZ:number};
const bounds=(p:readonly {x:number;z:number}[]):Bounds=>({minX:Math.min(...p.map(q=>q.x)),maxX:Math.max(...p.map(q=>q.x)),minZ:Math.min(...p.map(q=>q.z)),maxZ:Math.max(...p.map(q=>q.z))});
const overlap=(a:Bounds,b:Bounds)=>a.minX<b.maxX&&b.minX<a.maxX&&a.minZ<b.maxZ&&b.minZ<a.maxZ;

/** Ground pavement support is the authoritative emitted top. Exclude
 * all elevated/covered surfaces and every nonvehicle support type. */
function localTriangles(strips:readonly GroundStrip[],chart:Chart){
 const entries:{tri:CivilRoadTriangle;box:Bounds;sourceRoadIds:readonly string[]}[]=[];
 for(const s of strips){
  if(s.isElevated||s.excludeFromSpawn||s.solidThicknessM||s.nonEnterableCover||!(s.kind==='road'||s.kind==='roundabout'))continue;
  for(const tri of s.triangles??[]){
   const q=tri.map(([lat,lon,asl])=>{
    const x=(lon-chart.lon)*chart.mx,z=(chart.lat-lat)*chart.my;
    return {x,z,y:asl-(x*x+z*z)/(2*chart.radiusM)};
   }) as unknown as CivilRoadTriangle;
   if(!q.every(p=>[p.x,p.y,p.z].every(Number.isFinite)))throw Error('Nonfinite emitted crossing support');
   if(Math.abs(civilArea(q))>1e-9)entries.push({tri:q,box:bounds(q),sourceRoadIds:s.sourceRoadIds??[]});
  }
 }
 return entries;
}

/** Append a single actual nondegenerate upward paint triangle. Never
 * register support or change any caller-owned surface geometry. */
function append(buf:Buffer,t:CivilPaintTriangle):void{
 const [a,b,c]=t,ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
 const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,n=Math.hypot(nx,ny,nz);
 if(!Number.isFinite(n)||ny<=0)throw Error('Invalid civil paint normal');
 for(const p of t){buf.pos.push(p.x,p.y,p.z);buf.norm.push(nx/n,ny/n,nz/n);buf.uv.push(p.x/8,p.z/8);}
}

/** Process only explicit crossing lines near actual emitted pavement.
 * Return an audit rather than silently equating missing evidence with
 * a successful crossing. All plans are checked before appending paint. */
export function emitCivilCrossingPaint(buf:Buffer,records:readonly CivilSourceEvidence[],strips:readonly GroundStrip[],chart:Chart,sampleElevation:(lat:number,lon:number)=>number,sourceRoads?:readonly NarcoRoad[]):CivilCrossingAudit{
 const audit:CivilCrossingAudit={sourceRecords:0,paintedSourceIds:[],paintTriangles:0,issues:[]};
 if(!records.length)return audit;
 if(![chart.lat,chart.lon,chart.my,chart.mx,chart.radiusM].every(Number.isFinite)||chart.my<=0||chart.mx<=0||chart.radiusM<=0)throw RangeError('Invalid civil crossing chart');
 if(buf.pos.length%9||buf.norm.length!==buf.pos.length||buf.uv.length!==buf.pos.length/3*2)throw Error('Invalid civil paint buffer');
 const project=([lat,lon]:CivilSourceCoordinate)=>({x:(lon-chart.lon)*chart.mx,z:(chart.lat-lat)*chart.my});
 const road=localTriangles(strips,chart);
 if(!road.length)return audit;
 const crossingRecords=records.filter(r=>r.roles.includes('crossing')||r.roles.includes('crossing_restriction'));
 // Only process source records whose geographic bounds could touch one of
 // this owner's actual pavement triangles. Padding admits unknown width
 // for diagnostics, not for geometry. Admission later requires source width.
 let work=0;
 const relevant=crossingRecords.filter(r=>{
  const points=r.coordinates.filter((p):p is CivilSourceCoordinate=>p!==null).map(project);
  if(!points.length)return false;
  const b=bounds(points),e=100;
  return road.some(q=>{if(++work>8_000_000)throw Error('Civil crossing candidate budget exceeded');return overlap({minX:b.minX-e,maxX:b.maxX+e,minZ:b.minZ-e,maxZ:b.maxZ+e},q.box);});
 });
 // Include exact associated crossing nodes even if a different part of
 // a multi-carriageway path is outside the current owner's local bounds.
 const linkedRefs=new Set(relevant.filter(r=>r.sourceType==='way').flatMap(r=>r.nodeRefs));
 const present=new Set(relevant.map(r=>r.id));
 for(const r of crossingRecords)if(r.sourceType==='node'&&linkedRefs.has(r.sourceId)&&!present.has(r.id)){relevant.push(r);present.add(r.id);}
 audit.sourceRecords=relevant.length;
 // Legacy fixture callers omit sourceRoads; native production calls bind
 // all paint to exact source-node road owners, not arbitrary overlaps.
 const bindings=new Map(sourceRoads?relevant.filter(r=>r.geometryKind==='line').map(r=>[r.id,bindCivilCrossingRoads(r,sourceRoads)] as const):[]);
 const plan=planCivilConstruction(relevant,project,r=>bindings.get(r.id)?.estimateWidthM??null);audit.issues.push(...plan.issues);
 const pending:CivilPaintTriangle[]=[];
 for(const path of plan.paths){
  if(!(path.marking==='zebra'||path.marking==='ladder')||path.role!=='crossing')continue;
  const binding=bindings.get(path.id);
  if(sourceRoads&&!binding?.roadIds.size){audit.issues.push({id:path.id,reason:'no exact ground carriageway association'});continue;}
  const b=bounds(path.sections.flatMap(s=>[s.left,s.right]));
  const candidates=road.filter(q=>overlap(b,q.box)&&(!sourceRoads||q.sourceRoadIds.some(id=>binding?.roadIds.has(id)))).map(q=>q.tri);
  const paint=projectCivilCrossing(path,candidates,p=>{
   const lat=chart.lat-p.z/chart.my,lon=chart.lon+p.x/chart.mx;
   const ground=sampleElevation(lat,lon),asl=p.y+(p.x*p.x+p.z*p.z)/(2*chart.radiusM);
   if(!Number.isFinite(ground))throw Error('Nonfinite crossing ground sample '+path.id);
   return Math.abs(asl-ground)<=.4;
  });
  if(!paint.length){audit.issues.push({id:path.id,reason:'no compatible emitted pavement for explicit crossing style'});continue;}
  audit.paintedSourceIds.push(path.id);
  if(path.widthBasis==='path-type-estimate')(audit.estimatedWidthSourceIds??=[]).push(path.id);
  pending.push(...paint);
  if(pending.length>12000)throw Error('Civil crossing paint output budget exceeded');
 }
 // A later source failure cannot leave an earlier partial paint append.
 for(const tri of pending)append(buf,tri);
 audit.paintTriangles=pending.length;
 return audit;
}

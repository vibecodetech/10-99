/**
 * File: src/planet/civilGroundReplacement.ts — atomic reviewed ground batch swap.
 * L3 construction adapter; caller owns all geometry buffers, strips and disks.
 * Depends on civilGroundAssemblyCodec.ts, civilGroundCoverage.ts,
 * civilPhysicalBuffer.ts, civilFootprintGeometry.ts, civilCrossingSurfaceOwnership.ts,
 * ../world/civilGroundAssembly.ts. Consumer chunkRoadBuilder.ts (staged wiring).
 * Public replaceReviewedCivilGround, CivilGroundAudit, CivilGroundTargets.
 * Local metres and WGS84 degrees/ASL. Only whole self-contained reviewed
 * ground batches; bridge/culvert/monument/foreign ownership blocks activation.
 * Validate all legacy mesh/support coverage and all native geometry/materials
 * before any write. Native markings have no collision. Missing review keeps
 * legacy untouched with explicit status; invalid review throws, not fallback.
 * No cross-chunk polygon reconciliation, survey, source mutation or IO.
 * Tests civil-ground-replacement.ts; knowledge notes/continuation.md. Staged.
 */
import type {CivilGroundAssembly,CivilGroundMaterial} from '../world/civilGroundAssembly.ts';
import {decodeCivilGroundMesh,groundLocal,requireGroundChart} from './civilGroundAssemblyCodec.ts';
import {CivilGroundCoverage,rejectCivilOverlaps,rejectCivilObstacles} from './civilGroundCoverage.ts';
import {packCivilPhysicalMesh,type CivilBuffer,type CivilPhysicalChart,type CivilGeoTriangle,type CivilPhysicalStrip} from './civilPhysicalBuffer.ts';
import type {CivilMeshTriangle} from './civilPhysicalMesh.ts';
import {civilArea,intersectCivilConvex,type CivilXZ} from './civilFootprintGeometry.ts';
import {paintPlaneHeight} from './civilCrossingSurfaceOwnership.ts';
type BufferKey=CivilGroundMaterial|'laneWhite'|'laneYellow';
const keys:readonly BufferKey[]=['asphalt','unpaved','concreteRoad','curb','redCurb','yellowCurb','turf','laneWhite','laneYellow'];
type LegacySupport={kind:string;isElevated?:boolean;excludeFromSpawn?:boolean;solidThicknessM?:number;nonEnterableCover?:boolean;triangles?:readonly CivilGeoTriangle[]};
export type CivilGroundTargets<S extends LegacySupport,D extends LegacySupport>={buffers:Record<BufferKey,CivilBuffer>;strips:S[];disks:D[]};
export type CivilGroundScope={chunkId:string;roadIds:readonly string[];junctionKeys:readonly string[];roundaboutIds:readonly string[];foreignOwners:boolean;protectedStructures:boolean;
 bounds:{minLat:number;maxLat:number;minLon:number;maxLon:number};obstacles:readonly (readonly CivilXZ[])[]};
export type CivilGroundAudit={status:'absent'|'blocked'|'replaced';reason:string;topTriangles:number;wallTriangles:number;markingTriangles:number;removedSupportRecords:number};
const audit=(status:CivilGroundAudit['status'],reason:string):CivilGroundAudit=>({status,reason,topTriangles:0,wallTriangles:0,markingTriangles:0,removedSupportRecords:0});
const stable=(a:readonly string[])=>JSON.stringify([...new Set(a)].sort());
function requireIDs(a:readonly string[],label:string):void{
 if(!Array.isArray(a)||a.some(x=>typeof x!=='string'||!x.trim())||new Set(a).size!==a.length)throw Error('Invalid civil ground '+label);
}
function checkBuffer(b:CivilBuffer):void{
 if(b.pos.length%9||b.norm.length!==b.pos.length||b.uv.length!==b.pos.length/3*2||!b.pos.every(Number.isFinite)||!b.norm.every(Number.isFinite)||!b.uv.every(Number.isFinite))throw Error('Invalid civil ground target buffer');
}
/** Native markings are already reviewed finite paint triangles. Enforce
 * full road coverage and 0–2cm lift over actual road, no paint slab/support. */
function appendMarking(buf:CivilBuffer,t:CivilMeshTriangle,roads:readonly CivilMeshTriangle[],cover:CivilGroundCoverage):void{
 if(civilArea(t)>=-1e-9||!cover.covers(t))throw Error('Civil marking outside native carriageway');
 for(const road of roads){
  const ring=intersectCivilConvex(t,road);
  for(const p of ring){const lift=paintPlaneHeight(t,p)-paintPlaneHeight(road,p);if(lift<-.00001||lift>.02001)throw Error('Civil marking height mismatch');}
 }
 const [a,b,c]=t,ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
 const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,len=Math.hypot(nx,ny,nz);
 if(!Number.isFinite(len)||ny<=0)throw Error('Invalid native marking normal');
 for(const p of t){buf.pos.push(p.x,p.y,p.z);buf.norm.push(nx/len,ny/len,nz/len);buf.uv.push(p.x/8,p.z/8);}
}
/** Replace a complete compatible ground batch, not a single ribbon. All
 * preparations and coverage proofs precede mutating any caller-owned array.
 * The adapter is deliberately conservative: no reviewed input or incomplete
 * resident ownership is not permission to remove existing geometry. */
export function replaceReviewedCivilGround<S extends LegacySupport,D extends LegacySupport>(asset:CivilGroundAssembly|undefined,scope:CivilGroundScope,chart:CivilPhysicalChart,target:CivilGroundTargets<S,D>,makeStrip:(s:CivilPhysicalStrip)=>S):CivilGroundAudit{
 if(!asset)return audit('absent','No reviewed native ground assembly');
 requireGroundChart(chart);
 if(asset.schema!==1||asset.chunkId!==scope.chunkId||!asset.reviewReference?.trim()||!asset.markingReviewReference?.trim())throw Error('Invalid civil ground review identity');
 for(const [name,ids] of [['sources',asset.sourceIds],['roads',asset.roadIds],['junctions',asset.junctionKeys],['roundabouts',asset.roundaboutIds]] as const)requireIDs(ids,name);
 if(scope.foreignOwners||stable(asset.roadIds)!==stable(scope.roadIds)||stable(asset.junctionKeys)!==stable(scope.junctionKeys)||stable(asset.roundaboutIds)!==stable(scope.roundaboutIds))return audit('blocked','Reviewed ground ownership differs from active whole-way scope');
 if(scope.protectedStructures||[...target.strips,...target.disks].some(s=>s.isElevated||s.excludeFromSpawn||s.solidThicknessM||s.nonEnterableCover||!['road','sidewalk','median','roundabout','junction'].includes(s.kind)))return audit('blocked','Protected or grade-separated geometry belongs to this batch');
 if(!asset.tops.length||asset.tops.length>12000||asset.walls.length>24000||asset.removals.length>12000||asset.markings.length>12000)throw Error('Invalid civil ground asset cardinality');
 const ids=new Set(asset.sourceIds);
 if([...asset.tops,...asset.walls,...asset.markings].some(t=>!ids.has(t.sourceId)))throw Error('Civil ground source reference unresolved');
 // A whole-way batch may cross chunk boundaries. Until neighboring owners
 // have a coordinated persisted replacement, never apply one-sided changes.
 const b=scope.bounds;
 if(![b.minLat,b.maxLat,b.minLon,b.maxLon].every(Number.isFinite)||b.minLat>=b.maxLat||b.minLon>=b.maxLon)throw Error('Invalid civil ground scope bounds');
 const interior=(p:CivilXZ)=>{const lat=chart.lat-p.z/chart.my,lon=chart.lon+p.x/chart.mx;return lat>b.minLat+1e-9&&lat<b.maxLat-1e-9&&lon>b.minLon+1e-9&&lon<b.maxLon-1e-9;};
 const mesh=decodeCivilGroundMesh(asset,chart),tops=mesh.tops.map(t=>t.triangle);
 const removals=asset.removals.map(r=>{
  if(!r.reference?.trim()||r.triangle.length!==3)throw Error('Unreviewed civil ground removal');
  return r.triangle.map(([lat,lon])=>groundLocal([lat,lon,0],chart));
 });
 const markings=asset.markings.map(m=>{
  if(!['white','yellow'].includes(m.color)||m.triangle.length!==3)throw Error('Invalid native ground marking');
  return {color:m.color,triangle:m.triangle.map(p=>groundLocal(p,chart)) as unknown as CivilMeshTriangle};
 });
 if([...tops,...mesh.walls.map(w=>w.triangle),...removals,...markings.map(m=>m.triangle)].some(t=>!t.every(interior)))return audit('blocked','Reviewed geometry crosses the self-contained chunk boundary');
 rejectCivilOverlaps([...tops,...removals],'native ground or removal polygons');
 rejectCivilOverlaps(markings.map(m=>m.triangle),'native marking polygons');
 rejectCivilObstacles(tops,scope.obstacles,'protected building/water footprint');
 const coverage=new CivilGroundCoverage([...tops,...removals]),topCoverage=new CivilGroundCoverage(tops);
 for(const wall of mesh.walls)if(!topCoverage.covers(wall.triangle))throw Error('Native wall is detached from physical surface');
 // Validate every existing emitted buffer and registered support triangle.
 // An absent triangle record is not a license to erase analytic support.
 for(const key of keys){
  const buf=target.buffers[key];checkBuffer(buf);
  for(let i=0;i<buf.pos.length;i+=9){
   const tri=[0,3,6].map(j=>({x:buf.pos[i+j],z:buf.pos[i+j+2]}));
   if(!tri.every(interior))return audit('blocked','Legacy ground geometry extends across chunk boundary');
   if(!coverage.covers(tri))return audit('blocked','Legacy ground geometry not fully covered by reviewed replacement/removal');
  }
 }
 for(const s of [...target.strips,...target.disks]){
  if(!s.triangles?.length)return audit('blocked','Legacy support lacks exact triangles');
  for(const t of s.triangles){const tri=t.map(p=>groundLocal(p,chart));if(!tri.every(interior)||!coverage.covers(tri))return audit('blocked','Legacy support not fully covered by reviewed replacement/removal');}
 }
 const batch=packCivilPhysicalMesh(mesh,chart),next=new Map<BufferKey,CivilBuffer>();
 for(const key of keys)next.set(key,{pos:[],norm:[],uv:[]});
 for(const [material,buf] of batch.buffers){if(!next.has(material as BufferKey))throw Error('Unknown native buffer material');next.set(material as BufferKey,buf);}
 const roads=mesh.tops.filter(t=>t.role==='road').map(t=>t.triangle),roadCoverage=new CivilGroundCoverage(roads);
 if(markings.length*roads.length>2_000_000)throw Error('Native marking support budget exceeded');
 for(const m of markings)appendMarking(next.get(m.color==='white'?'laneWhite':'laneYellow')!,m.triangle,roads,roadCoverage);
 const strips=batch.strips.map(makeStrip); // callback is pure and must finish before swap
 const removedSupportRecords=target.strips.length+target.disks.length;
 // The final phase consists only of array reference replacements and no
 // geometry computations. No legacy wall, paint, strip or disk survives.
 for(const key of keys){const dst=target.buffers[key],src=next.get(key)!;dst.pos=src.pos;dst.norm=src.norm;dst.uv=src.uv;}
 target.strips.length=0;for(const s of strips)target.strips.push(s);
 target.disks.length=0;
 return {status:'replaced',reason:asset.reviewReference,topTriangles:mesh.tops.length,wallTriangles:mesh.walls.length,markingTriangles:markings.length,removedSupportRecords};
}

/**
 * File: src/planet/chunkMilepostBuilder.ts — grounded mapped milepost assembly.
 * L3 geometry; manager owns meshes, sign atlas and solid collision records.
 * Depends on chunkGeometryUtils.ts, buildingNameSigns.ts, chunkCorridorTypes.ts,
 * propBuildingClearance.ts, constructionElevationMemo.ts, worldRegistryTypes.ts,
 * worldCollisionSystem.ts, constants.ts. Public buildChunkMileposts.
 * WGS84 degrees, local metres, ASL, clockwise compass degrees.
 * Explicit point/label/facing only; reject unsafe overlap without relocation.
 * Provisional sign dimensions and facing interpretation; no survey or IO.
 * R111: optional shared resident architecture clearance context; owner POI
 * emission unchanged. No evidence of surveyed sign positions.
 * Deterministic; unresolved records reported; tests dimensional-inspection.ts.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.43; validation pending.
 */
import {createPosNormUvBuf,pushBox,toBufferGeometry} from './chunkGeometryUtils.ts';
import type {BuildingNameSign} from './buildingNameSigns.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
import {getEffectiveRoadWidth,pointToSegmentDist2D,type ResolvedChunkCorridor} from './chunkCorridorTypes.ts';
import type {ResidentArchitectureContext} from './residentRoadBuildingContext.ts';
import {buildPropBuildingClearance} from './propBuildingClearance.ts';
import type {ElevationSampler} from './constructionElevationMemo.ts';
import type {BuildingCollider} from './worldCollisionSystem.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';
export function buildChunkMileposts(chunk:NarcoChunkData,lat:number,lon:number,my:number,mx:number,pipeline:ElevationSampler,corridor:ResolvedChunkCorridor,clearance:ResidentArchitectureContext=chunk){
 const buffer=createPosNormUvBuf(),signs:BuildingNameSign[]=[],colliders:BuildingCollider[]=[],unresolved:string[]=[];
 if(!chunk.pois.some(p=>p.kind==='highway_milepost'))return {geometry:null,signs,colliders,unresolved};
 // Boundary-spanning signs use shared occupancy but local POI emission.
 const clear=buildPropBuildingClearance(clearance.buildings,lat,lon,my,mx);
 const point=(la:number,lo:number)=>({x:(lo-lon)*mx,z:-(la-lat)*my});
 for(const p of chunk.pois){
  if(p.kind!=='highway_milepost')continue;
  const e=p.milepost;
  if(!e||!e.source||!Number.isFinite(e.mile)||e.mile<0||e.facingDeg===undefined||!Number.isFinite(e.facingDeg)||e.facingDeg<0||e.facingDeg>=360){unresolved.push(p.id+': missing explicit mile/facing');continue;}
  const {x,z}=point(p.lat,p.lon),asl=pipeline.sampleElevation(p.lat,p.lon);
  const blocked=clearance.roads.some(r=>r.coords.some((q,i)=>{
   if(!i)return false;const a=point(...r.coords[i-1]),b=point(...q);
   return pointToSegmentDist2D(x,z,a.x,a.z,b.x,b.z).dist<getEffectiveRoadWidth(r)/2+2;
  }));
  const wet=corridor.waterwaySegments.some(w=>pointToSegmentDist2D(x,z,w.a.e,w.a.s,w.b.e,w.b.s).dist<w.halfW+1);
  if(!Number.isFinite(asl)||asl<0||blocked||wet||!clear(x,z,.5)){unresolved.push(p.id+': unsafe source position; review required');continue;}
  const theta=e.facingDeg*Math.PI/180,nx=Math.sin(theta),nz=-Math.cos(theta),dx=nz,dz=-nx;
  const base=asl-(x*x+z*z)/(2*WGS84_MEAN_RADIUS),name='Mile '+e.mile;
  // Same oriented dimensions drive visible boxes and physical solid rings.
  const solid=(suffix:string,width:number,depth:number,bottom:number,top:number)=>{
   pushBox(buffer,x,base+(bottom+top)/2,z,nx,nz,width,top-bottom,depth);
   const ring=([[-1,-1],[1,-1],[1,1],[-1,1]] as const).map(([u,v])=>{
    const px=x+dx*u*width/2+nx*v*depth/2,pz=z+dz*u*width/2+nz*v*depth/2;
    return [lat-pz/my,lon+px/mx] as [number,number];
   });
   const lats=ring.map(q=>q[0]),lons=ring.map(q=>q[1]);
   colliders.push({id:p.id+suffix,name,ring,minLat:Math.min(...lats),maxLat:Math.max(...lats),minLon:Math.min(...lons),maxLon:Math.max(...lons),baseElevM:asl+bottom,roofElevM:asl+top});
  };
  solid('-post',.07,.07,0,1.65);solid('-board',.60,.04,1.25,1.65);
  signs.push({id:p.id,name,x:x+nx*.024,y:base+1.45,z:z+nz*.024,dx,dz,width:.58,height:.38});
 }
 return {geometry:toBufferGeometry(buffer),signs,colliders,unresolved};
}

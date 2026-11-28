/**
 * File: src/planet/raisedBuildingMass.ts — solid elevated architectural proxy.
 * L3 construction, caller owns aggregate walls/roofs/windows/collider/inspector.
 * Depends on worldRegistryTypes.ts, chunkBuildingSurfaces.ts, buildingRoofGeometry.ts,
 * chunkGeometryUtils.ts types, worldCollisionSystem.ts types, chunkBuildingDetails.ts
 * types, constants.ts, geodesy/wgs84.ts. Consumer chunkBuildingBuilder.ts.
 * Public emitRaisedBuildingMass. Local east/up/south metres and WGS84 ASL.
 * Invariant: never emit ground doors, foundation, ground slab or collision
 * below the supplied supporting podium. Preserve source footprint and peak
 * estimate in common datum; roof uses actual mesh support. No inferred rooms,
 * accessibility or real window claims; upper facade windows remain proxies.
 * Deterministic no IO; invalid dimensions fail explicitly.
 * Tests compound-building-massing.ts; Issue #1; CHANGELOG.md v0.1.23-alpha.
 * Status experimental, unsurveyed upper proxy.
 */
import type {NarcoBuilding} from '../world/worldRegistryTypes.ts';
import type {PosNormUvColBuf,PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {BuildingCollider} from './worldCollisionSystem.ts';
import type {BuildingInspectRecord} from './chunkBuildingDetails.ts';
import {pushWallQuad,pushWindowQuad} from './chunkBuildingSurfaces.ts';
import {emitBuildingRoof} from './buildingRoofGeometry.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import {geodesicDistanceMeters} from '../geodesy/wgs84.ts';
type Input={building:NarcoBuilding;lat:number;lon:number;my:number;mx:number;datumY:number;baseY:number;note:string;name:string};
export function emitRaisedBuildingMass(walls:PosNormUvColBuf,roofs:PosNormUvColBuf,windows:PosNormUvBuf,input:Input){
 const {building:b,lat,lon,my,mx,datumY,baseY,note,name}=input;
 const ring=b.footprint.map(([la,lo])=>({e:(lo-lon)*mx,s:-(la-lat)*my,lat:la,lon:lo}));
 if(ring.length>3&&Math.hypot(ring[0].e-ring.at(-1)!.e,ring[0].s-ring.at(-1)!.s)<.01)ring.pop();
 const peak=datumY+b.height,top=peak-.58,span=peak-baseY;
 if(ring.length<3||!Number.isFinite(span)||top<=baseY)throw Error('Invalid supported upper mass '+b.id);
 const area=ring.reduce((n,p,i)=>{const q=ring[(i+1)%ring.length];return n+p.e*q.s-q.e*p.s;},0);
 if(area>0)ring.reverse();
 const rgb=[.81,.75,.59] as const,levels=Math.max(1,Math.round((top-baseY)/3.25));
 for(let i=0;i<ring.length;i++){
  const a=ring[i],q=ring[(i+1)%ring.length],dx=q.e-a.e,dz=q.s-a.s,len=Math.hypot(dx,dz);
  if(len<.05)continue;
  pushWallQuad(walls,a.e,a.s,q.e,q.s,baseY,peak,0,len/4.2,0,span/4.2,...rgb,.90,1);
  // Preserve an explicitly decorative upper facade only. Do not imply that
  // the tower has physical rooms or glazing until actual reconstruction.
  if(b.height>21)continue;
  const ux=dx/len,uz=dz/len,nx=-uz,nz=ux,count=Math.min(40,Math.floor(len/3.5));
  for(let j=0;j<levels;j++)for(let k=0;k<count;k++){
   const along=(k+.5)*len/count,midY=baseY+(j+.56)*(top-baseY)/levels,h=1.25,w=1.16;
   const x=a.e+ux*along+nx*.06,z=a.s+uz*along+nz*.06;
   pushWindowQuad(windows,x-ux*w/2,midY-h/2,z-uz*w/2,x+ux*w/2,midY-h/2,z+uz*w/2,
    x+ux*w/2,midY+h/2,z+uz*w/2,x-ux*w/2,midY+h/2,z-uz*w/2);
  }
 }
 const center={e:(b.center[1]-lon)*mx,s:-(b.center[0]-lat)*my};
 const roof=emitBuildingRoof(roofs,{ring,eaves:ring,center,flat:true,baseY:top,peakY:peak,lat,lon,my,mx,rgb:[.66,.65,.61]});
 const minLat=Math.min(...ring.map(p=>p.lat)),maxLat=Math.max(...ring.map(p=>p.lat));
 const minLon=Math.min(...ring.map(p=>p.lon)),maxLon=Math.max(...ring.map(p=>p.lon));
 // Conservative lowest base across the complete footprint, not the child
 // terrain sample. This never introduces a ground-level collision volume.
 const curve=(p:{e:number;s:number})=>(p.e*p.e+p.s*p.s)/(2*WGS84_MEAN_RADIUS);
 const baseElevM=baseY+Math.min(...ring.map(curve)),roofElevM=Math.max(...roof.triangles.flatMap(t=>t.map(v=>v[2])));
 const collider:BuildingCollider={id:b.id,name,ring:ring.map(p=>[p.lat,p.lon]),minLat,maxLat,minLon,maxLon,baseElevM,roofElevM,roofTriangles:roof.triangles};
 const inspect:BuildingInspectRecord={id:b.id,name,semanticKind:'hotel',osmKind:b.kind,provenance:note+' · supported upper solid proxy; no constructed rooms or floors',lat:b.center[0],lon:b.center[1],
  widthM:geodesicDistanceMeters({latDeg:b.center[0],lonDeg:minLon},{latDeg:b.center[0],lonDeg:maxLon}),
  depthM:geodesicDistanceMeters({latDeg:minLat,lonDeg:b.center[1]},{latDeg:maxLat,lonDeg:b.center[1]}),
  heightM:span,levels,constructedLevels:0,floorHeightM:(top-baseY)/levels,doorHeightM:0,baseElevM,roofElevM};
 return {collider,inspect};
}

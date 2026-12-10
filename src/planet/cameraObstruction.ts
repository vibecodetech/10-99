/**
 * File: src/planet/cameraObstruction.ts — finite physical camera clearance.
 * Purpose: query a small camera sphere against nearby building and railing
 * bounds without applying player-height capsule semantics.
 * Responsibilities: finite segment distance, polygon containment, vertical
 * bounds. Non-responsibilities: indexing, render meshes, camera movement.
 * State: pure; no IO or persistent mutation.
 * Depends on: worldCollisionSystem.ts type contracts, buildingRoofSupport.ts,
 * src/geodesy/localWgs84Metric.ts. v0.1.34 uses shared differential scale.
 * Consumers: worldCollisionSystem.ts, tests/camera-clearance.ts.
 * Public: cameraPointBlocked. Units: WGS84 degrees, metres ASL approximation.
 * Invariants: no infinite barrier extension; respect sloped base/top.
 * Limits: solid building volumes plus finite pilot interior-wall barriers;
 * upper volume remains solid; approximate local metric,
 * no ceiling/terrain or rendered-only props; sampled camera sweep by consumer.
 * Tests/knowledge: tests/camera-clearance.ts, tests/hotel-crossings.ts;
 * artifacts/planetary-continuity.md; CHANGELOG.md (0.1.13-alpha).
 * Actual roof top sampled via buildingRoofSupport.ts; finite sphere margin remains approximate.
 * Tests building-roof-parity.ts; CHANGELOG.md v0.1.19-alpha.
 * Status: implemented, automated/browser validation pending.
 */
import type {BarrierSegmentCollider,BuildingCollider} from './worldCollisionSystem.ts';
import {roofVolumeTopAt} from './buildingRoofSupport.ts';
import {localWgs84Metric} from '../geodesy/localWgs84Metric.ts';
export function cameraPointBlocked(lat:number,lon:number,alt:number,radius:number,
 barriers:readonly BarrierSegmentCollider[],buildings:readonly BuildingCollider[]):boolean{
 // Empty contact sets cannot obstruct a camera; no planar polar chart needed.
 if(!barriers.length&&!buildings.length)return false;
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 // Evaluate nearest point on each finite segment, with altitude at that point.
 const closest=(la:number,lo:number,lb:number,lp:number)=>{
  const ax=(lo-lon)*mx,ay=(la-lat)*my,dx=(lp-lo)*mx,dy=(lb-la)*my;
  const len=dx*dx+dy*dy,t=len>1e-8?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/len)):0;
  return {t,d:Math.hypot(ax+t*dx,ay+t*dy)};
 };
 for(const b of barriers){
  const {t,d}=closest(b.lat1,b.lon1,b.lat2,b.lon2);
  const low=b.baseElevM+((b.endBaseElevM??b.baseElevM)-b.baseElevM)*t;
  const high=b.topElevM+((b.endTopElevM??b.topElevM)-b.topElevM)*t;
  if(d<=radius+b.thicknessM*.5&&alt+radius>=low&&alt-radius<=high)return true;
 }
 for(const b of buildings){
  if(alt+radius<b.baseElevM||alt-radius>roofVolumeTopAt(b,lat,lon))continue;
  if(lat<b.minLat-radius/my||lat>b.maxLat+radius/my||lon<b.minLon-radius/mx||lon>b.maxLon+radius/mx)continue;
  let inside=false;
  for(let i=0,j=b.ring.length-1;i<b.ring.length;j=i++){
   const a=b.ring[j],c=b.ring[i];
   if(closest(a[0],a[1],c[0],c[1]).d<=radius)return true;
   // Standard parity crossing test; horizontal edges never divide by zero.
   if((a[0]>lat)!==(c[0]>lat)&&lon<(c[1]-a[1])*(lat-a[0])/(c[0]-a[0])+a[1])inside=!inside;
  }
  if(inside)return true;
 }
 return false;
}

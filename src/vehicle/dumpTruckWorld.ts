/**
 * File: src/vehicle/dumpTruckWorld.ts
 * Purpose: Resolve real geographic truck poses and finite world clearances.
 * Responsibilities: WGS84 offsets, six-wheel ground samples, body obstruction, safe spawn/exit candidates.
 * Non-responsibilities: Rigid-body dynamics and render mesh validation.
 * Layer/state ownership: local gameplay/engineering; no authoritative backend.
 * Depends on: dumpTruckSupportPlane.ts, dumpTruckSpec.ts, src/geodesy/localEnuOffset.ts,
 * src/geodesy/localWgs84Metric.ts, src/types.ts, src/planet/worldCollisionSystem.ts,
 * src/geospatial/geospatialPipeline.ts. v0.1.35 shares displacement and local
 * spawn-ranking metric; global polar/antimeridian road topology remains open.
 * R88/R90: legacyTerrainSupport.ts rejects submerged wheel and exit support;
 * absolute elevation alone is not a support eligibility criterion.
 * R96: chase camera uses the same admitted ground-only terrain fallback as physics.
 * Depended on by: dumpTruckController.ts, tests/dump-truck.ts
 * Public surface/contracts: offsetTruck, TruckPose, TruckWorld
 * Units: degrees, ECEF metres, radians
 * Determinism/lifecycle: deterministic for fixed inputs; caller owns state and disposal.
 * Failure modes/limitations: Analytical registered support only; conservative rejection of unsupported terrain, no fall/crash response. No exact swept OBB.
 * Tests: tests/dump-truck.ts, tests/north-front-truck.ts, tests/local-physical-offsets.ts
 * Knowledge/decision/changelog: .aistudio/knowledge/project_engineering_reference/artifacts/dump-truck.md.
 * Status: implemented source; exact-build validation pending.
 */
import {isSubmergedSupport} from '../world/legacyTerrainSupport.ts';
import {DUMP_TRUCK as S} from './dumpTruckSpec.ts';
import {fitTruckSupport,wheelContactHeight} from './dumpTruckSupportPlane.ts';
import {offsetLocalEnu} from '../geodesy/localEnuOffset.ts';
import {localWgs84Metric} from '../geodesy/localWgs84Metric.ts';
import type {GeodeticCoord,SurfaceCollisionSample} from '../types.ts';
import type {WorldCollisionSystem,BarrierSegmentCollider} from '../planet/worldCollisionSystem.ts';
import type {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
export interface TruckPose{geo:GeodeticCoord;heading:number;pitch:number;roll:number}
export function offsetTruck(geo:GeodeticCoord,heading:number,right:number,forward:number):GeodeticCoord{
 // Convert actual local metre displacement through ECEF, preserving Earth scale.
 const e=right*Math.cos(heading)+forward*Math.sin(heading),n=-right*Math.sin(heading)+forward*Math.cos(heading);
 return offsetLocalEnu(geo,e,n);
}
const drivable=new Set(['road','junction','roundabout','culvert','bridge']);
export class TruckWorld{
 private readonly parkedId='local-dump-truck-parked';
 private lastFitFailure='';
 getLastFitFailure():string{return this.lastFitFailure;}
 private reject(reason:string):null{this.lastFitFailure=reason;return null;}
 /** Parked truck perimeter uses a separate runtime-only collision registration. */
 syncParked(p:TruckPose|null):void{
  if(!p){this.collision.unregisterChunk(this.parkedId);return;}
  if(this.collision.getActiveBundles().some(b=>b.chunkId===this.parkedId))return;
  const corners=[[-S.widthM/2,-S.lengthM/2],[S.widthM/2,-S.lengthM/2],[S.widthM/2,S.lengthM/2],[-S.widthM/2,S.lengthM/2]].map(([x,f])=>offsetTruck(p.geo,p.heading,x,f));
  const barriers:BarrierSegmentCollider[]=corners.map((a,i)=>{const b=corners[(i+1)%4];return {lat1:a.latDeg,lon1:a.lonDeg,lat2:b.latDeg,lon2:b.lonDeg,baseElevM:p.geo.altMeters,topElevM:p.geo.altMeters+S.heightM,thicknessM:.08,kind:'vehicle_body'};});
  this.collision.registerChunk({chunkId:this.parkedId,minLat:Math.min(...corners.map(c=>c.latDeg)),maxLat:Math.max(...corners.map(c=>c.latDeg)),minLon:Math.min(...corners.map(c=>c.lonDeg)),maxLon:Math.max(...corners.map(c=>c.lonDeg)),strips:[],disks:[],barriers,buildings:[],culvertCount:0});
 }
 /** Read-only safe entry/exit candidate, never moves the character. */
 door(p:TruckPose):GeodeticCoord|null{return this.exit(p);}
 constructor(private readonly collision:WorldCollisionSystem,private readonly pipeline:GeospatialPipeline){}
 surface(p:GeodeticCoord,alt:number):SurfaceCollisionSample{
  return this.collision.querySurface(p.latDeg,p.lonDeg,alt,this.pipeline.sampleElevation(p.latDeg,p.lonDeg));
 }
 /** Chase camera only: ground and finite registered obstacle clearance. */
 cameraBlocked(geo:GeodeticCoord):boolean{
  return geo.altMeters<this.collision.queryTerrainElevation(geo.latDeg,geo.lonDeg,this.pipeline.sampleElevation(geo.latDeg,geo.lonDeg))+.22||
   this.collision.isCameraObstructed(geo.latDeg,geo.lonDeg,geo.altMeters,.22);
 }
 fit(geo:GeodeticCoord,heading:number,roadOnly=false,previous?:TruckPose):TruckPose|null{
  this.lastFitFailure='';
  // Sample every axle-side ground contact. Reject deep water, roofs, pedestrian
  // decks, medians and excessive step changes instead of teleporting the chassis.
  const heights:number[]=[];
  for(const z of [S.frontAxleZ,S.rearBogieZ-S.tandemSpacingM/2,S.rearBogieZ+S.tandemSpacingM/2]){
   for(const x of [-S.trackM/2,S.trackM/2]){
    const p=offsetTruck(geo,heading,x,-z);
    // Reach is relative to the previous wheel's estimated contact height,
    // not a flat chassis datum. A pitched truck has different axle heights.
    const expected=previous?wheelContactHeight(previous.geo.altMeters,previous.pitch,previous.roll,x,z):geo.altMeters;
    const h=this.surface(p,expected);
    // A road or bridge can still lie below the local inland water plane.
    if(isSubmergedSupport(h))return this.reject('Submerged wheel support at axle '+z.toFixed(2)+' m');
    if(roadOnly?!drivable.has(h.surfaceKind):(!drivable.has(h.surfaceKind)&&h.surfaceKind!=='terrain'&&h.surfaceKind!=='sidewalk'))return this.reject('Wheel support: '+h.surfaceKind+' at axle '+z.toFixed(2)+' m');
    if(Math.abs(h.elevM-expected)>.65)return this.reject('Wheel elevation discontinuity: '+(h.elevM-expected).toFixed(2)+' m at axle '+z.toFixed(2)+' m');
    heights.push(h.elevM);
   }
  }
  // A common plane must explain all six contacts; averaging at the axle
  // centroid offsets the rendered chassis on a grade. A rigid truck cannot
  // legitimately float one axle or drive through a step to satisfy an average.
  const plane=fitTruckSupport(heights);
  if(!plane)return this.reject('Invalid wheel support samples');
  const {alt,pitch,roll,maxResidual}=plane;
  if(Math.abs(pitch)>.28||Math.abs(roll)>.23)return this.reject('Excessive pitch '+(pitch*180/Math.PI).toFixed(1)+'° or cross-slope '+(roll*180/Math.PI).toFixed(1)+'°');
  // Provisional tolerance for the unsimulated suspension, not a survey value.
  if(maxResidual>.18)return this.reject('Non-planar wheel support: '+maxResidual.toFixed(2)+' m residual');
  // Conservative spheres cover the chassis width and length at three heights.
  // Actual full 3D mesh contacts and deformable tires are not represented.
  for(const x of [-.66,.66])for(const f of [-3.78,-2.5,-1.25,0,1.25,2.5,3.78]){
   const p=offsetTruck(geo,heading,x,f);
   for(const y of [.65,1.9,2.8])if(this.collision.isCameraObstructed(p.latDeg,p.lonDeg,wheelContactHeight(alt,pitch,roll,x,-f)+y,.67))return this.reject('Registered body obstacle at '+f.toFixed(2)+' m longitudinal offset');
  }
  return {geo:{latDeg:geo.latDeg,lonDeg:geo.lonDeg,altMeters:alt},heading,pitch,roll};
 }
 spawnNear(player:GeodeticCoord):TruckPose|null{
  // Search existing active road strips only, oriented along the actual road.
  // Never fabricate a road or spawn within the player's occupied space.
  const candidates:{geo:GeodeticCoord;heading:number;distance:number}[]=[];
  // Planar road strips do not define a polar chart; reject explicitly rather
  // than rank candidates using an undefined longitude axis.
  if(Math.abs(player.latDeg)===90)return this.reject('Truck spawn requires a nonpolar road chart');
  const {metersPerLat:mLat,metersPerLon:mLon}=localWgs84Metric(player.latDeg);
  for(const b of this.collision.getActiveBundles())for(const s of b.strips){
   if(!drivable.has(s.kind)||s.halfWidthM<1.55)continue;
   const dE=(s.lon2-s.lon1)*mLon,dN=(s.lat2-s.lat1)*mLat;
   const len=Math.hypot(dE,dN);if(len<.25)continue;
   const heading=Math.atan2(dE,dN);
   for(const t of [.25,.5,.75]){
    const center={latDeg:s.lat1+(s.lat2-s.lat1)*t,lonDeg:s.lon1+(s.lon2-s.lon1)*t,altMeters:s.startElevM+(s.endElevM-s.startElevM)*t};
    const distance=Math.hypot((center.lonDeg-player.lonDeg)*mLon,(center.latDeg-player.latDeg)*mLat);
    if(distance<5||distance>38||Math.abs(center.altMeters-player.altMeters)>1.5)continue;
    for(const side of [Math.max(0,s.halfWidthM/2),0]){
     const geo=offsetTruck(center,heading,side,0);
     const dist=Math.hypot((geo.lonDeg-player.lonDeg)*mLon,(geo.latDeg-player.latDeg)*mLat);
     if(dist>5.5)candidates.push({geo,heading,distance:dist});
    }
   }
  }
  candidates.sort((a,b)=>a.distance-b.distance);
  for(const c of candidates.slice(0,150)){
   const fit=this.fit(c.geo,c.heading,true);if(!fit||!this.door(fit))continue;
   // A parked fit alone is insufficient: require at least one metre of
   // contiguous forward or reverse road support, using the same drive query.
   const canMove=(direction:number)=>{let p=fit;for(let i=0;i<4;i++){
    const next=this.fit(offsetTruck(p.geo,p.heading,0,direction*.25),p.heading,true,p);
    if(!next)return false;p=next;
   }return true;};
   if(canMove(1)||canMove(-1))return fit;
  }
  return null;
 }
 exit(p:TruckPose):GeodeticCoord|null{
  // Both doors are possible; never exit into a wall, water or a raised deck.
  for(const right of [-2.15,2.15,-2.8,2.8]){
   const g=offsetTruck(p.geo,p.heading,right,2.3),s=this.surface(g,p.geo.altMeters);
   if(isSubmergedSupport(s)||Math.abs(s.elevM-p.geo.altMeters)>.5||this.collision.isCameraObstructed(g.latDeg,g.lonDeg,s.elevM+.8,.45)||this.collision.isCameraObstructed(g.latDeg,g.lonDeg,s.elevM+1.45,.35))continue;
   return {...g,altMeters:s.elevM};
  }
  return null;
 }
}

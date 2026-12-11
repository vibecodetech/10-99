/**
 * File: src/planet/buildingRoofSupport.ts — physical roof support/volume height.
 * Pure L3 collision policy; does not own indexing or render geometry.
 * Depends on pedestrianDeckSupport.ts, collisionQueryInput.ts and worldCollisionSystem.ts type only.
 * Consumers worldCollisionSystem.ts, cameraObstruction.ts; tests/building-roof-parity.ts.
 * Public roofSupportAt, roofVolumeTopAt. WGS84 degrees, metres ASL.
 * Deterministic; no IO. Triangle-backed production roof never falls back to
 * an invisible constant-height support. Legacy scalar fixture remains supported
 * inside its polygon. Volume margins retain conservative scalar bounds outside
 * triangle coverage; no exact 3D swept capsule or roof eave underside yet.
 * R166 applies the caller-owned reach interval before selecting a roof face;
 * volume queries retain the unbounded highest top. Tests layered-surface-support.ts.
 * R171: validate position and selection before footprint/volume fallback.
 * Tests: tests/direct-physical-query-admission.ts. Knowledge: artifacts/r171-direct-query-audit.md,
 * r171-dependency-delta.md, r166-layered-support-audit.md, geodesy-physics.md;
 * CHANGELOG.md v0.1.19-alpha; R171 scoped candidate, full app/owner gates open.
 */
import {deckTriangleElevation,eligibleSurfaceElevation,requireValidSelection,type SurfaceElevationSelection} from './pedestrianDeckSupport.ts';
import {requireCollisionPosition} from './collisionQueryInput.ts';
import type {BuildingCollider} from './worldCollisionSystem.ts';
export function roofSupportAt(b:BuildingCollider,lat:number,lon:number,selection?:SurfaceElevationSelection):number|null{
 // Reject malformed queries before a polygon miss or scalar volume fallback.
 requireCollisionPosition(lat,lon);
 requireValidSelection(selection);
 if(b.roofTriangles)return deckTriangleElevation(b.roofTriangles,lat,lon,selection);
 // Legacy scalar roof only exists within its original footprint.
 let inside=false;
 for(let i=0,j=b.ring.length-1;i<b.ring.length;j=i++){
  const a=b.ring[j],c=b.ring[i];
  if((a[0]>lat)!==(c[0]>lat)&&lon<(c[1]-a[1])*(lat-a[0])/(c[0]-a[0])+a[1])inside=!inside;
 }
 return inside?eligibleSurfaceElevation(b.roofElevM,selection):null;
}
export function roofVolumeTopAt(b:BuildingCollider,lat:number,lon:number):number{
 return roofSupportAt(b,lat,lon)??b.roofElevM;
}

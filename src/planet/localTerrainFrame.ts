/**
 * File: src/planet/localTerrainFrame.ts — local physical terrain chart.
 * Purpose: sample and emit a metre-sized terrain patch in a WGS84 tangent frame.
 * Responsibilities: map east/south metre offsets onto ellipsoid, convert
 * geodetic elevations and mask endpoints to render-local east/up/south metres.
 * Non-responsibilities: terrain elevation provenance, DEM datum conversion,
 * construction ownership, global terrain/collision topology or rendering.
 * Layer/state: L3 geometry math; immutable anchor and orthonormal basis.
 * Depends on: src/geodesy/wgs84.ts, src/types.ts, src/constants.ts.
 * Consumers: localEnvironment.ts, microTerrainGeometry.ts, nativeTerrainPatch.ts (R67), localCanalMask.ts,
 * biomeFoliageLayer.ts, settlementBuilder.ts via settlementGroundFrame.ts;
 * tests/local-terrain-scale.ts, tests/settlement-ground-scale.ts.
 * R68: pointEllipsoidal admits explicit EPSG:4979 metre heights; legacy point retained.
 * Depends also on geodesy/physicalVerticalReference.ts (type contract).
 * Public: LocalTerrainFrame.coordinate, point, pointEllipsoidal. Units: degrees, ECEF/ENU metres.
 * Contract: finite local offsets within 1000 m of anchor; coordinate returns
 * reference ellipsoid height zero, point uses supplied height without bias.
 * Determinism: pure per call, no network or persistent mutation.
 * Limits: orthographic near-side ellipsoid chart; elevation datum remains
 * provisional. No promise of global source or collision topology at poles.
 * Tests: tests/local-terrain-scale.ts; knowledge geodesy-physics.md,
 * planetary-continuity.md; CHANGELOG.md v0.1.36-alpha. CI pending.
 */
import {geodeticToEcef,ecefToGeodetic,getEnuBasis} from '../geodesy/wgs84.ts';
import {WGS84_A,WGS84_B} from '../constants.ts';
import type {ReferencedHeight} from '../geodesy/physicalVerticalReference.ts';
import type {GeodeticCoord,EcefVec3} from '../types.ts';

const IA2=1/(WGS84_A*WGS84_A),IB2=1/(WGS84_B*WGS84_B);
const weighted=(a:EcefVec3,b:EcefVec3)=>IA2*(a.x*b.x+a.y*b.y)+IB2*a.z*b.z;

export class LocalTerrainFrame{
 private readonly anchor;
 private readonly basis;
 private readonly quadraticA:number;
 constructor(readonly latDeg:number,readonly lonDeg:number){
  // Exact poles are valid; anchor longitude defines the local east axis.
  if(!Number.isFinite(latDeg)||!Number.isFinite(lonDeg)||Math.abs(latDeg)>90||Math.abs(lonDeg)>180)
   throw new RangeError('Invalid terrain chart anchor');
  this.anchor=geodeticToEcef(latDeg,lonDeg,0);
  this.basis=getEnuBasis(latDeg,lonDeg);
  this.quadraticA=weighted(this.basis.up,this.basis.up);
 }
 coordinate(eastM:number,southM:number):GeodeticCoord{
  // Solve the ellipsoid intersection along the anchor normal. The near
  // root retains exact tangent-plane X/Z rather than a degree approximation.
  if(!Number.isFinite(eastM)||!Number.isFinite(southM)||Math.hypot(eastM,southM)>1000)
   throw new RangeError('Terrain chart offset outside local 1000 m contract');
  if(eastM===0&&southM===0)return {latDeg:this.latDeg,lonDeg:this.lonDeg,altMeters:0};
  const {east,north,up}=this.basis;
  const p={x:this.anchor.x+east.x*eastM-north.x*southM,
   y:this.anchor.y+east.y*eastM-north.y*southM,
   z:this.anchor.z+east.z*eastM-north.z*southM};
  const b=weighted(p,up),c=weighted(p,p)-1;
  const discriminant=b*b-this.quadraticA*c;
  if(discriminant<0)throw new RangeError('No local ellipsoid intersection');
  // Rationalized near root avoids cancellation when curvature drop is small.
  const u=-c/(b+Math.sqrt(discriminant));
  const q=ecefToGeodetic(p.x+u*up.x,p.y+u*up.y,p.z+u*up.z);
  q.altMeters=0;
  return q;
 }
 /** Explicit reviewed projection; never pass raw gravity-related or legacy heights here. */
 pointEllipsoidal(lat:number,lon:number,height:ReferencedHeight,out:EcefVec3):void{
  const {datum,metres}=height;
  if(datum!=='EPSG:4979'||!Number.isFinite(metres)||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw RangeError('Ellipsoidal terrain projection requires valid EPSG:4979 coordinates and metres');
  this.point(lat,lon,metres,out);
 }
 point(lat:number,lon:number,elev:number,out:EcefVec3):void{
  // Terrain elevations are passed through unchanged under the existing
  // approximate ASL/ellipsoid contract; no synthetic vertical scale.
  const p=geodeticToEcef(lat,lon,elev);
  const d={x:p.x-this.anchor.x,y:p.y-this.anchor.y,z:p.z-this.anchor.z};
  const {east,north,up}=this.basis;
  out.x=d.x*east.x+d.y*east.y+d.z*east.z;
  out.y=d.x*up.x+d.y*up.y+d.z*up.z;
  out.z=-(d.x*north.x+d.y*north.y+d.z*north.z);
 }
}

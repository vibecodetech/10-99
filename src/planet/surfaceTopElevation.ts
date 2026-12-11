/**
 * File: src/planet/surfaceTopElevation.ts — shared physical top footprint math.
 * L3 pure query geometry. Computes existing strip/disk top heights, no
 * registry mutation, height reach, priority, source authority or terrain seating.
 * Depends on worldCollisionTypes.ts, pedestrianDeckSupport.ts. Consumer:
 * worldCollisionSystem.ts (querySurface, queryInfrastructureSupportElev).
 * Public stripTopElevation, diskTopElevation; WGS84 degrees, local metric
 * scales and legacy-game-asl metres. Actual triangles supersede analytic tops.
 * R166 applies a caller-supplied vertical interval to each actual top before
 * selection; analytic tops obey the same interval. No reach policy owned here.
 * Tests layered-surface-support.ts; artifacts/r166-layered-support-audit.md.
 * Deterministic, same physical containment for grounding and seating. Legacy
 * analytic strip endpoint reach (0.28 m) retained; no seating-only extra width.
 * Malformed collider payload validation belongs to construction/index admission.
 * Tests: tests/micro-terrain-seating.ts, road-surface-parity.ts, road-grade-continuity.ts.
 * R89 register, unified-construction.md, geodesy-physics.md, CHANGELOG.md. Candidate.
 */
import type {SurfaceStripCollider,SurfaceDiskCollider} from './worldCollisionTypes.ts';
import {deckTriangleElevation,eligibleSurfaceElevation,type SurfaceElevationSelection} from './pedestrianDeckSupport.ts';

/** Actual top fan wins; a legacy annular disk has no additional seating apron. */
export function diskTopElevation(d:SurfaceDiskCollider,lat:number,lon:number,my:number,mx:number,selection?:SurfaceElevationSelection):number|null{
 if(d.triangles)return deckTriangleElevation(d.triangles,lat,lon,selection);
 const distance=Math.hypot((lon-d.centerLon)*mx,(lat-d.centerLat)*my);
 return distance>d.outerRadiusM||distance<d.innerRadiusM?null:eligibleSurfaceElevation(d.elevM,selection);
}

/** Retain the existing physical endpoint slack, width and interpolated grade. */
export function stripTopElevation(s:SurfaceStripCollider,lat:number,lon:number,my:number,mx:number,selection?:SurfaceElevationSelection):number|null{
 if(s.triangles)return deckTriangleElevation(s.triangles,lat,lon,selection);
 const px=(lon-s.lon1)*mx,py=(lat-s.lat1)*my;
 const dx=(s.lon2-s.lon1)*mx,dy=(s.lat2-s.lat1)*my;
 const lenSq=dx*dx+dy*dy;
 if(lenSq<.04)return null;
 // Preserve the legacy physical reach at finite endpoints, not unbounded clamping.
 const len=Math.sqrt(lenSq),tRaw=(px*dx+py*dy)/lenSq,endSlack=.28/len;
 if(tRaw< -endSlack||tRaw>1+endSlack)return null;
 const t=Math.max(0,Math.min(1,tRaw));
 if(Math.hypot(px-dx*t,py-dy*t)>s.halfWidthM)return null;
 return eligibleSurfaceElevation(s.startElevM+(s.endElevM-s.startElevM)*t,selection);
}

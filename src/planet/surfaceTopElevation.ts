/**
 * File: src/planet/surfaceTopElevation.ts — shared physical top footprint math.
 * L3 pure query geometry. Computes existing strip/disk top heights, no
 * registry mutation, height reach, priority, source authority or terrain seating.
 * Depends on worldCollisionTypes.ts, pedestrianDeckSupport.ts, collisionQueryInput.ts. Consumer:
 * worldCollisionSystem.ts (querySurface, queryInfrastructureSupportElev).
 * Public stripTopElevation, diskTopElevation; WGS84 degrees, local metric
 * scales and legacy-game-asl metres. Actual triangles supersede analytic tops.
 * R166 applies a caller-supplied vertical interval to each actual top before
 * selection; analytic tops obey the same interval. No reach policy owned here.
 * Tests layered-surface-support.ts; artifacts/r166-layered-support-audit.md.
 * Deterministic, same physical containment for grounding and seating. Legacy
 * analytic strip endpoint reach (0.28 m) retained; no seating-only extra width.
 * R172 validates used analytic collider fields, positive finite metric scales
 * and derived arithmetic before reporting a hit or miss. Full bundle/index
 * admission and triangle vertex validation remain separate responsibilities.
 * Tests: tests/micro-terrain-seating.ts, road-surface-parity.ts, road-grade-continuity.ts.
 * R89 register, unified-construction.md, geodesy-physics.md, CHANGELOG.md.
 * R171 rejects invalid coordinates and selection before analytic footprint misses;
 * tests/direct-physical-query-admission.ts, artifacts/r171-direct-query-audit.md,
 * r171-dependency-delta.md; tests/analytic-surface-admission.ts,
 * artifacts/r172-analytic-surface-audit.md, r172-dependency-delta.md.
 * R172 scoped candidate; full app/owner validation open.
 */
import type {SurfaceStripCollider,SurfaceDiskCollider} from './worldCollisionTypes.ts';
import {deckTriangleElevation,eligibleSurfaceElevation,requireValidSelection,type SurfaceElevationSelection} from './pedestrianDeckSupport.ts';
import {requireCollisionPosition,requireCollisionHeight,requireCollisionRadius,requireCollisionMetricScale} from './collisionQueryInput.ts';

/** Actual top fan wins; a legacy annular disk has no additional seating apron. */
export function diskTopElevation(d:SurfaceDiskCollider,lat:number,lon:number,my:number,mx:number,selection?:SurfaceElevationSelection):number|null{
 // A footprint miss must not conceal invalid query coordinates or bounds.
 requireCollisionPosition(lat,lon);
 requireValidSelection(selection);
 if(d.triangles)return deckTriangleElevation(d.triangles,lat,lon,selection);
 // Triangles own their geometry; only the analytic path consumes these fields.
 requireCollisionMetricScale(my,mx);
 requireCollisionPosition(d.centerLat,d.centerLon);
 requireCollisionRadius(d.outerRadiusM,'disk outer radius');
 requireCollisionRadius(d.innerRadiusM,'disk inner radius');
 requireCollisionHeight(d.elevM,'disk elevation');
 if(d.innerRadiusM>d.outerRadiusM)throw new RangeError('Invalid collision disk annulus');
 const distance=Math.hypot((lon-d.centerLon)*mx,(lat-d.centerLat)*my);
 // Overflow is not evidence of physical separation.
 if(!Number.isFinite(distance))throw new RangeError('Invalid collision disk distance');
 return distance>d.outerRadiusM||distance<d.innerRadiusM?null:eligibleSurfaceElevation(d.elevM,selection);
}

/** Retain the existing physical endpoint slack, width and interpolated grade. */
export function stripTopElevation(s:SurfaceStripCollider,lat:number,lon:number,my:number,mx:number,selection?:SurfaceElevationSelection):number|null{
 // Validate before endpoint, width or degeneracy early returns.
 requireCollisionPosition(lat,lon);
 requireValidSelection(selection);
 if(s.triangles)return deckTriangleElevation(s.triangles,lat,lon,selection);
 // Admit actual analytic operands before degenerate or remote footprints.
 requireCollisionMetricScale(my,mx);
 requireCollisionPosition(s.lat1,s.lon1);
 requireCollisionPosition(s.lat2,s.lon2);
 requireCollisionRadius(s.halfWidthM,'strip half width');
 requireCollisionHeight(s.startElevM,'strip start elevation');
 requireCollisionHeight(s.endElevM,'strip end elevation');
 const px=(lon-s.lon1)*mx,py=(lat-s.lat1)*my;
 const dx=(s.lon2-s.lon1)*mx,dy=(s.lat2-s.lat1)*my;
 const lenSq=dx*dx+dy*dy;
 if(!Number.isFinite(px)||!Number.isFinite(py)||!Number.isFinite(lenSq))
  throw new RangeError('Invalid collision strip projection');
 // Preserve the existing finite short-segment exclusion.
 if(lenSq<.04)return null;
 // Preserve the legacy physical reach at finite endpoints, not unbounded clamping.
 const len=Math.sqrt(lenSq),tRaw=(px*dx+py*dy)/lenSq,endSlack=.28/len;
 if(!Number.isFinite(tRaw))throw new RangeError('Invalid collision strip station');
 if(tRaw< -endSlack||tRaw>1+endSlack)return null;
 const t=Math.max(0,Math.min(1,tRaw));
 const distance=Math.hypot(px-dx*t,py-dy*t);
 if(!Number.isFinite(distance))throw new RangeError('Invalid collision strip distance');
 if(distance>s.halfWidthM)return null;
 return eligibleSurfaceElevation(s.startElevM+(s.endElevM-s.startElevM)*t,selection);
}

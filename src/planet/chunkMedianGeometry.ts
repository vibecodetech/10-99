/**
 * File: src/planet/chunkMedianGeometry.ts — physical grade-following median.
 * Responsibilities: emit concrete curb and optional grass inset and register their
 * exact upper triangles. Non-responsibilities: median detection, waterway classification,
 * source changes, terrain sampling. Layer: L3 mesh/collider generation.
 * Depends on: chunkSlopedBeam.ts, chunkCorridorTypes.ts, roadSurfaceTriangles.ts,
 * chunkGeometryUtils.ts, worldCollisionSystem.ts. Consumer: chunkRoadBuilder.ts.
 * Units: local metres, WGS84 degrees, ASL metres. Deterministic append only.
 * Contract: grass support is higher only inside visible inset; v0.1.58 exposed ends use exact rounded top triangles.
 * v0.1.60 medianEndCaps.ts shares exact boundary vertices at compatible joins.
 * v0.1.61 adaptive rounded caps and independent grass termination at narrow joins.
 * Tests: tests/adaptive-median-caps.ts; CHANGELOG.md v0.1.61-alpha.
 * v0.1.67 medianSpanLengthPolicy.ts permits short validated joins; tests short-median-continuity.ts.
 * v0.1.82 narrow and landscaped tapers use rounded polygon emitter;
 * v0.1.83 turf uses finite wide interval from medianTaperProfile.ts;
 * maximum width is conservative collider metadata, exact triangles own support.
 * v0.1.90 complex widening medians use polygon exclusions through medianEndCaps.ts;
 * exact residual tops own support, including empty and concave residuals.
 * Failure: degenerate segments emit nothing. Limits: no complete polygon union;
 * unresolved/noncoincident joins remain finite; width/placement estimated.
 * Tests: tests/median-drain-parity.ts. Knowledge: recording-audit-register.md.
 * Status: implemented, CI and visual acceptance pending.
 */
import {medianTurfSpan} from './medianTaperProfile.ts';
import {canEmitMedianSpan} from './medianSpanLengthPolicy.ts';
import {emitRoundedMedian} from './medianEndCaps.ts';
import {emitSlopedBeam} from './chunkSlopedBeam.ts';
import type {MedianStripSpec} from './chunkCorridorTypes.ts';
import type {PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {createRoadSurfaceProjector} from './roadSurfaceTriangles.ts';
import type {SurfaceStripCollider} from './worldCollisionSystem.ts';
export function emitMedianGeometry(m:MedianStripSpec,curb:PosNormUvBuf,turf:PosNormUvBuf,strips:SurfaceStripCollider[],project:ReturnType<typeof createRoadSurfaceProjector>):void{
  // Use the same final length gate as topology; no independent 1m rejection.
  if(!canEmitMedianSpan(m))return;
  // Preserve original section dimensions, but follow the two actual endpoint grades.
  const emit=(m:MedianStripSpec,buf:PosNormUvBuf,width:number,centerOffset:number,height:number)=>{
    // Use the common cross-section for both connected curb and inset layers;
    // legacy standalone fixtures retain their rectangular beam contract.
    const triangles=m.polygonClips?.length||m.taper||m.roundStart||m.roundEnd||m.startJoin||m.endJoin?emitRoundedMedian(buf,m,width,centerOffset,height,project):(()=>{
      const top=emitSlopedBeam(buf,{x:m.ax,y:m.yStart+centerOffset,z:m.az},{x:m.bx,y:m.yEnd+centerOffset,z:m.bz},width,height);
      return top?project(...top):[];
    })();
    if(!triangles.length)return;
    const offset=centerOffset+height/2;
    strips.push({lat1:m.lat1,lon1:m.lon1,lat2:m.lat2,lon2:m.lon2,
      halfWidthM:width/2,startElevM:m.aslStart+offset,endElevM:m.aslEnd+offset,
      kind:'median',roadName:m.roadName,roadWidthM:width,triangles});
  };
  emit(m,curb,m.widthM,-.02,.24);
  // A mixed-width island remains one solid; only the landscaped inset is clipped.
  const green=medianTurfSpan(m);
  if(green)emit(green,turf,green.widthM-.42,.11,.08);
}

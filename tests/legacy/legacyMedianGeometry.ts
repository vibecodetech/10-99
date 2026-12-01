/**
 * Historical regression fixture only; removed from production source tree in
 * v0.1.102. Not imported by runtime. Existing assertions remain intact.
 * File: tests/legacy/legacyMedianGeometry.ts — legacy strip emitter (regression compatibility only).
 * Deprecated v0.1.101: production chunkRoadBuilder.ts now uses dividerAreaMesh.ts.
 * Retained for historical independent fixtures, not called by the live road builder.
 * Responsibilities: emit concrete curb and optional grass inset and register their
 * exact upper triangles. Non-responsibilities: median detection, waterway classification,
 * source changes, terrain sampling. Layer: L3 mesh/collider generation.
 * Depends on: chunkSlopedBeam.ts, chunkCorridorTypes.ts, roadSurfaceTriangles.ts,
 * chunkGeometryUtils.ts, worldCollisionSystem.ts. Consumers: legacy median regression fixtures; no live road-builder consumer.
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
 * v0.1.92 atomically rollback both material buffers and support on typed
 * polygon budget exhaustion; conservativeMedianPolygonSpans removes the
 * affected full cross-sections and emits safe tails with an explicit diagnostic.
 * Failure: degenerate segments emit nothing. Limits: no complete polygon union;
 * unresolved/noncoincident joins remain finite; width/placement estimated.
 * Tests: tests/median-drain-parity.ts. Knowledge: recording-audit-register.md.
 * Status: implemented, CI and visual acceptance pending.
 */
import {PolygonBudgetExceeded} from '../../src/planet/medianPolygonBudget.ts';
import {conservativeMedianPolygonSpans} from '../../src/planet/medianPolygonFallback.ts';
import {medianTurfSpan} from '../../src/planet/medianTaperProfile.ts';
import {canEmitMedianSpan} from '../../src/planet/medianSpanLengthPolicy.ts';
import {emitRoundedMedian} from '../../src/planet/medianEndCaps.ts';
import {emitSlopedBeam} from '../../src/planet/chunkSlopedBeam.ts';
import type {MedianStripSpec} from '../../src/planet/chunkCorridorTypes.ts';
import type {PosNormUvBuf} from '../../src/planet/chunkGeometryUtils.ts';
import type {createRoadSurfaceProjector} from '../../src/planet/roadSurfaceTriangles.ts';
import type {SurfaceStripCollider} from '../../src/planet/worldCollisionSystem.ts';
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
  // Both layers must succeed as one transaction; a turf-only fallback
  // could otherwise leave floating landscaping over omitted concrete.
  const snapshot=[curb.pos,curb.norm,curb.uv,turf.pos,turf.norm,turf.uv,strips].map(a=>({a,length:a.length}));
  try{
    emit(m,curb,m.widthM,-.02,.24);
    const green=medianTurfSpan(m);
    if(green)emit(green,turf,green.widthM-.42,.11,.08);
  }catch(error){
    if(!(error instanceof PolygonBudgetExceeded)||!m.polygonClips?.length)throw error;
    for(const {a,length} of snapshot)a.length=length;
    console.warn('MEDIAN_POLYGON_BUDGET_FALLBACK',m.roadId,m.lat1,m.lon1);
    for(const span of conservativeMedianPolygonSpans(m))emitMedianGeometry(span,curb,turf,strips,project);
  }
}

/**
 * R242 channelFoundationTransitions.ts grades surviving foundations to connected deeper beds without reintroducing internal walls. See r242-terrain-integrity-audit.md.
 * R240/241 recovered canalBankCutFace.ts and finite wet-junction cuts, separate from road breaks; tidal river bed buffer. Consumer chunkUrbanPropsBuilder.ts. Tests canal-bank-cut-face.ts and waterway-junction-openings.ts. Candidate; r241-waterway-junction-audit.md.
 * R231 channelRibbonJoins.ts shares finite bend sections for water and bed.
 * Deterministic L3 appends to caller buffers. R233 shared wall sections via channelBankSections.ts.
 * See tests/canal-bank-seams.ts, r233-audit.md. Invalid
 * section fails construction. tests/channel-ribbon-joins.ts, r231-audit.md, CHANGELOG.md.
 * Purpose: emit open water, bank geometry, covered drains and evidence-backed rails.
 * Responsibilities: separate walkable tops from bank walls; honor crossing breaks.
 * Non-responsibilities: terrain sampling, acquisition and road ownership.
 * Dependencies: corridor types, reconstruction evidence and mesh primitives.
 * File: src/planet/chunkChannelGeometry.ts; consumer: chunkUrbanPropsBuilder.ts.
 * Depends additionally on channelRoadClearance.ts and ../world/channelTerrainProfile.ts.
 * Invariant: physical covers use exact rendered triangles, not rounded strip caps;
 * depends on roadSurfaceTriangles.ts for inverse chunk projection.
 * Rails use the same endpoints as their meshes;
 * bed ASL shared with hydrology; continuous lower wall remains submerged.
 * Tests: tests/physical-corridor-surfaces.ts, tests/channel-road-continuity.ts.
 * v0.1.29: roadCrossingIntervals.ts retains every positive opening interval;
 * physical-corridor-surfaces.ts includes parallel-road clearance regression.
 * v0.1.31: waterwayRailPolicy.ts selects evidence and side/material; shared
 * physicalMetalRailing.ts emits geometry and finite barrier. Tests waterway-rail-policy.ts.
 * v0.1.32 per-bank parallel cuts retain opposite protection; tests road-dimension-policy.ts.
 * v0.1.51 canalTerminalGeometry.ts emits exact observed endpoint with clearance guard,
 * retaining wall, coping and rail collision. Tests princess-margaret-terminal.ts.
 * v0.1.39: elevated natural river ribbons, no unverified concrete bank.
 * v0.1.64 drainCoverPlan.ts and chunkDrainCoverGeometry.ts share mitered
 * finite slab boundaries, thickness and recovery support; tests drain-cover-continuity.ts.
 * v0.1.113 removes longitudinal box overhang and overlapping lower/upper wall volumes.
 * Tests finite-channel-ownership.ts, inland-terrain-continuity.ts, channel-bank-grade.ts.
 * R35: channelBankProfile.ts owns variable-height retaining sections; rail bases
 * and coping follow the same endpoint profile. Source bank stages provisional.
 * Coping tops use canalCopingSupport.ts. Side collision and native integration remain unverified.
 */
import {foundationStations,foundationBottomAt} from './channelFoundationTransitions.ts';
import {emitCanalBankCutFace} from './canalBankCutFace.ts';
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';
import {appendCopingSupport} from './canalCopingSupport.ts';
import {planChannelRibbonJoins} from './channelRibbonJoins.ts';
import {emitObservedCanalTerminal} from './canalTerminalGeometry.ts';
import {railForSegment} from '../world/waterwayRailPolicy.ts';
import {emitPhysicalMetalRailing} from './physicalMetalRailing.ts';
import {channelBedAsl,channelWaterAsl} from '../world/channelTerrainProfile.ts';
import {bankWallWidth} from './channelRoadClearance.ts';
import {bankSpans,bankSection,planBankSections} from './channelBankSections.ts';
import {planDrainCoverJoins} from './drainCoverPlan.ts';
import {emitDrainCover} from './chunkDrainCoverGeometry.ts';
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import {pushQuadUV,type PosNormUvBuf} from './meshQuadBuffer.ts';
import {bankGrade,emitBankPrism,type BankGrade} from './channelBankProfile.ts';
import type {BarrierSegmentCollider,SurfaceStripCollider} from './worldCollisionSystem.ts';
interface Context {
 waterBuf:PosNormUvBuf;bankBuf:PosNormUvBuf;coverBuf:PosNormUvBuf;railBuf:PosNormUvBuf;steelRailBuf?:PosNormUvBuf;riverBedBuf?:PosNormUvBuf;
 promenadeStrips:SurfaceStripCollider[];barriers:BarrierSegmentCollider[];
 metersPerLat:number;metersPerLon:number;ownsWaterway:(id:string)=>boolean;
}
/**
 * Given crossing break intervals inside [0, 1], returns the remaining open
 * unobstructed sub-intervals where canal coping & safety railings belong.
 */
// Shared interval union retains short physical coping and rail spans.
export function emitChannelGeometry(waterSegs:readonly ResolvedWaterwaySegment[],ctx:Context):void {
 const {waterBuf,bankBuf,coverBuf,railBuf,promenadeStrips,barriers,metersPerLat,metersPerLon,ownsWaterway}=ctx;
  const joins=planChannelRibbonJoins(waterSegs);
  const banks=planBankSections(waterSegs,joins);
  const coverJoins=planDrainCoverJoins(waterSegs);
  let arc = 0;
  for (const seg of waterSegs) {
    // Full corridor stays available for occupancy; only the owner emits geometry.
    if (!ownsWaterway(seg.waterwayId)) continue;
    const rail=railForSegment(seg);
    // Covered roadside drainage: top slab and support share the same endpoints.
    // Do not render water, raised bank walls or rails across a walkable cover.
    if (seg.kind === 'drain' && seg.drainCover) {
      emitDrainCover(seg,coverBuf,promenadeStrips,metersPerLat,metersPerLon,coverJoins.get(seg));
      continue;
    }
    const v0 = arc * 0.1;
    const v1 = (arc + seg.len) * 0.1;
    arc += seg.len;

    // Elevated river ribbons share source endpoint heights rather than sea level.
    const join=joins.get(seg);
    const startY=join?.start?.y??seg.inlandRiver?.startWaterY??seg.waterY;
    const endY=join?.end?.y??seg.inlandRiver?.endWaterY??seg.waterY;
    // Use the same signed section for the floor and its water surface.
    const ax=join?.start?.x??seg.nx*seg.halfW,az=join?.start?.z??seg.nz*seg.halfW;
    const bx=join?.end?.x??seg.nx*seg.halfW,bz=join?.end?.z??seg.nz*seg.halfW;
    pushQuadUV(
      waterBuf,
      seg.a.e - ax, startY, seg.a.s - az,
      seg.a.e + ax, startY, seg.a.s + az,
      seg.b.e + bx, endY, seg.b.s + bz,
      seg.b.e - bx, endY, seg.b.s - bz,
      0, v0, 1, v1
    );

    // Natural inland rivers use terrain banks. Engineered canals and drains
    // retain their existing structure at the local channel datum.
    if(seg.inlandRiver&&seg.kind==='river')continue;
    const bedOffset=channelBedAsl(seg.kind)-channelWaterAsl(seg.kind);
    const bedStartY=seg.inlandRiver||join?.start?startY+bedOffset:channelBedAsl(seg.kind)-seg.curveDrop;
    const bedEndY=seg.inlandRiver||join?.end?endY+bedOffset:channelBedAsl(seg.kind)-seg.curveDrop;
    // Concrete U-channel floor slab beneath shallow urban canals/drains
    // All constructed open channels require a finite floor before the matching mask.
    // Tidal river sediment is provisional; elevated natural rivers returned above.
    {
      pushQuadUV(
        seg.kind==='river'?(ctx.riverBedBuf??bankBuf):bankBuf,
        seg.a.e - ax, bedStartY, seg.a.s - az,
        seg.a.e + ax, bedStartY, seg.a.s + az,
        seg.b.e + bx, bedEndY, seg.b.s + bz,
        seg.b.e - bx, bedEndY, seg.b.s - bz,
        0, v0, 1, v1
      );
    }

    // Lower retaining walls run continuously below road decks; upper coping & yellow railings
    // ONLY appear on open unobstructed spans (cleanly broken across every road/bridge crossing!).
    const wallW = bankWallWidth(seg);
    // Retain source-relative freeboard; topology supplies shared endpoint bank
    // elevations. Legacy fixtures may lack endpoint bank evidence.
    const freeboard=seg.bankTopY-seg.waterY;
    const startTop=seg.bankProfile?.startTopY??(seg.inlandRiver?startY+freeboard:seg.bankTopY);
    const endTop=seg.bankProfile?.endTopY??(seg.inlandRiver?endY+freeboard:seg.bankTopY);
    const grade:BankGrade={start:{waterY:startY,bedY:bedStartY,topY:startTop},
      end:{waterY:endY,bedY:bedEndY,topY:endTop}};
    for (const side of [-1, 1]) {
      const subSpans=bankSpans(seg,side);
      const section=(t:number)=>bankSection(seg,banks.get(seg),t);
      const axes=(a:number,b:number)=>({a:section(a).normal,b:section(b).normal});
      const wallOff=seg.halfW+wallW*.45;
      // The lower foundation is a graded prism: its top stays below the
      // water at every station, even across a crossing on a steep segment.
      const center=(t:number)=>section(t).at(side*wallOff);
      // A bridge permits a submerged foundation; an open water junction does not.
      const wetCuts=seg.waterwayJunctionBreaks?.[side===1?'right':'left']??[];
      const depths=seg.junctionFoundationDepths?.[side===1?'right':'left']??[];
      for(const [l,r] of pedestrianOpenSpans(wetCuts)){
        // Subdivide only the retained foundation near actual deeper contacts.
        // Upper bank, water surface and existing road reservations are unchanged.
        const stations=foundationStations(l,r,seg.len,depths);
        for(let i=1;i<stations.length;i++){
          const a=stations[i-1],b=stations[i],g0=bankGrade(grade,a),g1=bankGrade(grade,b);
          emitBankPrism(bankBuf,center(a),center(b),wallW,
            {bottom:foundationBottomAt(g0.bottom,a,seg.len,seg.curveDrop,depths),top:g0.lowerTop},
            {bottom:foundationBottomAt(g1.bottom,b,seg.len,seg.curveDrop,depths),top:g1.lowerTop},axes(a,b));
        }
      }
      // Recovered R240 lining is limited to road reservations, never wet cuts.
      emitCanalBankCutFace(bankBuf,seg,side,grade,ax,az,bx,bz);
      // Upper walls and coping use the exact cut endpoints and common grade.
      for(const [t0,t1] of subSpans){
        const subLen=(t1-t0)*seg.len;
        const a=center(t0),b=center(t1),g0=bankGrade(grade,t0),g1=bankGrade(grade,t1);
        emitBankPrism(bankBuf,a,b,wallW,
          {bottom:g0.lowerTop,top:g0.top},{bottom:g1.lowerTop,top:g1.top},axes(t0,t1));
        const cap=emitBankPrism(bankBuf,a,b,wallW+.14,
          {bottom:g0.top,top:g0.top+.12},{bottom:g1.top,top:g1.top+.12},axes(t0,t1));

        // Register only finite visible tops. Never bridge a crossing gap.
        if(seg.kind==='canal')appendCopingSupport(seg,cap,wallW+.14,promenadeStrips,metersPerLat,metersPerLon);

        // In east/south coordinates the positive normal is geographic right.
        // Bank evidence is independent of waterway ID and material selection.
        if(rail&&subLen>=.35&&(rail.side==='both'||rail.side===(side===1?'right':'left'))){
          const target=rail.finish==='yellow'?railBuf:ctx.steelRailBuf;
          if(!target)throw Error('Missing material buffer for '+rail.finish+' bank railing');
          const point=(t:number)=>({
            ...center(t),
            y:bankGrade(grade,t).top+.12,
            lat:seg.a.lat+(seg.b.lat-seg.a.lat)*t-side*section(t).normal.z*wallOff/metersPerLat,
            lon:seg.a.lon+(seg.b.lon-seg.a.lon)*t+side*section(t).normal.x*wallOff/metersPerLon,
            asl:(seg.bankProfile?seg.bankProfile.startTopAsl+(seg.bankProfile.endTopAsl-seg.bankProfile.startTopAsl)*t:
              seg.bankTopAsl+(seg.inlandRiver?(seg.inlandRiver.endAsl-seg.inlandRiver.startAsl)*(t-.5):0))+.12
          });
          emitPhysicalMetalRailing(target,barriers,{a:point(t0),b:point(t1),heightM:rail.heightM,postSpacingM:rail.postSpacingM});
        }
      }
    }
    // Only the independently observed exact end receives transverse concrete
    // and railing; the helper rejects crossing/road clearance conflicts.
    emitObservedCanalTerminal(seg,ctx);
  }

}

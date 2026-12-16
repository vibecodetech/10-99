/**
 * src/planet/canalBankCutFace.ts — L3 exposed canal cut section.
 * emitCanalBankCutFace appends vertical lining only to the concrete buffer
 * of ./chunkChannelGeometry.ts. Depends on ./chunkCorridorTypes.ts, the
 * wall dimension ./channelRoadClearance.ts, ./channelBankProfile.ts, ./meshQuadBuffer.ts and open intervals
 * from ./roadCrossingIntervals.ts. Local east/up/south metres, station 0..1.
 * No extra deck, rail, support, surveyed material inference or persistent state.
 * Deterministic, rejects invalid stations through bankGrade. Opposing cuts
 * and explicit crossings remain open. Provisional bank elevations.
 * R240 recovered, R241 also subtracts open-water junction reservations.
 * tests/canal-bank-cut-face.ts, artifacts/r241-waterway-junction-audit.md, CHANGELOG.md.
 */
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import {bankWallWidth} from './channelRoadClearance.ts';
import {bankGrade,type BankGrade} from './channelBankProfile.ts';
import {pushQuadUV,type PosNormUvBuf} from './meshQuadBuffer.ts';
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';

/** Close only the exposed portion of a one-sided road reservation.
 * An opposing clearance could be a bridge. Keep its original opening. */
export function emitCanalBankCutFace(buf:PosNormUvBuf,s:ResolvedWaterwaySegment,side:number,
 grade:BankGrade,ax:number,az:number,bx:number,bz:number):void{
 if(s.kind!=='canal'||!s.bankBreaks)return;
 const {left,right}=s.bankBreaks;
 const cuts=side===1?right:left;
 if(!cuts.length)return;
 // Preserve R240 lining but never recreate a wall inside a connected waterway.
 const exposed=pedestrianOpenSpans([...pedestrianOpenSpans(cuts),...s.crossingBreaks,...(side===1?left:right),...(s.waterwayJunctionBreaks?.[side===1?'right':'left']??[])]);
 const point=(t:number)=>{
  // A partial cut terminates at the actual inner wall vertex. Its square
  // station differs from the interpolated miter of the continuous wet ribbon.
  // At shared ends without a wall, preserve the wet miter across segments.
  const width=bankWallWidth(s),offset=side*(s.halfW+width*.45);
  const inner=-side*width/2;
  const x=t===0?s.a.e+side*ax:t===1?s.b.e+side*bx:
   s.a.e+(s.b.e-s.a.e)*t+s.nx*offset+s.nx*inner;
  const z=t===0?s.a.s+side*az:t===1?s.b.s+side*bz:
   s.a.s+(s.b.s-s.a.s)*t+s.nz*offset+s.nz*inner;
  const g=bankGrade(grade,t);
  return {x,z,bottom:g.lowerTop,top:g.top};
 };
 for(const [lo,hi] of exposed){
  // Reverse the left bank so each visible face points toward the water.
  const a=point(side===1?lo:hi),b=point(side===1?hi:lo);
  pushQuadUV(buf,a.x,a.bottom,a.z,a.x,a.top,a.z,b.x,b.top,b.z,b.x,b.bottom,b.z,
   0,0,(hi-lo)*s.len,1);
 }
}

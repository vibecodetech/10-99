/**
 * File: src/planet/channelBankProfile.ts — finite retaining-bank mesh profiles.
 * Purpose: keep walls and coping on the same longitudinal grade as channel water/bed.
 * Responsibilities: interpolate endpoint heights, emit finite variable-height prisms.
 * Non-responsibilities: hydraulic survey, road clearance decisions, collision ownership,
 * geodetic projection or bank material selection. Layer L3; caller owns mesh buffers.
 * Depends on meshQuadBuffer.ts; consumers chunkChannelGeometry.ts and
 * tests/channel-bank-grade.ts. Public: bankGrade, emitBankPrism, BankGrade.
 * Units: local east/up/south metres and normalized segment station [0,1].
 * Determinism: pure profile, append-only geometry, no IO. Failures: invalid or
 * inverted profiles and degenerate prisms throw; no silent height correction.
 * Limits: source stage and bank elevations remain estimates; wall collision remains open.
 * R233 optional miter axes via channelBankSections.ts. See tests/canal-bank-seams.ts, r233-audit.md, CHANGELOG.md.
 * Tests: tests/channel-bank-grade.ts; R35 register, geodesy-physics.md.
 * Status: implemented; scoped mesh validation only.
 */
import {pushQuadUV,type PosNormUvBuf} from './meshQuadBuffer.ts';

export interface BankEndpoint {waterY:number;bedY:number;topY:number}
export interface BankGrade {start:BankEndpoint;end:BankEndpoint}
interface Point {x:number;z:number}
interface VerticalSection {bottom:number;top:number}
interface Vertex extends Point {y:number}

/** Interpolate the common stage at a finite station. Both wall volumes share
 * one exact lower/upper interface; the foundation stays 5 cm below water. */
export function bankGrade(grade:BankGrade,t:number):{bottom:number;lowerTop:number;top:number}{
  if(!Number.isFinite(t)||t<0||t>1)throw new RangeError('Invalid bank station');
  const {start,end}=grade;
  // Reject invalid source profile rather than silently build an inverted wall.
  for(const p of [start,end]){
    if(![p.waterY,p.bedY,p.topY].every(Number.isFinite)||p.bedY>=p.waterY||p.topY<=p.waterY)
      throw new RangeError('Invalid retaining bank endpoint');
  }
  const lerp=(a:number,b:number)=>a+(b-a)*t;
  const bottom=lerp(start.bedY,end.bedY)-.05;
  const top=lerp(start.topY,end.topY);
  // Interpolate the same endpoint foundation tops for every cut span.
  // Taking min after interpolation could yield a different interface at a cut.
  const lowerTop=lerp(Math.min(start.topY-.18,start.waterY-.05),
    Math.min(end.topY-.18,end.waterY-.05));
  if(lowerTop<=bottom||top<=lowerTop)throw new RangeError('Inverted bank section');
  return {bottom,lowerTop,top};
}

/** Emit a prism whose two end sections may have different base/top heights.
 * Use the exact finite endpoints and the existing outward CCW face convention.
 * Unlike a translated flat box, every side follows the channel grade. */
export function emitBankPrism(buf:PosNormUvBuf,a:Point,b:Point,width:number,
  start:VerticalSection,end:VerticalSection,axes?:{a:Point;b:Point}):readonly [Vertex,Vertex,Vertex,Vertex]{
  const len=Math.hypot(b.x-a.x,b.z-a.z);
  if(![a.x,a.z,b.x,b.z,width,start.bottom,start.top,end.bottom,end.top].every(Number.isFinite)||
    len<=0||width<=0||start.top<=start.bottom||end.top<=end.bottom)
    throw new RangeError('Invalid retaining bank prism');
  const nx=-(b.z-a.z)/len*width/2,nz=(b.x-a.x)/len*width/2;
  // A miter section can tilt along the wall. Preserve true perpendicular
  // width by using the supplied offset per metre rather than normalizing it.
  const point=(p:Point,side:number,y:number):Vertex=>{
    const axis=p===a?axes?.a:axes?.b;
    if(axis&&(!Number.isFinite(axis.x)||!Number.isFinite(axis.z)))throw RangeError('Invalid bank axis');
    return {x:p.x+(axis?axis.x*width/2:nx)*side,y,z:p.z+(axis?axis.z*width/2:nz)*side};
  };
  const al=point(a,-1,start.top),ar=point(a,1,start.top),br=point(b,1,end.top),bl=point(b,-1,end.top);
  const dl=point(a,-1,start.bottom),dr=point(a,1,start.bottom),er=point(b,1,end.bottom),el=point(b,-1,end.bottom);
  // Each triangle owns its normal even on nonplanar sloping miter caps.
  const quad=(v:Vertex,w:Vertex,x:Vertex,y:Vertex)=>pushQuadUV(buf,v.x,v.y,v.z,w.x,w.y,w.z,x.x,x.y,x.z,y.x,y.y,y.z);
  quad(al,ar,br,bl);quad(el,er,dr,dl);
  // Preserve outward side and end normals for FrontSide renderers.
  quad(dl,al,bl,el);quad(er,br,ar,dr);
  quad(dr,ar,al,dl);quad(el,bl,br,er);
  // Return the emitted diagonal for canalCopingSupport.ts.
  return [al,ar,br,bl];
}

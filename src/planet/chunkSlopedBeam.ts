/**
 * Purpose: emit a rectangular beam along a line with sloped endpoint heights.
 * Responsibility: mesh primitive only; no physics or network work.
 * File: src/planet/chunkSlopedBeam.ts. Depends on chunkGeometryUtils.ts and roadSurfaceTriangles.ts (type).
 * Consumers: chunkBridgeBuilder.ts, swingBridgeSideStructure.ts, chunkMedianGeometry.ts and other structural emitters.
 * Invariant: top and bottom follow the supplied elevation profile; returned top is exactly the emitted quad.
 * Units: local metres; deterministic buffer append; degenerate beam returns null.
 * Tests: tests/median-drain-parity.ts. Knowledge: recording-audit-register.md. Status: CI pending.
 */
import {pushQuadUV,type PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {RoadSurfaceQuad} from './roadSurfaceTriangles.ts';
type P={x:number;y:number;z:number};
export function emitSlopedBeam(buf:PosNormUvBuf,a:P,b:P,width:number,height:number):RoadSurfaceQuad|null{
 const len=Math.hypot(b.x-a.x,b.z-a.z);if(len<0.01)return null;
 const nx=-(b.z-a.z)/len*width/2,nz=(b.x-a.x)/len*width/2;
 const pt=(p:P,s:number,h:number):P=>({x:p.x+nx*s,y:p.y+h*height/2,z:p.z+nz*s});
 const [al,ar,br,bl]=[pt(a,-1,1),pt(a,1,1),pt(b,1,1),pt(b,-1,1)];
 const [dl,dr,er,el]=[pt(a,-1,-1),pt(a,1,-1),pt(b,1,-1),pt(b,-1,-1)];
 const quad=(v:P,w:P,x:P,y:P)=>pushQuadUV(buf,v.x,v.y,v.z,w.x,w.y,w.z,x.x,x.y,x.z,y.x,y.y,y.z);
 quad(al,ar,br,bl);quad(el,er,dr,dl);quad(dl,al,bl,el);quad(er,br,ar,dr);quad(dr,ar,al,dl);quad(el,bl,br,er);
 return [al,ar,br,bl];
}

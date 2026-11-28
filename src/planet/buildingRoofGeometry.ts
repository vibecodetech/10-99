/**
 * File: src/planet/buildingRoofGeometry.ts — footprint-constrained roof construction.
 * Layer L3; emits provisional roof mesh and identical geographic support triangles.
 * Caller owns buffers and registry; no source or persistent asset mutation.
 * Depends on chunkBuildingSurfaces.ts, chunkGeometryUtils.ts types, constants.ts,
 * pedestrianDeckSupport.ts types. Consumer chunkBuildingBuilder.ts.
 * Public emitBuildingRoof. Local east/up/south metres, WGS84 degrees, ASL.
 * Deterministic, no IO. A convex fan is admissible only when its center and
 * eaves pass orientation checks. Concave/ambiguous roofs use a bounded flat
 * proxy at the existing envelope peak; no invented survey or ridge.
 * Non-flat fallback closes the vertical roof/wall gap with perimeter faces;
 * support triangles exclude those vertical faces. Invalid triangulation fails explicitly.
 * No roof overhang for flat proxies.
 * Tests tests/building-roof-parity.ts; knowledge world-reconstruction.md.
 * CHANGELOG.md v0.1.19-alpha. Status experimental; survey and live acceptance open.
 */
import {emitConstrainedFlatRoof,pushColoredTri,pushWallQuad} from './chunkBuildingSurfaces.ts';
import type {PosNormUvColBuf} from './chunkGeometryUtils.ts';
import type {DeckTriangle,DeckVertex} from './pedestrianDeckSupport.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';
type Point={e:number;s:number};
type Input={ring:readonly Point[];eaves:readonly Point[];center:Point;flat:boolean;
 baseY:number;peakY:number;lat:number;lon:number;my:number;mx:number;rgb:readonly[number,number,number]};
function cross(a:Point,b:Point,c:Point){
 return (b.e-a.e)*(c.s-a.s)-(b.s-a.s)*(c.e-a.e);
}
/** Strict convexity and interior center, not just a signed polygon area. */
function validFan(ring:readonly Point[],center:Point):boolean{
 if(ring.length<3)return false;
 let sign=0;
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],c=ring[(i+2)%ring.length];
  const turn=cross(a,b,c);
  if(Math.abs(turn)<1e-7)return false;
  if(!sign)sign=Math.sign(turn);
  if(turn*sign<=0||cross(a,b,center)*sign<=1e-7)return false;
 }
 // Consistent turns alone do not exclude a self-crossing star polygon.
 for(let i=0;i<ring.length;i++)for(let j=0;j<ring.length;j++){
  if(j===i||j===(i+1)%ring.length)continue;
  if(cross(ring[i],ring[(i+1)%ring.length],ring[j])*sign< -1e-7)return false;
 }
 return true;
}
export function emitBuildingRoof(buf:PosNormUvColBuf,input:Input){
 const {ring,eaves,center,flat,baseY,peakY,lat,lon,my,mx,rgb}=input;
 const start=buf.pos.length;
 const fan=!flat&&validFan(ring,center)&&validFan(eaves,center);
 // Only use a pitched fan for a simple convex envelope. A flat provisional
 // substitute is not an accepted architectural profile for a concave building.
 if(!fan)emitConstrainedFlatRoof(buf,ring,peakY,rgb);
 else{
  const [r,g,b]=rgb;
  for(let i=0;i<eaves.length;i++){
   const a=eaves[i],c=eaves[(i+1)%eaves.length];
   const [p,q]=cross(a,c,center)<0?[a,c]:[c,a];
   pushColoredTri(buf,p.e,baseY,p.s,p.e*.32,p.s*.32,r*.9,g*.9,b*.9,
    q.e,baseY,q.s,q.e*.32,q.s*.32,r*.9,g*.9,b*.9,
    center.e,peakY,center.s,center.e*.32,center.s*.32,r,g,b);
  }
 }
 // Read the actual emitted vertices, not the intended scalar height or footprint.
 const vertex=(i:number):DeckVertex=>{
  const e=buf.pos[i],y=buf.pos[i+1],s=buf.pos[i+2];
  return [lat-s/my,lon+e/mx,y+(e*e+s*s)/(2*WGS84_MEAN_RADIUS)];
 };
 const triangles:DeckTriangle[]=[];
 for(let i=start;i<buf.pos.length;i+=9)triangles.push([vertex(i),vertex(i+3),vertex(i+6)]);
 if(!triangles.length)throw Error('Building roof emitted no physical triangles');
 // Concave pitched fallback formerly left a visible air gap from wall top
 // to the flat peak. Close the existing envelope without adding support faces
 // or extending outside the footprint. Flat parapets already own these walls.
 if(!fan&&!flat&&peakY>baseY){
  const area=ring.reduce((n,p,i)=>{const q=ring[(i+1)%ring.length];return n+p.e*q.s-q.e*p.s;},0);
  const perimeter=area<0?ring:[...ring].reverse();
  for(let i=0;i<perimeter.length;i++){
   const a=perimeter[i],b=perimeter[(i+1)%perimeter.length],len=Math.hypot(b.e-a.e,b.s-a.s);
   if(len>.001)pushWallQuad(buf,a.e,a.s,b.e,b.s,baseY,peakY,0,len/4.2,0,(peakY-baseY)/4.2,...rgb,.9,1);
  }
 }
 return {triangles,note:fan?'provisional convex pitched roof':flat?'provisional footprint-constrained flat roof':'unverified concave roof profile; bounded flat proxy'};
}

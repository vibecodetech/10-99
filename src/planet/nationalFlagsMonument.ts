/**
 * 10-99 — National Flags Monument, Belize City (photo-informed, not surveyed).
 * Anchored by OSM n_4946074275 within w_25976873. All dimensions, pole count,
 * and orientation below are provisional. Permanent sculpture is independent
 * of the date-dependent flag display. Emits local metres, no runtime network.
 * Only masonry boxes currently emit solid footprints; sculpture, poles and
 * ornamental plants are visual-only pending a measured collision profile.
 */
import {pushColoredBox,pushColoredTaperedCylinder,pushQuadUV,type PosNormUvColBuf} from './chunkGeometryUtils.ts';

type RGB=[number,number,number];
type Point=[number,number,number];
export interface MonumentSolid {x:number; z:number; halfX:number; halfZ:number; bottomY:number; topY:number}
export const NATIONAL_FLAGS_POI='n_4946074275';
export const NATIONAL_FLAGS_ROAD='w_25976873';

const GOLD:RGB=[.92,.58,.045], STONE:RGB=[.11,.28,.25], CAP:RGB=[.38,.48,.44];
const WHITE:RGB=[.93,.93,.89], BLUE:RGB=[.025,.10,.52], RED:RGB=[.78,.035,.065];

function quad(buf:PosNormUvColBuf,a:Point,b:Point,c:Point,d:Point,color:RGB):void {
  pushQuadUV(buf,...a,...b,...c,...d);
  for(let i=0;i<6;i++)buf.col.push(...color);
}

// Annular ribbon extrusion, with both faces, inside/outside edges and end caps.
// Sculpture faces approximately east; field survey of azimuth still needed.
function arc(buf:PosNormUvColBuf,x:number,y:number,z:number,r:number,from:number,to:number):void {
  const halfBand=.15,halfDepth=.12,n=48;
  const p=(angle:number,radius:number,depth:number):Point=>[x+depth,y+Math.sin(angle)*radius,z+Math.cos(angle)*radius];
  for(let i=0;i<n;i++){
    const a=from+(to-from)*i/n,b=from+(to-from)*(i+1)/n;
    const o=r+halfBand,j=r-halfBand,f=halfDepth,k=-halfDepth;
    quad(buf,p(a,o,f),p(a,j,f),p(b,j,f),p(b,o,f),GOLD);
    quad(buf,p(b,o,k),p(b,j,k),p(a,j,k),p(a,o,k),GOLD);
    quad(buf,p(a,o,k),p(a,o,f),p(b,o,f),p(b,o,k),GOLD);
    quad(buf,p(a,j,f),p(a,j,k),p(b,j,k),p(b,j,f),GOLD);
  }
  if(to-from<Math.PI*2-1e-6){
    quad(buf,p(from,r+halfBand,-halfDepth),p(from,r-halfBand,-halfDepth),p(from,r-halfBand,halfDepth),p(from,r+halfBand,halfDepth),GOLD);
    quad(buf,p(to,r+halfBand,halfDepth),p(to,r-halfBand,halfDepth),p(to,r-halfBand,-halfDepth),p(to,r+halfBand,-halfDepth),GOLD);
  }
}

// September Belize display reference, not a claim about today's flags.
// Simplified centre emblem, not an official coat-of-arms reproduction.
function flag(buf:PosNormUvColBuf,x:number,y:number,z:number,w:number,h:number):void {
  const p=(u:number,v:number,offset=0):Point=>[x-w*u*.92,y+h*v+.07*Math.sin(u*Math.PI),z+w*u*.39+.11*Math.sin(u*Math.PI*2)+offset];
  for(let i=0;i<12;i++){
    const a=i/12,b=(i+1)/12;
    for(const [low,high,col] of [[0,.15,RED],[.15,.85,BLUE],[.85,1,RED]] as [number,number,RGB][])
      quad(buf,p(a,low),p(b,low),p(b,high),p(a,high),col);
  }
  // Small white disc on both faces of the cloth, following the cloth profile.
  const center=p(.5,.5);
  for(const offset of [-.007,.007])for(let i=0;i<24;i++){
    const a=i*Math.PI/12,b=(i+1)*Math.PI/12;
    const q=(t:number)=>p(.5+Math.cos(t)*h*.26/w,.5+Math.sin(t)*.26,offset);
    const c:Point=[center[0],center[1],center[2]+offset];
    // Use one real triangle (not a degenerate quad).
    const a0=q(a),b0=q(b);
    const ux=a0[0]-c[0],uy=a0[1]-c[1],uz=a0[2]-c[2],vx=b0[0]-c[0],vy=b0[1]-c[1],vz=b0[2]-c[2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;
    buf.pos.push(...c,...a0,...b0);for(let k=0;k<3;k++){buf.norm.push(nx/l,ny/l,nz/l);buf.col.push(...WHITE);}buf.uv.push(.5,.5,0,0,1,0);
  }
}

export function emitNationalFlagsMonument(buf:PosNormUvColBuf,x:number,y:number,z:number,display:'belize'|'bare'='belize'):MonumentSolid[]{
  const solids:MonumentSolid[]=[];
  // Dark green stone central wall and stepped side piers; cap has separate colour.
  const masonry=(cx:number,cz:number,sx:number,sz:number,h:number)=>{
    pushColoredBox(buf,cx,y+h/2,cz,0,1,sx,h,sz,...STONE);
    pushColoredBox(buf,cx,y+h+.055,cz,0,1,sx+.08,.11,sz+.08,...CAP);
    solids.push({x:cx,z:cz,halfX:(sx+.08)/2,halfZ:(sz+.08)/2,bottomY:y,topY:y+h+.11});
  };
  masonry(x-.85,z,1.15,5.9,1.30);
  for(const side of [-1,1]){
    masonry(x-.72,z+side*2.25,1.35,1.15,2.65);
    masonry(x-.72,z+side*3.15,1.25,.65,1.75);
  }
  // Interlocking lower ring and open upper crescent, not a flat billboard.
  arc(buf,x+.02,y+1.85,z,1.46,0,Math.PI*2);
  arc(buf,x+.25,y+3.55,z,1.48,Math.PI*.77,Math.PI*2.23);
  // Tall central pole and two flanking curved groups; estimated 16 outer poles.
  const poles=[{x:x+1.05,z,h:12.4}];
  for(let i=0;i<16;i++){
    const a=(i+.5)*Math.PI/8;
    poles.push({x:x+Math.cos(a)*7.5,z:z+Math.sin(a)*9,h:8.8+1.2*(i%3)/2});
  }
  for(const [i,p] of poles.entries()){
    pushColoredTaperedCylinder(buf,p.x,y,p.z,.062,.038,p.h,...WHITE,10);
    pushColoredTaperedCylinder(buf,p.x,y+p.h,p.z,.085,.035,.13,...GOLD,10);
    if(display==='belize'){const w=i===0?2.5:1.8,h=w*.6;flag(buf,p.x,y+p.h-h-.18,p.z,w,h);}
  }
  return solids;
}

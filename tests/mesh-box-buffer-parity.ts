/**
 * File: tests/mesh-box-buffer-parity.ts — exact box primitive regression.
 * Engineering CPU fixture; verifies numeric append, winding, physical extents
 * and the intentional legacy open bottom. No GPU, collision or source edits.
 * Depends on src/planet/meshPrimitiveBuffers.ts, src/planet/meshQuadBuffer.ts
 * and node:assert/strict. Consumer scripts/validateGeometry.mjs.
 * Local metres, dimensionless UV/RGB and unit normals. Deterministic seeded
 * inputs, exact signed-zero equality; failure exits nonzero.
 * KB r206-mesh-box-audit.md; CHANGELOG.md. Integrated R208.
 */
import assert from 'node:assert/strict';
import {createPosNormUvColBuf,pushBox,pushColoredBox,pushQuadUV,type PosNormUvColBuf} from '../src/planet/meshPrimitiveBuffers.ts';
type Box=readonly [number,number,number,number,number,number,number,number];
// Frozen pre-R206 corner construction and face order, using the same current quad writer on both sides.
function legacy(buf:PosNormUvColBuf,box:Box,r:number,g:number,b:number):void{
 const [cx,cy,cz,dx,dz,width,height,length]=box;
 const nx=-dz,nz=dx,hw=width*.5,hh=height*.5,hl=length*.5;
 const p=(sw:number,sh:number,sl:number):[number,number,number]=>[
  cx+nx*hw*sw+dx*hl*sl,cy+hh*sh,cz+nz*hw*sw+dz*hl*sl];
 const fbl=p(-1,-1,-1),fbr=p(1,-1,-1),ftl=p(-1,1,-1),ftr=p(1,1,-1);
 const bbl=p(-1,-1,1),bbr=p(1,-1,1),btl=p(-1,1,1),btr=p(1,1,1);
 const uvL=Math.max(.2,length*.25),uvH=Math.max(.2,height*.25),uvW=Math.max(.2,width*.25);
 pushQuadUV(buf,...ftl,...ftr,...btr,...btl,0,0,uvW,uvL);
 pushQuadUV(buf,...fbl,...ftl,...btl,...bbl,0,0,uvH,uvL);
 pushQuadUV(buf,...bbr,...btr,...ftr,...fbr,0,0,uvH,uvL);
 pushQuadUV(buf,...fbr,...ftr,...ftl,...fbl,0,0,uvH,uvW);
 pushQuadUV(buf,...bbl,...btl,...btr,...bbr,0,0,uvH,uvW);
 for(let i=0;i<30;i++)buf.col.push(r,g,b);
}
let seed=0xa2040b11;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const cases:Box[]=[[0,-0,-0,1,-0,0,0,0],[-0,0,0,-0,1,2,3,4],[1e12,1e12,-1e12,0,1,1e-6,1e-6,1e-6]];
for(let i=0;i<4096;i++){
 const angle=rand()*Math.PI*2;
 cases.push([rand()*3000-1500,rand()*60-10,rand()*3000-1500,Math.cos(angle),Math.sin(angle),.05+rand()*15,.05+rand()*20,.05+rand()*15]);
}
let exact=0;
// Each case starts with an existing quad to test append-only behavior and color counts.
for(const box of cases){
 const a=createPosNormUvColBuf(),b=createPosNormUvColBuf();
 const prefix=(buf:PosNormUvColBuf)=>{
  pushQuadUV(buf,0,0,0,0,0,1,1,0,1,1,0,0);
  for(let i=0;i<6;i++)buf.col.push(.3,.4,.5);
 };
 prefix(a);prefix(b);
 const r=rand(),g=rand(),blue=rand();
 legacy(a,box,r,g,blue);pushColoredBox(b,...box,r,g,blue);
 for(const key of ['pos','norm','uv','col'] as const){
  assert.equal(a[key].length,b[key].length);
  for(let i=0;i<a[key].length;i++){assert.ok(Object.is(a[key][i],b[key][i]));exact++;}
 }
}
// Independently check face normals, winding and oriented dimensions on physical boxes.
let physical=0;
for(const angle of [0,Math.PI/2,Math.PI,Math.PI/4,-Math.PI/3]){
 const dx=Math.cos(angle),dz=Math.sin(angle),nx=-dz,nz=dx;
 const b=createPosNormUvColBuf();pushBox(b,10,20,30,dx,dz,4,6,8);
 assert.equal(b.pos.length,90);assert.equal(b.norm.length,90);assert.equal(b.uv.length,60);assert.equal(b.col.length,0);
 const expected=[[0,1,0],[-nx,0,-nz],[nx,0,nz],[-dx,0,-dz],[dx,0,dz]];
 for(let face=0;face<5;face++){
  const base=face*18;
  // The measured cross product must agree with the intended outward normal.
  for(let tri=0;tri<2;tri++){
   const k=base+tri*9,p=b.pos;
   const ux=p[k+3]-p[k],uy=p[k+4]-p[k+1],uz=p[k+5]-p[k+2];
   const vx=p[k+6]-p[k],vy=p[k+7]-p[k+1],vz=p[k+8]-p[k+2];
   const cross=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx],len=Math.hypot(...cross);
   assert.ok(len>0);
   for(let axis=0;axis<3;axis++){
    assert.ok(Math.abs(cross[axis]/len-expected[face][axis])<1e-12);
    for(let v=0;v<3;v++)assert.ok(Math.abs(b.norm[k+3*v+axis]-expected[face][axis])<1e-12);
   }
   physical++;
  }
 }
 let minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity,minY=Infinity,maxY=-Infinity;
 for(let i=0;i<b.pos.length;i+=3){
  const x=b.pos[i]-10,z=b.pos[i+2]-30,u=x*nx+z*nz,v=x*dx+z*dz;
  minU=Math.min(minU,u);maxU=Math.max(maxU,u);minV=Math.min(minV,v);maxV=Math.max(maxV,v);
  minY=Math.min(minY,b.pos[i+1]);maxY=Math.max(maxY,b.pos[i+1]);
 }
 for(const [actual,wanted] of [[minU,-2],[maxU,2],[minV,-4],[maxV,4],[minY,17],[maxY,23]])assert.ok(Math.abs(actual-wanted)<1e-12);
 physical++;
}
console.log('MESH_BOX_BUFFER_PARITY_PASS',JSON.stringify({cases:cases.length,exact,physical}));

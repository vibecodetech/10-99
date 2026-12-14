/**
 * File: tests/mesh-disk-normal-parity.ts — circular fan normal regression.
 * Engineering CPU fixture, owns only generated test buffers. Independent
 * triangle measurements, frozen legacy positions/UVs and append contracts;
 * not scene rendering, collision, survey or physical ground acceptance.
 * Depends on src/planet/meshPrimitiveBuffers.ts and node:assert/strict;
 * consumer scripts/validateGeometry.mjs. Local metres, dimensionless unit
 * normals/UVs. Deterministic, no IO; assert failure exits nonzero.
 * KB r207-disk-normal-audit.md; CHANGELOG.md. Integrated R208.
 */
import assert from 'node:assert/strict';
import {createPosNormUvBuf,pushDisk,pushQuadUV,pushTaperedCylinder,type PosNormUvBuf} from '../src/planet/meshPrimitiveBuffers.ts';
// Freeze the pre-R207 output for position/UV parity and flat normal controls.
function legacy(buf:PosNormUvBuf,cx:number,y:number,cz:number,radius:number,segments:number,uvScale:number,domeRise:number):void{
 const cy=y+domeRise;
 for(let i=0;i<segments;i++){
  const a0=(i/segments)*Math.PI*2,a1=((i+1)/segments)*Math.PI*2;
  const x0=cx+Math.cos(a0)*radius,z0=cz+Math.sin(a0)*radius;
  const x1=cx+Math.cos(a1)*radius,z1=cz+Math.sin(a1)*radius;
  buf.pos.push(cx,cy,cz,x1,y,z1,x0,y,z0);
  buf.norm.push(0,1,0,0,1,0,0,1,0);
  buf.uv.push(.5,.5,.5+Math.cos(a1)*radius*uvScale,.5+Math.sin(a1)*radius*uvScale,.5+Math.cos(a0)*radius*uvScale,.5+Math.sin(a0)*radius*uvScale);
 }
}
let cases=0,faces=0,exact=0,sloped=0,flat=0,maxLegacyError=0;
// Mix actual roundabout rise with convex, concave, flat and offset geometry.
for(const [cx,y,cz] of [[0,0,0],[1200,-4,-900],[-1e7,500,1e7]]){
 for(const radius of [2,8,20])for(const segments of [3,8,16,48])for(const rise of [0,.52,-.52,2]){
  const a=createPosNormUvBuf(),b=createPosNormUvBuf();
  // Preserve prior contents; normal correction is append-only.
  for(const buf of [a,b])pushQuadUV(buf,0,0,0,0,0,1,1,0,1,1,0,0);
  legacy(a,cx,y,cz,radius,segments,.08,rise);
  pushDisk(b,cx,y,cz,radius,segments,.08,rise);
  for(const key of ['pos','uv'] as const){
   assert.equal(a[key].length,b[key].length);
   for(let i=0;i<a[key].length;i++){assert.ok(Object.is(a[key][i],b[key][i]));exact++;}
  }
  assert.equal(b.norm.length,b.pos.length);
  assert.deepEqual(b.norm.slice(0,18),a.norm.slice(0,18));
  if(rise===0){assert.deepEqual(b.norm,a.norm);flat++;}
  else sloped++;
  // Independently measure each actual emitted triangle and its vertex normals.
  for(let k=18;k<b.pos.length;k+=9){
   const p=b.pos,ux=p[k+3]-p[k],uy=p[k+4]-p[k+1],uz=p[k+5]-p[k+2];
   const vx=p[k+6]-p[k],vy=p[k+7]-p[k+1],vz=p[k+8]-p[k+2];
   const cross=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx],length=Math.hypot(...cross);
   assert.ok(length>0&&cross[1]>0);
   const unit=cross.map(n=>n/length);
   maxLegacyError=Math.max(maxLegacyError,Math.acos(Math.min(1,unit[1]))*180/Math.PI);
   for(let v=0;v<3;v++){
    const n=b.norm.slice(k+3*v,k+3*v+3);
    assert.ok(Math.abs(Math.hypot(...n)-1)<1e-12);
    assert.ok(Math.abs(n[0]*ux+n[1]*uy+n[2]*uz)<1e-10);
    assert.ok(Math.abs(n[0]*vx+n[1]*vy+n[2]*vz)<1e-10);
    for(let axis=0;axis<3;axis++)assert.ok(Math.abs(n[axis]-unit[axis])<1e-12);
   }
   faces++;
  }
  cases++;
 }
}
// Flat cylinder caps retain exact upward normals and the same vertex counts.
const cylinder=createPosNormUvBuf();pushTaperedCylinder(cylinder,1,2,3,2,1,4,16,true);
assert.equal(cylinder.pos.length,(16*6+16*3)*3);
for(let i=16*18;i<cylinder.norm.length;i+=3)assert.deepEqual(cylinder.norm.slice(i,i+3),[0,1,0]);
// Legacy degenerate fan and rounded-away rise retain their historical upward normal.
for(const [cx,y,cz,radius,rise] of [[0,0,0,0,.52],[0,1e16,0,2,.52]]){
 const a=createPosNormUvBuf(),b=createPosNormUvBuf();legacy(a,cx,y,cz,radius,16,.08,rise);pushDisk(b,cx,y,cz,radius,16,.08,rise);assert.deepEqual(b,a);
}
console.log('MESH_DISK_NORMAL_PARITY_PASS',JSON.stringify({cases,faces,exact,sloped,flat,maxLegacyError,flatCapVertices:48,degenerateControls:2}));

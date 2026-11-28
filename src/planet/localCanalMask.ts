/**
 * Purpose: rasterize actual visible canal footprints into a local terrain cutout.
 * Responsibility: remove coarse micro-terrain fragments from narrow constructed channels.
 * Dependencies: resolved channel segments and Three.js canvas texture.
 * Invariants: no mask for unrendered canals, no whole-cell removal, no external calls.
 * Limitations: local patch only; texture resolution ~0.30 m at 620 m extent.
 */
import * as THREE from 'three';
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
export class LocalCanalMask{
 readonly canvas=document.createElement('canvas');
 readonly texture:THREE.CanvasTexture;
 constructor(){
  this.canvas.width=this.canvas.height=2048;
  this.texture=new THREE.CanvasTexture(this.canvas);
  this.texture.minFilter=THREE.NearestFilter;this.texture.magFilter=THREE.NearestFilter;
  this.texture.generateMipmaps=false;this.texture.flipY=false;
 }
 rebuild(segs:readonly ResolvedWaterwaySegment[],lat:number,lon:number,my:number,mx:number,half:number):void{
  const c=this.canvas.getContext('2d');if(!c)return;
  const n=this.canvas.width,scale=n/(2*half);
  c.fillStyle='#000';c.fillRect(0,0,n,n);c.fillStyle='#fff';
  for(const s of segs){
   const ax=(s.a.lon-lon)*mx,az=-(s.a.lat-lat)*my,bx=(s.b.lon-lon)*mx,bz=-(s.b.lat-lat)*my;
   const len=Math.hypot(bx-ax,bz-az);if(len<.05)continue;
   // Exact finite ribbon footprint shared with channel renderer. Slightly extend
   // into the concrete walls to suppress green hairlines at raster pixel edges.
   const w=s.halfW+Math.min(.12,s.halfW*.15),nx=-(bz-az)/len*w,nz=(bx-ax)/len*w;
   c.beginPath();
   [[ax-nx,az-nz],[ax+nx,az+nz],[bx+nx,bz+nz],[bx-nx,bz-nz]].forEach(([x,z],i)=>{
    const px=(x+half)*scale,py=(z+half)*scale;
    if(i===0)c.moveTo(px,py);else c.lineTo(px,py);
   });
   c.closePath();c.fill();
  }
  this.texture.needsUpdate=true;
 }
 dispose(){this.texture.dispose();}
}

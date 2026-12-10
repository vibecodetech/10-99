/**
 * File: src/planet/buildingNameSigns.ts
 * Purpose: batched readable source-backed physical building signs.
 * Layer L3 presentation; caller owns returned geometry/material/texture lifecycle.
 * Depends on three; consumers: chunkBuildingBuilder.ts (record type/helper),
 * narcoChunk3dManager.ts, tests/urban-detail-repair.ts.
 * Public: BuildingNameSign, createBuildingNameSign, buildBuildingSignBatches.
 * Units: local east/up/south metres, atlas pixels. Deterministic layout, no network.
 * Non-responsibilities: exact brand logos, occupant validation, surveyed signs, collision.
 * Invariants: only supplied real names; bounded wall surface, 128 entries per atlas;
 * 0.095 m wall offset, no billboard or artificial floating label.
 * Failure: unavailable canvas context throws explicitly; R87 releases completed pages on failure. Empty inputs allocate nothing.
 * Limits: neutral nameplates, not exact signage or current operating status.
 * Tests: tests/urban-detail-repair.ts; CHANGELOG.md; world-reconstruction.md.
 * Status: implemented, browser acceptance pending.
 */
import * as T from 'three';
export type BuildingNameSign={id:string;name:string;x:number;y:number;z:number;dx:number;dz:number;width:number;height:number};
export function createBuildingNameSign(id:string,name:string,x:number,z:number,dirX:number,dirZ:number,edgeM:number,baseY:number,wallM:number,doorM:number):BuildingNameSign|null{
 if(!name.trim()||edgeM<2.6||wallM<1.8)return null;
 const height=Math.min(.48,wallM*.17);
 const y=baseY+Math.min(wallM-height*.5-.06,Math.max(height*.5+.1,doorM+.62));
 return {id,name:name.trim(),x:x-dirZ*.095,y,z:z+dirX*.095,dx:dirX,dz:dirZ,width:Math.min(edgeM*.82,Math.max(1.7,name.length*.13)),height};
}
const COLS=8,ROWS=16,CELL_W=256,CELL_H=64,CAPACITY=COLS*ROWS;
export type BuildingSignBatch={geometry:T.BufferGeometry;material:T.MeshBasicMaterial;texture:T.CanvasTexture};
/** One texture and merged geometry per bounded atlas, no per-building draw calls. */
export function buildBuildingSignBatches(signs:readonly BuildingNameSign[]):BuildingSignBatch[]{
 const batches:BuildingSignBatch[]=[];
 try{
 for(let start=0;start<signs.length;start+=CAPACITY){
   const page=signs.slice(start,start+CAPACITY),canvas=document.createElement('canvas');
   // Allocate only occupied rows/columns; sparse rural chunks must not pay
   // for a full 8 MiB atlas. Page capacity remains bounded.
   const cols=Math.min(COLS,page.length),rows=Math.ceil(page.length/cols);
   canvas.width=cols*CELL_W;canvas.height=rows*CELL_H;
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('Building sign atlas canvas unavailable');
   const pos:number[]=[],uv:number[]=[];
   for(let i=0;i<page.length;i++){
     const s=page[i],col=i%cols,row=Math.floor(i/cols),x=col*CELL_W,y=row*CELL_H;
     // Gutters and inset border prevent neighboring atlas bleed.
     ctx.fillStyle='#263b42';ctx.fillRect(x,y,CELL_W,CELL_H);
     ctx.strokeStyle='#d7d8d2';ctx.lineWidth=2;ctx.strokeRect(x+4,y+4,CELL_W-8,CELL_H-8);
     ctx.fillStyle='#f5f3e8';ctx.textAlign='center';ctx.textBaseline='middle';
     let size=30;ctx.font='bold '+size+'px sans-serif';
     while(ctx.measureText(s.name).width>CELL_W-16&&size>12){size--;ctx.font='bold '+size+'px sans-serif';}
     ctx.fillText(s.name,x+CELL_W/2,y+CELL_H/2,CELL_W-16);
     const w=s.width/2,h=s.height/2,ax=s.x-s.dx*w,az=s.z-s.dz*w,bx=s.x+s.dx*w,bz=s.z+s.dz*w;
     pos.push(ax,s.y-h,az,bx,s.y-h,bz,bx,s.y+h,bz,ax,s.y-h,az,bx,s.y+h,bz,ax,s.y+h,az);
     const u0=(x+2)/canvas.width,u1=(x+CELL_W-2)/canvas.width,v0=1-(y+CELL_H-2)/canvas.height,v1=1-(y+2)/canvas.height;
     uv.push(u0,v0,u1,v0,u1,v1,u0,v0,u1,v1,u0,v1);
   }
   const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.computeVertexNormals();
   const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
   const material=new T.MeshBasicMaterial({map:texture,side:T.FrontSide});
   batches.push({geometry,material,texture});
 }
 return batches;
 }catch(error){
   // A later canvas page can fail after earlier pages have been allocated.
   const failures:unknown[]=[error];
   for(const batch of batches)for(const resource of [batch.geometry,batch.material,batch.texture])try{resource.dispose();}catch(cleanup){failures.push(cleanup);}
   if(failures.length>1)throw new AggregateError(failures,"Sign atlas construction and cleanup failed");
   throw error;
 }
}

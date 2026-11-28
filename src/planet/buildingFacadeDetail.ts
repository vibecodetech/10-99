/**
 * File: src/planet/buildingFacadeDetail.ts
 * Purpose: add scale-correct shallow window joinery and storey detailing.
 * Layer L3 geometry helpers; caller owns buffers. Depends on chunkGeometryUtils.ts.
 * Consumer: chunkBuildingBuilder.ts; tests/urban-detail-repair.ts.
 * Public: emitWindowJoinery, emitFacadeFloorBand. Units: local metres, RGB.
 * Non-responsibilities: surveyed fenestration, interiors, collision or style replication.
 * Deterministic; no external assets; all details <=0.095 m from wall plane.
 * Limits: generic procedural details; bounded per-window polygon cost.
 * Tests: tests/urban-detail-repair.ts; CHANGELOG.md; world-reconstruction.md.
 * Status: implemented, visual/performance acceptance pending.
 */
import {pushColoredBox,type PosNormUvColBuf} from './chunkGeometryUtils.ts';
export function emitWindowJoinery(buf:PosNormUvColBuf,x:number,z:number,y:number,w:number,h:number,nx:number,nz:number,commercial:boolean):void{
 if(w<.35||h<.35)return;
 const rgb:[number,number,number]=commercial?[.30,.33,.34]:[.82,.80,.74];
 const dx=nz,dz=-nx,depth=.034,offset=.073;
 const box=(cx:number,cz:number,cy:number,width:number,height:number)=>pushColoredBox(buf,cx+nx*offset,cy,cz+nz*offset,nx,nz,width,height,depth,...rgb);
 // Four shallow frame members and a vertical mullion, leaving glass visible.
 for(const s of [-1,1]){
   box(x+dx*s*w*.5,z+dz*s*w*.5,y,.045,h+.06);
   box(x,z,y+s*h*.5,w+.09,.045);
 }
 box(x,z,y,.035,h);
 // Physical lower sill, still within the facade's narrow decoration margin.
 pushColoredBox(buf,x+nx*.055,y-h*.5-.065,z+nz*.055,nx,nz,w+.13,.065,.075,.60,.58,.54);
}
export function emitFacadeFloorBand(buf:PosNormUvColBuf,x:number,z:number,y:number,len:number,nx:number,nz:number,rgb:readonly [number,number,number]):void{
 if(len<2)return;
 pushColoredBox(buf,x+nx*.04,y,z+nz*.04,nx,nz,len-.18,.095,.075,rgb[0]*.83,rgb[1]*.83,rgb[2]*.83);
}

/**
 * src/botany/leafAnatomy.ts — species profiles, phyllotaxis and leaf geometry.
 * Construction layer; uses Three vectors/colors, habitat.ts and leafSurface.ts; writes into
 * PlantMesh via a type-only dependency. Consumers: plantMesh.ts and tree.ts.
 * Local metres, Y-up; deterministic and no I/O. Caller owns mesh lifetime.
 * Petiole and lamina share attachment coordinates; intersections are not Boolean unions.
 * Tests: tests/leaf-anatomy.ts; knowledge: artifacts/r264-leaf-anatomy.md.
 * R265 implemented; biological dimensions are representative procedural values.
 */
import {Color,Vector3} from 'three';
import {profiles,type Species} from './habitat.ts';
import type {PlantMesh} from './plantMesh.ts';
import {emitLamina} from './leafSurface.ts';

// Distinguish the diagnostic structures without encoding one location or seed.
export const anatomy = {
 red:{paired:true,width:.275,petiole:.14,apex:.48,glands:false,underside:0xa7ba7d},
 black:{paired:true,width:.235,petiole:.12,apex:.9,glands:false,underside:0xb7bcb0},
 white:{paired:true,width:.34,petiole:.23,apex:.38,glands:true,underside:0xa5b77b},
 buttonwood:{paired:false,width:.19,petiole:.16,apex:1.05,glands:true,underside:0x94a67e},
 oak:{paired:false,width:.32,petiole:.13,apex:.65,glands:false,underside:0x8fa56e},
 birch:{paired:false,width:.28,petiole:.18,apex:.95,glands:false,underside:0x9caf78}
} as const;

export interface LeafAttachment {
 node:Vector3;
 base:Vector3;
 direction:Vector3;
 side:Vector3;
 normal:Vector3;
 length:number;
}

// Opposite pairs share their exact node. Alternate leaves occupy separate nodes.
// Local frame is perpendicular to the actual twig so rotated shoots preserve this rule.
export function leafAttachments(kind:Species,start:Vector3,end:Vector3,count:number,phase=0):LeafAttachment[]{
 const form=anatomy[kind],axis=end.clone().sub(start).normalize();
 if(axis.lengthSq()===0||!Number.isInteger(count)||count<2||(form.paired&&count%2))throw Error('Invalid leafy shoot');
 const reference=Math.abs(axis.y)<.9?new Vector3(0,1,0):new Vector3(1,0,0);
 const u=new Vector3().crossVectors(axis,reference).normalize(),v=new Vector3().crossVectors(axis,u);
 const nodes=form.paired?count/2:count;
 return Array.from({length:count},(_,i)=>{
  const station=form.paired?Math.floor(i/2):i;
  const t=.18+.7*station/(nodes-1||1);
  const node=start.clone().lerp(end,t);
  const azimuth=phase+(form.paired?station*Math.PI/2+(i%2)*Math.PI:station*2.39996);
  const lateral=u.clone().multiplyScalar(Math.cos(azimuth)).addScaledVector(v,Math.sin(azimuth));
  const direction=lateral.addScaledVector(axis,.32).normalize();
  const side=new Vector3().crossVectors(axis,direction).normalize();
  const normal=new Vector3().crossVectors(direction,side).normalize();
  const length=profiles[kind].length*(.86+.14*t);
  const base=node.clone().addScaledVector(direction,length*form.petiole);
  return {node,base,direction,side,normal,length};
 });
}

// Build the petiole first, then both halves of the curved lamina around the midrib.
// Distant shoots use fewer rows; both use separately colored lower faces.
export function emitLeaf(mesh:PlantMesh,kind:Species,leaf:LeafAttachment,detailed:boolean){
 const form=anatomy[kind],{node,base,direction,side,normal,length}=leaf;
 const color=new Color(profiles[kind].leaf),petiole=new Color(kind==='white'?0xa94833:0x74884a);
 // Use a rounded, tapered petiole with its final section buried inside the blade collar.
 const neck=node.clone().lerp(base,.55);
 neck.addScaledVector(normal,-length*.012);
 if(detailed)mesh.woodPath([node,neck,base],[length*.017,length*.013,length*.010],petiole,5);
 else mesh.woodPath([node,base],[length*.017,length*.010],petiole,4);
 emitLamina(mesh,kind,leaf,form,color,detailed);
 // Visible gland pair at the petiole/blade transition; distinct from salt crystals.
 if(form.glands)for(const sign of [-1,1]){
  const root=base.clone().addScaledVector(direction,-length*.018).addScaledVector(side,sign*length*.009);
  const tip=root.clone().addScaledVector(normal,length*.024);
  // A bounded raised tetrahedral gland is preserved even on compact shoots.
  const gland=new Color(0x99ac55),size=length*.012;
  const a=mesh.vertex(root.clone().addScaledVector(side,size),gland);
  const b=mesh.vertex(root.clone().addScaledVector(side,-size),gland);
  const c=mesh.vertex(root.clone().addScaledVector(direction,size),gland);
  const d=mesh.vertex(tip,gland);
  mesh.triangle(a,b,c);mesh.triangle(a,d,b);mesh.triangle(b,d,c);mesh.triangle(c,d,a);
 }
}

// All foliage representations use the same phyllotaxis and attachment rules.
export function emitLeafCluster(mesh:PlantMesh,kind:Species,start:Vector3,end:Vector3,count:number,detailed:boolean,phase=0){
 for(const leaf of leafAttachments(kind,start,end,count,phase))emitLeaf(mesh,kind,leaf,detailed);
}

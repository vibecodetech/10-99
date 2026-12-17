/**
 * src/botany/leafAnatomy.ts — species profiles, phyllotaxis and leaf geometry.
 * Construction layer; uses Three vectors/colors and habitat.ts; writes into
 * PlantMesh via a type-only dependency. Consumers: plantMesh.ts and tree.ts.
 * Local metres, Y-up; deterministic and no I/O. Caller owns mesh lifetime.
 * Petiole and lamina share attachment coordinates; intersections are not Boolean unions.
 * Tests: tests/leaf-anatomy.ts; knowledge: artifacts/r264-leaf-anatomy.md.
 * R264 staged; biological dimensions are representative procedural values.
 */
import {Color,Vector3} from 'three';
import {profiles,type Species} from './habitat.ts';
import type {PlantMesh} from './plantMesh.ts';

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
 mesh.woodPath([node,base],[length*.014,length*.011],petiole,3);
 const rows=detailed?(kind==='oak'?14:10):5;
 // Midrib and side margins use longitudinal curvature in the same frame.
 function point(t:number,offset:number,lower:boolean){
  const p=base.clone().addScaledVector(direction,length*t);
  const width=length*form.width*Math.pow(Math.sin(Math.PI*t),form.apex);
  const lobes=kind==='oak'&&Math.round(t*rows)%2===0?.65:1;
  p.addScaledVector(side,offset*width*lobes);
  p.addScaledVector(normal,length*(.085*Math.sin(Math.PI*t)-.07*t*t)-Math.abs(offset)*width*.19);
  if(lower)p.addScaledVector(normal,-length*.006);
  return p;
 }
 for(const lower of [false,true]){
  const shade=lower?new Color(form.underside):color;
  let previous:number[]=[];
  for(let j=0;j<=rows;j++){
   const t=j/rows;
   // Single endpoint vertices avoid degenerate triangles at the petiole and apex.
   const tip=j===rows,notched=kind==='white'&&tip;
   const offsets=j===0||(tip&&!notched)?[0]:[-1,0,1];
   const current=offsets.map(offset=>{
    const p=point(t,offset,lower);
    if(notched){
     p.addScaledVector(side,offset*length*.055);
     if(offset===0)p.addScaledVector(direction,-length*.035);
    }
    // Color the central vascular line independently from the lamina margins.
    const midrib=offset===0&&!tip&&j!==0;
    return mesh.vertex(p,shade,midrib?1.24:1);
   });
   const triangle=(a:number,b:number,c:number)=>lower?mesh.triangle(a,c,b):mesh.triangle(a,b,c);
   if(previous.length===1&&j)for(let k=0;k<2;k++)triangle(previous[0],current[k],current[k+1]);
   else if(current.length===1&&j)for(let k=0;k<2;k++)triangle(previous[k],current[0],previous[k+1]);
   else if(j)for(let k=0;k<2;k++){
    triangle(previous[k],current[k],previous[k+1]);
    triangle(previous[k+1],current[k],current[k+1]);
   }
   // The vein marks interpolate along actual emitted half-row edges. A minute
   // surface-normal lift avoids depth fighting without floating visible cylinders.
   if(detailed&&j>1&&j<rows){
    const middle=point(t,0,lower),tangent=direction.clone().multiplyScalar(length*.004);
    const lift=normal.clone().multiplyScalar(length*(lower?-.0007:.0007));
    for(const sign of [-1,1]){
     const outer=point(t,sign,lower),end=middle.clone().lerp(outer,.88);
     const veinColor=shade.clone().multiplyScalar(1.3);
     const a=mesh.vertex(middle.clone().add(lift),veinColor);
     const b=mesh.vertex(end.clone().add(lift),veinColor);
     const c=mesh.vertex(middle.clone().add(lift).add(tangent),veinColor);
     triangle(a,b,c);
     // Diagnostic markings are stylized surface flecks, not simulated glands or hairs.
     if((kind==='red'&&lower)||(kind==='black'&&!lower)){
      const dot=middle.clone().lerp(outer,.56).add(lift);
      const size=length*.004,ink=new Color(kind==='red'?0x777e49:0xe0e4d1);
      const d=mesh.vertex(dot.clone().addScaledVector(side,-size),ink);
      const e=mesh.vertex(dot.clone().addScaledVector(side,size),ink);
      const f=mesh.vertex(dot.clone().addScaledVector(direction,size),ink);
      triangle(d,e,f);
     }
    }
   }
   previous=current;
  }
 }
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

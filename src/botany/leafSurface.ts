/**
 * src/botany/leafSurface.ts — curved lamina, vascular marks and surface coloration.
 * Construction layer; owns temporary row vertices; writes through PlantMesh.
 * Depends on three, type-only leafAnatomy.ts and plantMesh.ts. Consumer leafAnatomy.ts.
 * Local metres; deterministic; no renderer, textures, simulation, network or persistence.
 * Vein triangles use barycentric coordinates of the actual lamina, not an independent curve.
 * Approximate species morphology; blade and petiole contact, not a welded biological solid.
 * Tests: tests/leaf-detail.ts, tests/leaf-anatomy.ts; artifacts/r265-leaf-detail.md.
 * Implemented R265.
 */
import {Color,Vector3} from 'three';
import type {LeafAttachment} from './leafAnatomy.ts';
import type {Species} from './habitat.ts';
import type {PlantMesh} from './plantMesh.ts';

interface Shape {width:number;apex:number;underside:number}
interface SurfaceVertex {point:Vector3;index:number}
type Face=[SurfaceVertex,SurfaceVertex,SurfaceVertex];

// Keep marks inside a parent face; the small lift is proportional to physical leaf size.
function mark(mesh:PlantMesh,face:Face,weights:readonly number[][],shade:Color,lift:number){
 const [a,b,c]=face.map(v=>v.point);
 const normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
 const points=weights.map(w=>a.clone().multiplyScalar(w[0]).addScaledVector(b,w[1]).addScaledVector(c,w[2]).addScaledVector(normal,lift));
 const ids=points.map(p=>mesh.vertex(p,shade));
 // Preserve front/back orientation so lighting on a mark follows its own blade face.
 const forward=points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).dot(normal)>0;
 mesh.triangle(ids[0],ids[forward?1:2],ids[forward?2:1]);
}

// Emit matching upper and lower surfaces with rounded, curved margins and a narrow petiole collar.
export function emitLamina(mesh:PlantMesh,kind:Species,leaf:LeafAttachment,shape:Shape,color:Color,detailed:boolean){
 const {base,direction,side,normal,length}=leaf;
 const rows=detailed?(kind==='oak'?14:12):kind==='oak'||kind==='birch'?5:7;
 for(const lower of [false,true]){
  const shade=lower?new Color(shape.underside):color;
  const vein=shade.clone().lerp(new Color(lower?0xd0d6a7:0xc0cc82),lower?.38:.48);
  let previous:SurfaceVertex[]=[];
  for(let j=0;j<=rows;j++){
   const t=j/rows,tip=j===rows,notched=kind==='white'&&tip;
   // Retain a narrow base collar so the lamina envelops rather than touches the petiole cap.
   const width=j===0?length*.009:notched?length*.055:length*shape.width*Math.pow(Math.sin(Math.PI*t),shape.apex);
   const offsets=tip&&!notched?[0]:[-1,0,1];
   const current=offsets.map(offset=>{
    const lobes=kind==='oak'&&j%2===0&&j>0&&j<rows?.7:1;
    const p=base.clone().addScaledVector(direction,length*t).addScaledVector(side,offset*width*lobes);
    if(notched&&offset===0)p.addScaledVector(direction,-length*.035);
    // A curved margin and a subtle raised central rib provide physical shading.
    p.addScaledVector(normal,length*(.095*Math.sin(Math.PI*t)-.07*t*t)-Math.abs(offset)*width*.16);
    if(lower)p.addScaledVector(normal,-length*.004*Math.sin(Math.PI*t)*(1-Math.abs(offset)));
    const tint=j===0?1:offset===0?1.1:offset===1?.95:1;
    return {point:p,index:mesh.vertex(p,shade,tint)};
   });
   const face=(a:SurfaceVertex,b:SurfaceVertex,c:SurfaceVertex):Face=>{
    const f:Face=lower?[a,c,b]:[a,b,c];
    mesh.triangle(f[0].index,f[1].index,f[2].index);
    return f;
   };
   if(j&&current.length===1){
    for(let k=0;k<2;k++)face(previous[k],current[0],previous[k+1]);
   }else if(j){
    for(let k=0;k<2;k++){
     const a=k===0?face(previous[k],current[k],previous[k+1]):face(previous[k],current[k],current[k+1]);
     const b=k===0?face(previous[k+1],current[k],current[k+1]):face(previous[k],current[k+1],previous[k+1]);
     // Lateral veins run from near the rib toward a more distal margin station.
     // On compact leaves mark alternating stations to limit the triangle budget.
     if(j>1&&(detailed||(!lower&&j%2===0))){
      const f=a;
      const weights=k===0?[[.04,.05,.91],[.06,.87,.07],[.04,.10,.86]]:[[.91,.05,.04],[.07,.06,.87],[.86,.10,.04]];
      // Reverse corresponding barycentric columns on lower faces.
      mark(mesh,f,lower?weights.map(w=>[w[0],w[2],w[1]]):weights,vein,length*.0008);
      if(detailed&&((kind==='red'&&lower)||(kind==='black'&&!lower))){
       const fleck=[[.32,.34,.34],[.35,.32,.33],[.33,.35,.32]];
       mark(mesh,f,fleck,new Color(kind==='red'?0x777e49:0xe0e4d1),length*.0008);
      }
     }
     // A narrow central line follows the actual triangle edge along the midrib.
     if(k===0&&(detailed||!lower)){
      const w=[[.98,.01,.01],[.01,.01,.98],[.92,.07,.01]];
      mark(mesh,b,lower?w.map(v=>[v[0],v[2],v[1]]):w,vein,length*.0008);
     }
    }
   }
   previous=current;
  }
 }
}

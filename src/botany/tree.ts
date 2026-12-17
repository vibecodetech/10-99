/**
 * File: src/botany/tree.ts — seeded, connected tree architecture.
 * Owns geometry and shoot transforms until return. No persistence or habitat decisions.
 * Depends on three, habitat.ts and plantMesh.ts. treeForm feeds ../planet/biomeFoliageLayer.ts,
 * ../planet/biomeGeometryFactory.ts and specimen feeds ../pocket/generated/forestVegetation.ts
 * and registry.ts. Local metres, Y-up. Caller owns disposal. Deterministic numeric seeds.
 * Compact field representation uses shared botanical laminae. No physical collision.
 * R265 taper terminal branches and share botanical leaf detail. See artifacts/r265-leaf-detail.md. Tests/pocket-botany.ts, artifacts/r256.md, CHANGELOG.md.
 */
import * as T from 'three';
import {profiles,type Species} from './habitat.ts';
import {PlantMesh,radial,shoot,canopyShoot} from './plantMesh.ts';
import {emitLeafCluster} from './leafAnatomy.ts';
const V=T.Vector3;
// Seeded branching, with separate paths for arching props, breathing roots and dry flares.
export function treeForm(kind:Species,seed:number,detailed:boolean,height:number=profiles[kind].h,radius=height*.031){
 const m=new PlantMesh(),p=profiles[kind],bark=new T.Color(p.wood);
 let state=seed>>>0;
 const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const radiusM=p.w*height/p.h,rootCount=kind==='red'?12:7;
 const base=new V(0,kind==='red'?.74:-.14,0);
 // Interlocking tapered buttresses seat the bole below the soil or on a prop cage.
 for(let i=0;i<rootCount;i++){
  const a=i*2.4+random()*.23,r=(kind==='red'?1.65:1.1)*(.72+random()*.62);
  // Vary the attachment along the actual bole and sweep curved props to buried tips.
  const top=radial(0,.11,height*.32);
  const origin=base.clone().lerp(top,kind==='red'?random()*.85:.11);
  const knee=radial(a,r*.68,kind==='red'?.39+random()*.33:.019);
  const foot=radial(a+.11,r,-.34),bend=origin.clone().lerp(knee,.45);
  if(kind==='red')bend.y+=random()*.19;
  const curve=new T.CatmullRomCurve3([origin,bend,knee,foot]);
  const segments=detailed?10:4;
  // Adjacent curved spans share one cross-section at every sample.
  const samples=curve.getPoints(segments);
  m.woodPath(samples,samples.map((_,j)=>.019+radius*.55*(1-j/segments)),bark,6);
  if(kind==='red'){
   const fork=radial(a-.22,r*.85,-.32),elbow=knee.clone().lerp(fork,.42);
   elbow.y+=.09;m.woodPath([knee,elbow,fork],[.042,.032,.018],bark,5);
  }
  // Breathing roots follow shallow lateral cables rather than a uniform ring.
  if(kind==='black')for(let j=0;j<(detailed?22:8);j++){
   const q=radial(a+random()*.25,.28+random()*1.9,-.04);
   m.stem(q,q.clone().add(new V(.012,.14+random()*.21,0)),.018,.007,bark,4);
  }
 }
 const shoots:T.Matrix4[]=[],dummy=new T.Object3D();
 const trunk=[base],trunkRadii=[radius*1.18];
 const levels=detailed?13:9;
 // Trunk junctions are shared exactly with lateral branches.
 for(let i=0;i<levels;i++){
  const t=i/(levels-1),a=i*2.39996+random()*.39;
  const next=radial(a*.22,.11+t*.18,height*(.32+.66*t));
  const thick=radius*(1-.82*t);
  trunk.push(next);trunkRadii.push(thick);
  const joint=next;
  const span=radiusM*(.8+.24*random())*Math.sqrt(.85+.35*Math.sin(t*3.14)-t*.66);
  const elbow=joint.clone().add(radial(a,.48*span,span*.22));
  const end=elbow.clone().add(radial(a+.22,.52*span,span*.23));
  m.woodPath([joint,elbow,elbow.clone().lerp(end,.82),end],[thick*.63,thick*.35,.012,.0018],bark,detailed?8:6);
  // Fork each limb at multiple heights, with an irregular crown and real twig attachments.
  const forks=detailed?7:4;
  for(let j=0;j<forks;j++){
   const start=j===0?joint.clone().lerp(elbow,.63):elbow.clone().lerp(end,(j-1)/(forks-2)),angle=a+(j%2?1:-1)*(.4+random()*1.24);
   const tip=start.clone().add(radial(angle,span*(.16+random()*.22),.14+random()*.58));
   m.woodPath([start,start.clone().lerp(tip,.72),tip],[.021,.008,.0012],bark,detailed?7:5);
   const n=detailed?7:4;
   for(let k=0;k<n;k++){
    const at=start.clone().lerp(tip,(k+1)/n),az=angle+k*2.4;
    if(detailed){
     // Instance a reusable leafy twig; the transform starts on its supporting fork.
     dummy.position.copy(at);dummy.rotation.set(-.9+random()*1.34,az,random()*.8);
     dummy.scale.setScalar(.81+random()*.39);dummy.updateMatrix();
     // Use three distributed nodes per fork to bound additional vascular geometry.
     if(k%3===0)shoots.push(dummy.matrix.clone());
    }else{
     // Ground-streamed batches aggregate distant leaves to keep triangle costs bounded.
     // Consume the established random sequence so future branch positions stay stable.
     random();random();
     if(k===0)emitLeafCluster(m,kind,start,tip,4,false,az);
    }
   }
  }
 }
 // Emit the complete bole after collecting the seeded attachment positions.
 m.woodPath(trunk,trunkRadii,bark,detailed?12:7);
 return {geometry:m.finish(),shoots};
}
// One selectable group per tree. Shared geometry within each instanced shoot batch.
export function specimen(kind:Species,seed:number,height?:number,radius?:number){
 const group=new T.Group(),form=treeForm(kind,seed,true,height,radius);
 group.name=profiles[kind].name;
 const wood=new T.Mesh(form.geometry,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.92}));
 wood.name=kind+' woody geometry';wood.castShadow=true;group.add(wood);
 // Only a small portion of shoots are flowering. Retain full anatomy on those.
 for(const fertile of [false,true]){
  const transforms=form.shoots.filter((_,i)=>(i%43===0)===fertile);
  const foliage=new T.InstancedMesh(fertile?shoot(kind):canopyShoot(kind),
   new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:kind==='red'?.36:.65}),transforms.length);
  foliage.name=fertile?'Flowering shoots and fruit':'Instanced botanical leaves';
  transforms.forEach((matrix,i)=>{
   foliage.setMatrixAt(i,matrix);
   foliage.setColorAt(i,new T.Color().setScalar(.7+.38*((i*47+seed)%97)/97));
  });
  foliage.computeBoundingSphere();group.add(foliage);
 }
 return group;
}

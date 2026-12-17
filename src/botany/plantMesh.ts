/**
 * File: src/botany/plantMesh.ts — indexed plant surface builder and twig geometry.
 * Owns temporary linear RGB and position/index arrays. Depends on three, habitat.ts and ../geometry/continuousSweep.ts.
 * PlantMesh, shoot and radial feed tree.ts and ../planet/biomeGeometryFactory.ts.
 * Local metres Y up. Fixed profiles, no I/O. Caller disposes emitted buffers.
 * Zero spans skipped, empty output rejects. Stylized anatomy, no physiology.
 * R262 implemented. Tests: tests/blade-topology.ts and tests/pocket-botany.ts. See artifacts/r262-blades.md and CHANGELOG.md.
 */
import {sweep,type Point} from '../geometry/continuousSweep.ts';
import * as T from 'three';
import {profiles,type Species} from './habitat.ts';
const V=T.Vector3;
export const radial=(angle:number,r:number,y:number)=>new V(Math.cos(angle)*r,y,Math.sin(angle)*r);
export class PlantMesh {
 private xyz:number[]=[];
 private rgb:number[]=[];
 private faces:number[]=[];
 // Keep colors in working space for faithful export and instancing.
 vertex(p:T.Vector3,c:T.Color,f=1){
  this.rgb.push(c.r*f,c.g*f,c.b*f);
  return this.xyz.push(p.x,p.y,p.z)/3-1;
 }
 triangle(a:number,b:number,c:number){this.faces.push(a,b,c);}
 // Branch bends share ring indices so lighting normals span the entire curve.
 woodPath(path:readonly T.Vector3[],radii:readonly number[],color:T.Color,sides:number){
  const points=path.map((p):Point=>[p.x,p.y,p.z]);
  const {positions,indices}=sweep(points,radii,sides);
  const offset=this.xyz.length/3;
  // Preserve the parallel attribute layout and rebase faces into this render batch.
  for(let i=0;i<positions.length;i+=3){
   this.xyz.push(positions[i],positions[i+1],positions[i+2]);
   this.rgb.push(color.r,color.g,color.b);
  }
  for(const index of indices)this.faces.push(offset+index);
 }
 // Swept taper with stable longitudinal ridges and overlapping branch joints.
 stem(a:T.Vector3,b:T.Vector3,r:number,end:number,c:T.Color,n=5){
  const axis=b.clone().sub(a);
  if(axis.lengthSq()<1e-14)return;
  axis.normalize();
  const u=new V().crossVectors(axis,Math.abs(axis.y)>.9?new V(1,0,0):new V(0,1,0)).normalize();
  const v=new V().crossVectors(axis,u),start=this.xyz.length/3;
  for(let j=0;j<n;j++){
   const t=j*2*Math.PI/n,d=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v,Math.sin(t));
   const f=j%2?.78:1.1;
   this.vertex(a.clone().addScaledVector(d,r*(1.04+f*.045)),c,f);
   this.vertex(b.clone().addScaledVector(d,end),c,f);
   const i=start+2*j,k=start+2*((j+1)%n);
   this.faces.push(i,k,i+1,k,k+1,i+1);
  }
 }
 // Fold a blade along a raised midrib with species-dependent margins and tip.
 blade(start:T.Vector3,angle:number,len:number,width:number,color:T.Color,rise:number,kind:Species|'spray'|'needle'){
  const side=radial(angle+Math.PI/2,1,0),along=radial(angle,1,rise);
  const simple=kind==='spray'||kind==='needle',steps=simple?2:kind==='oak'?14:6;
  let previousRow=0;
  for(let j=0;j<=steps;j++){
   const t=j/steps,mid=start.clone().addScaledVector(along,len*t);
   mid.y+=len*(.11*Math.sin(t*Math.PI)-.17*t*t);
   // Rounded notched white leaves, pointed alternate buttonwood and lobed oak.
   const shape=kind==='white'?.42:kind==='buttonwood'?.95:.65;
   const margin=kind==='oak'&&j%2===0?.58:kind==='birch'&&j%2===0?.83:1;
   const w=width*margin*(kind==='white'&&j===steps?.19:Math.pow(Math.sin(Math.PI*t),shape));
   // Vein geometry shares the output buffer, so record the actual row offset.
   const currentRow=this.xyz.length/3;
   for(const s of [-1,0,1]){
    const p=mid.clone().addScaledVector(side,w*s);
    if(s)p.y-=w*.22;
    if(kind==='white'&&!s&&j===steps)p.addScaledVector(along,-.055*len);
    this.vertex(p,color,s===0?1.24:s===1?.86:1);
   }
   // Share the central spine while closing both halves.
   if(j)for(let k=0;k<2;k++){
    const a=previousRow+k,b=currentRow+k;
    this.faces.push(a,a+1,b,a+1,b+1,b);
   }
   previousRow=currentRow;
   // Lateral veins grow from the midrib towards the margin.
   if(!simple&&j>0&&j<steps-1){
    const vein=color.clone().multiplyScalar(1.45);
    for(const sign of [-1,1]){
     const p=mid.clone().addScaledVector(side,w*.79*sign).addScaledVector(along,len*.08);
     p.y-=w*.13;
     this.stem(mid,p,len*.003,len*.0008,vein,3);
    }
   }
  }
 }
 // Construct one independently owned indexed buffer for each render batch.
 finish(){
  if(!this.faces.length)throw Error('Empty plant mesh');
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
  g.setIndex(this.faces);g.computeVertexNormals();return g;
 }
}
// One repeated terminal shoot. Opposite pairs on true mangroves, alternate elsewhere.
export function shoot(kind:Species){
 const m=new PlantMesh(),p=profiles[kind],wood=new T.Color(p.wood),green=new T.Color(p.leaf);
 const paired=kind==='red'||kind==='white'||kind==='black',l=p.length;
 const stem=new V(0,l*.8,l*2.9),tip=stem.clone().multiplyScalar(1.08);
 m.stem(new V(),stem,.005,.0017,wood);
 m.stem(stem,tip,.004,.001,green,6);
 for(let i=0;i<14;i++){
  const t=paired?(.2+.13*Math.floor(i/2)):(.18+.062*i);
  const a=paired?Math.floor(i/2)*1.57+(i%2)*Math.PI:i*2.4;
  const joint=stem.clone().multiplyScalar(t),start=joint.clone().add(radial(a,l*.19,l*.08));
  m.stem(joint,start,.0017,.0013,kind==='white'?new T.Color(0xa94833):green,4);
  if(kind==='white'||kind==='buttonwood'){
   // A paired swelling at the blade base.
   for(const sign of [-1,1])m.stem(start,start.clone().add(radial(a+sign*1.57,.002,.001)),.0015,.001,wood,5);
  }
  // Short pale lower lamina, tucked beneath the green surface on fertile black shoots.
  if(kind==='black'){
   const under=start.clone().add(new V(0,-.0005,0));
   m.blade(under,a,l,l*.259,new T.Color(0xbac1a6),.23+.18*Math.sin(i),kind);
  }
  const shade=green.clone().multiplyScalar(.68+.5*t);
  m.blade(start,a,l,kind==='buttonwood'?l*.17:l*.26,shade,.23+.18*Math.sin(i),kind);
 }
 // Attach flowers to a pedicel on the shoot, with a contrasting throat.
 const flower=stem.clone().multiplyScalar(.73).add(new V(.022,.035,0));
 m.stem(stem.clone().multiplyScalar(.73),flower,.002,.001,green);
 const cream=new T.Color(kind==='red'?0xffdf70:0xfaf5df);
 for(let i=0;i<4;i++)m.blade(flower,i*Math.PI/2,.009,.004,cream,.45,'needle');
 m.stem(flower,flower.clone().add(new V(0,.004,0)),.003,.002,new T.Color(0xeab449));
 // White spikes and black flower clusters have different supporting stalks.
 if(kind==='white'||kind==='black'){
  const buds=kind==='white'?7:4;
  for(let i=1;i<buds;i++){
   const node=flower.clone().add(new V(0,i*.009,0));
   const bud=node.clone().add(radial(i*2.4,.009,.004));
   m.stem(flower,node,.001,.001,green,4);
   m.stem(node,bud,.001,.003,cream,5);
  }
 }
 // Fruit silhouettes include the elongated red hypocotyl and buttonwood aggregate.
 const fruit=stem.clone().multiplyScalar(.5),brown=new T.Color(0x895039);
 const base=fruit.clone().add(new V(0,-.025,0));
 m.stem(fruit,base,.003,.009,brown,6);
 if(kind==='red'){
  const end=base.clone().add(new V(.018,-.24,.012));
  m.stem(base,end,.008,.006,new T.Color(0x779032),6);
  m.stem(end,end.clone().add(new V(0,-.018,0)),.007,.002,brown);
 }else{
  const r=kind==='black'?.018:.01,center=base.clone().add(new V(0,-r,0));
  const c=kind==='buttonwood'||kind==='oak'?brown:new T.Color(0x98a251);
  m.stem(base,center,.006,r,c,8);
  m.stem(center,center.clone().add(new V(0,-r,0)),r,.003,c,8);
  if(kind==='buttonwood')for(let j=0;j<12;j++)m.stem(center,center.clone().add(radial(j*2.4,.012,.006*Math.sin(j))),.003,.002,brown);
 }
 return m.finish();
}
// A folded four-triangle silhouette per leaf replaces hidden veins in dense stands.
export function canopyShoot(kind:Species){
 const m=new PlantMesh(),p=profiles[kind],green=new T.Color(p.leaf);
 const length=kind==='oak'?.53:kind==='birch'?.39:.32;
 const tip=new V(0,.12,length);
 m.stem(new V(),tip,.006,.002,new T.Color(p.wood),3);
 for(let i=0;i<10;i++){
  const paired=kind==='red'||kind==='white'||kind==='black';
  const t=paired?.19+.2*Math.floor(i/2):.18+i*.09;
  const a=paired?Math.floor(i/2)*1.57+(i%2)*Math.PI:i*2.4;
  const start=tip.clone().multiplyScalar(t),l=length*.52;
  const center=start.clone().add(radial(a,l*.49,l*.22));
  const end=start.clone().add(radial(a,l,l*.13));
  const side=radial(a+1.57,l*(kind==='buttonwood'?.17:.28),-.013);
  const base=m.vertex(start,green,.67),left=m.vertex(center.clone().add(side),green,.84);
  const right=m.vertex(center.clone().sub(side),green,.72),apex=m.vertex(end,green,1.25);
  const rib=m.vertex(center,green,1.29);
  m.triangle(base,left,rib);m.triangle(left,apex,rib);
  m.triangle(apex,right,rib);m.triangle(right,base,rib);
 }
 return m.finish();
}

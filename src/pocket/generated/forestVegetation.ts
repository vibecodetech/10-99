/**
 * File: src/pocket/generated/forestVegetation.ts — tapered spline botanical meshes.
 * Owns tree/bamboo/stump/leaf generation from reviewed forest sites, no scene lifecycle.
 * Depends on three, BufferGeometryUtils, forestLayout.ts; consumer registry.ts.
 * Local metres, seeded shape variations; merged bark batches and instanced leaves.
 * Geometry is fictional botanical approximation, not survey/species certification.
 * No renderer, event listeners, network or collision. See artifacts/r253-forest.md.
 * Status: R253 candidate.
 */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {seeded,type ForestLayout} from './forestLayout.ts';
type V=THREE.Vector3;
function tube(curve:THREE.CatmullRomCurve3,segments:number,sides:number,start:number,end:number,buttress=false,bamboo=false):THREE.BufferGeometry{
  const frames=curve.computeFrenetFrames(segments,false),positions:number[]=[],indices:number[]=[];
  for(let i=0;i<=segments;i++){
    const t=i/segments,p=curve.getPointAt(t),n=frames.normals[i],b=frames.binormals[i];
    const base=THREE.MathUtils.lerp(start,end,Math.pow(t,.85));
    for(let j=0;j<=sides;j++){
      const v=j/sides*Math.PI*2,flare=buttress?Math.exp(-t*7.5)*(.45+.45*Math.sin(v*5+t*2))*start:0;
      const ridge=bamboo?Math.pow(Math.abs(Math.sin(t*Math.PI*10)),18)*base*.28:Math.sin(v*11+t*18)*.035*base;
      const r=Math.max(.004,base+flare+ridge),c=-Math.cos(v),s=Math.sin(v);
      positions.push(p.x+r*(c*n.x+s*b.x),p.y+r*(c*n.y+s*b.y),p.z+r*(c*n.z+s*b.z));
    }
  }
  for(let i=1;i<=segments;i++)for(let j=1;j<=sides;j++){
    const a=(sides+1)*(i-1)+j-1,b=(sides+1)*i+j-1;indices.push(a,b,a+1,b,b+1,a+1);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
function leafGeometry():THREE.BufferGeometry{
  // Owner's petiole, stipules, folded lamina and drooping apex topology.
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([
    0,0,0,-.012,.002,.07,.012,.002,.07,-.045,.008,.025,.045,.008,.025,
    -.13,.028,.19,0,-.012,.21,.13,.028,.19,-.15,.032,.31,0,-.018,.33,.15,.032,.31,
    -.085,.015,.43,0,-.028,.44,.085,.015,.43,0,-.065,.54],3));
  g.setIndex([0,3,1,0,2,4,0,1,2,1,5,6,1,6,2,2,6,7,5,8,6,6,8,9,6,9,7,7,9,10,8,11,9,9,11,12,9,12,10,10,12,13,11,14,12,12,14,13]);
  g.computeVertexNormals();return g;
}
export function addVegetation(group:THREE.Group,layout:ForestLayout):void{
  const bark:Record<string,THREE.BufferGeometry[]>={oak:[],birch:[],bamboo:[],heartwood:[]};
  const matrices:THREE.Matrix4[]=[],colors:THREE.Color[]=[],dummy=new THREE.Object3D();
  function add(kind:string,g:THREE.BufferGeometry,offset:V){g.translate(offset.x,offset.y,offset.z);bark[kind].push(g);}
  for(const s of layout.trees){
    const rand=seeded(s.seed^97),origin=new THREE.Vector3(s.x,s.y-.12,s.z),h=s.height,r=s.radius;
    const trunk=new THREE.CatmullRomCurve3([new THREE.Vector3(),new THREE.Vector3((rand()-.5)*.45,h*.35,(rand()-.5)*.45),new THREE.Vector3((rand()-.5)*.85,h*.7,(rand()-.5)*.85),new THREE.Vector3((rand()-.5)*.75,h,(rand()-.5)*.75)]);
    add(s.species,tube(trunk,18,10,r,r*.2,s.species==='oak'),origin);
    const count=7+Math.floor(rand()*5);
    for(let b=0;b<count;b++){
      const t=.42+b/count*.52,p=trunk.getPointAt(t),a=b*2.39996+rand()*.35,len=(2.1+rand()*2.3)*(1.15-t*.48),dx=Math.cos(a),dz=Math.sin(a);
      const branch=new THREE.CatmullRomCurve3([p,p.clone().add(new THREE.Vector3(dx*len*.45,len*.24,dz*len*.45)),p.clone().add(new THREE.Vector3(dx*len*.82,len*.1,dz*len*.82)),p.clone().add(new THREE.Vector3(dx*len,len*.28,dz*len))]);
      add(s.species,tube(branch,10,6,r*(1-t*.68)*.55,.022),origin);
      for(let l=0;l<18;l++){
        dummy.position.copy(branch.getPointAt(.3+rand()*.7)).add(origin);
        dummy.rotation.set((rand()-.5)*1.1,rand()*Math.PI*2,(rand()-.5)*1.1);
        dummy.scale.setScalar(.75+rand()*.85);dummy.updateMatrix();matrices.push(dummy.matrix.clone());
        colors.push(new THREE.Color().setHSL(.26+(rand()-.5)*.07,.65,.28+rand()*.16));
      }
    }
  }
  for(const s of layout.bamboo){
    const rand=seeded(s.seed),h=6+rand()*4.5,x=(rand()-.5)*1.8,z=(rand()-.5)*1.8;
    const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(),new THREE.Vector3(x*.2,h*.4,z*.2),new THREE.Vector3(x*.6,h*.75,z*.6),new THREE.Vector3(x,h,z)]);
    add('bamboo',tube(curve,16,7,.065,.025,false,true),new THREE.Vector3(s.x,s.y-.1,s.z));
  }
  for(const s of layout.stumps){
    const r=.28+seeded(s.seed)()*.24,origin=new THREE.Vector3(s.x,s.y-.08,s.z);
    add('oak',tube(new THREE.CatmullRomCurve3([new THREE.Vector3(),new THREE.Vector3(0,.65,0)]),6,10,r,r*.82,true),origin);
    // Strip UVs so every heartwood batch has an identical attribute layout.
    const cap=new THREE.CircleGeometry(r*.82,12);cap.rotateX(-Math.PI/2);cap.deleteAttribute('uv');
    add('heartwood',cap,origin.clone().add(new THREE.Vector3(0,.655,0)));
  }
  const palette:Record<string,number>={oak:0x4a3728,birch:0xd8d3c8,bamboo:0x5c7a38,heartwood:0xc49c6c};
  for(const [kind,parts] of Object.entries(bark)){
    if(!parts.length)continue;
    const merged=mergeGeometries(parts);parts.forEach(g=>g.dispose());
    if(!merged)throw Error('Forest geometry batch failed: '+kind);
    const mesh=new THREE.Mesh(merged,new THREE.MeshStandardMaterial({color:palette[kind],roughness:kind==='bamboo'?.55:.9,side:THREE.DoubleSide}));
    mesh.name=kind+' woody geometry';mesh.castShadow=true;group.add(mesh);
  }
  if(matrices.length){
    const mesh=new THREE.InstancedMesh(leafGeometry(),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.62,side:THREE.DoubleSide}),matrices.length);
    matrices.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,colors[i]);});mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();
    mesh.name='Instanced botanical leaves';mesh.raycast=()=>{};group.add(mesh);
  }
}

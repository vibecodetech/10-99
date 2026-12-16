/**
 * File: src/pocket/generated/forestVegetation.ts — tapered spline botanical meshes.
 * Owns tree/bamboo/stump/leaf generation from reviewed forest sites, no scene lifecycle.
 * Depends on three, forestLayout.ts; consumer registry.ts.
 * Local metres, seeded shape variations; individual bark meshes and instanced leaves.
 * Geometry is fictional botanical approximation, not survey/species certification.
 * No renderer, event listeners, network or collision. See artifacts/r253-forest.md.
 * Status: R256 implemented.
 * R256 implemented. ../../botany/tree.ts owns seeded tree anatomy and shoot instances.
 * Tests: tests/pocket-botany.ts, tests/foliage-stage-transaction.ts. ADR and map: artifacts/r256.md, CHANGELOG.md.
 */
import * as THREE from 'three';
import {specimen} from '../../botany/tree.ts';
import {seeded,type ForestLayout} from './forestLayout.ts';
// Frenet frames keep the taper normal to the bending culm.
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

// Preserve a selectable root per physical plant instead of merging unrelated stems.
export function addVegetation(group:THREE.Group,layout:ForestLayout):void{
  for(const [index,s] of layout.trees.entries()){
    const tree=specimen(s.species,s.seed,s.height,s.radius);
    tree.position.set(s.x,s.y,s.z);tree.userData.member={kind:'trees',index};group.add(tree);
  }
  // Bamboo and cut wood retain independent identities including their caps.
  for(const kind of ['bamboo','stumps'] as const)for(const [index,s] of layout[kind].entries()){
    const rand=seeded(s.seed),bamboo=kind==='bamboo',h=bamboo?6+rand()*4.5:.65;
    const r=bamboo?.065:.28+rand()*.24,x=bamboo?(rand()-.5)*1.8:0,z=bamboo?(rand()-.5)*1.8:0;
    const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(),new THREE.Vector3(x*.2,h*.4,z*.2),new THREE.Vector3(x*.6,h*.75,z*.6),new THREE.Vector3(x,h,z)]);
    const stem=new THREE.Mesh(tube(curve,16,10,r,bamboo?.025:r*.82,!bamboo,bamboo),
      new THREE.MeshStandardMaterial({color:bamboo?0x668948:0x503d30,side:THREE.DoubleSide}));
    stem.name=(bamboo?'bamboo':'stump')+' woody geometry';
    stem.userData.member={kind,index};stem.position.set(s.x,s.y-.08,s.z);group.add(stem);
    if(!bamboo){
      // Nested end-grain rings distinguish bark, sapwood and heartwood.
      for(const [i,color] of [0x584232,0xe1ba81,0xa46c43].entries()){
        const cap=new THREE.Mesh(new THREE.CircleGeometry(r*(.82-i*.12),16),new THREE.MeshStandardMaterial({color}));
        cap.rotation.x=-Math.PI/2;cap.position.y=h+i*.001;cap.name='heartwood woody geometry';stem.add(cap);
      }
    }
  }
}

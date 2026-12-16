/**
 * File: src/pocket/generated/forestDetails.ts — instanced rocks and grass.
 * Owns mesh assembly from deterministic site records; consumer registry.ts.
 * Depends on three and forestLayout.ts; local metric coordinates. No shader/time dependency.
 * Static GLB-compatible material approximation; no collision or actual wind.
 * Instanced details support direct picking by batch and instance ID.
 * Knowledge: artifacts/r253-forest.md. Status: R256 implemented.
 * R256 implemented. Mesh batch and instanceId resolve the exact selected asset in ../pocketViewport.ts.
 * Tests: tests/pocket-botany.ts, tests/foliage-stage-transaction.ts. ADR and map: artifacts/r256.md, CHANGELOG.md.
 */
import * as THREE from 'three';
import {seeded,type ForestLayout} from './forestLayout.ts';
export function addDetails(group:THREE.Group,layout:ForestLayout):void{
  const dummy=new THREE.Object3D();
  if(layout.rocks.length){
    const g=new THREE.IcosahedronGeometry(1,2),pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),n=1+.18*Math.sin(x*3.1+y*2.4)*Math.cos(z*3.7);
      pos.setXYZ(i,x*n,y*n*.65,z*n);
    }g.computeVertexNormals();
    const m=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({color:0x5c6166,roughness:.9}),layout.rocks.length);
    layout.rocks.forEach((s,i)=>{const rand=seeded(s.seed),scale=.22+rand()*.95;
      dummy.position.set(s.x,s.y-.1,s.z);dummy.rotation.set(0,s.angle,0);dummy.scale.set(scale,scale*.68,scale*(.8+rand()*.4));
      dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);
    });m.instanceMatrix.needsUpdate=true;m.computeBoundingBox();m.computeBoundingSphere();m.name='Instanced rocks';m.userData.batch='rocks';group.add(m);
  }
  if(layout.grass.length){
    // A tuft has three blades with distinct arcs from one basal sheath.
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([
      -.032,0,0,.032,0,0,-.022,.34,.03,.022,.34,.03,-.010,.68,.10,.010,.68,.10,0,1,.22,
      -.02,0,0,.02,0,0,-.18,.35,.01,-.13,.35,.01,-.29,.63,.06,
      0,0,-.02,0,0,.02,.15,.28,-.11,.15,.28,-.07,.23,.7,-.21],3));
    g.setIndex([0,1,2,1,3,2,2,3,4,3,5,4,4,5,6,7,8,9,8,10,9,9,10,11,12,13,14,13,15,14,14,15,16]);g.computeVertexNormals();
    const m=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.8,side:THREE.DoubleSide}),layout.grass.length);
    layout.grass.forEach((s,i)=>{const rand=seeded(s.seed);
      dummy.position.set(s.x,s.y-.03,s.z);dummy.rotation.set(0,s.angle,0);dummy.scale.set(s.scale,.35+rand()*1.05,s.scale);
      dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,new THREE.Color().setHSL(.25+(rand()-.5)*.06,.6,.25+rand()*.18));
    });m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
    m.computeBoundingBox();m.computeBoundingSphere();m.name='Instanced grass';m.userData.batch='grass';group.add(m);
  }
}

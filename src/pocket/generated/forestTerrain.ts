/**
 * File: src/pocket/generated/forestTerrain.ts — authored terrain and puddle geometry.
 * Owns mesh creation only; registry owns lifetime. Depends on three and forestLayout.ts.
 * Consumer registry.ts; tests/pocket-forest-geometry.ts. Local metric Y-up.
 * Deterministic vertex colors and finite terrain; puddles are static visual approximations.
 * No renderer, global listeners, network or physical collider. See artifacts/r253-forest.md.
 * Status: R253 candidate.
 */
import * as THREE from 'three';
import {ACRE_SIDE,TERRAIN_SEGMENTS,terrainHeight,trailFactor,surfaceHeight,type Site} from './forestLayout.ts';
export function buildTerrain():THREE.Mesh{
  const geo=new THREE.PlaneGeometry(ACRE_SIDE,ACRE_SIDE,TERRAIN_SEGMENTS,TERRAIN_SEGMENTS);
  geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position,colors=new Float32Array(pos.count*3);
  const grass=new THREE.Color(0x3a4f29),mud=new THREE.Color(0x4a3b2c),mix=new THREE.Color();
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);pos.setY(i,terrainHeight(x,z));
    mix.copy(mud).lerp(grass,trailFactor(x,z));mix.toArray(colors,i*3);
  }
  geo.setAttribute('color',new THREE.BufferAttribute(colors,3));geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95}));
  mesh.name='Terrain and winding trail';mesh.receiveShadow=true;return mesh;
}
export function addPuddles(group:THREE.Group,sites:Site[]):void{
  if(!sites.length)return;
  const mat=new THREE.MeshStandardMaterial({color:0x3b5963,roughness:.16,metalness:.25,transparent:true,opacity:.88,side:THREE.DoubleSide});
  for(const [i,s] of sites.entries()){
    // Static water level; admit only small triangles whose vertices are below that level.
    // This avoids floating whole discs on sloped terrain; shoreline is approximate.
    const vertices:number[]=[],level=s.y+.035,r=s.scale;
    const step=r/6;
    function emit(a:[number,number],b:[number,number],c:[number,number]){
      for(const [x,z] of [a,b,c])if(Math.hypot((x-s.x)/r,(z-s.z)/(r*1.5))>1||surfaceHeight(x,z)>level-.003)return;
      for(const [x,z] of [a,b,c])vertices.push(x,level,z);
    }
    for(let iz=-9;iz<9;iz++)for(let ix=-6;ix<6;ix++){
      const x=s.x+ix*step,z=s.z+iz*step;
      emit([x,z],[x,z+step],[x+step,z]);emit([x+step,z],[x,z+step],[x+step,z+step]);
    }
    if(!vertices.length)continue;
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,mat);m.name='Trail puddle '+(i+1);group.add(m);
  }
  if(!group.children.some(c=>c instanceof THREE.Mesh&&c.material===mat))mat.dispose();
}

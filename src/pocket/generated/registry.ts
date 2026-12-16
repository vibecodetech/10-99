/**
 * File: src/pocket/generated/registry.ts — allowlisted native generator dispatch.
 * Owns generated scene composition and failure cleanup. Depends on three, recipe.ts,
 * forestLayout.ts, forestTerrain.ts, forestVegetation.ts, forestDetails.ts, ../pocketSceneResources.ts.
 * Consumers ../pocketObjectScene.ts and tests/pocket-forest-geometry.ts.
 * Local metric Y-up; same validated recipe produces same authored layout. No eval or external URLs.
 * Runtime only constructs owned creative geometry; no remote Earth publication.
 * Knowledge: artifacts/r253-forest.md. Status: R256 implemented.
 * R256 implemented. ../../botany/habitat.ts and ../../botany/tree.ts supply individual native plants.
 * Tests: tests/pocket-botany.ts, tests/foliage-stage-transaction.ts. ADR and map: artifacts/r256.md, CHANGELOG.md.
 */
import * as THREE from 'three';
import {validateRecipe,type GeneratedRecipe} from './recipe.ts';
import {forestLayout} from './forestLayout.ts';
import {buildTerrain,addPuddles} from './forestTerrain.ts';
import {addVegetation} from './forestVegetation.ts';
import {addDetails} from './forestDetails.ts';
import {disposeSceneResources} from '../pocketSceneResources.ts';
import {coast,type Coastal} from '../../botany/habitat.ts';
import {specimen} from '../../botany/tree.ts';
import {surfaceHeight,ACRE_SIDE,type ForestLayout} from './forestLayout.ts';
import type {ForestCount,Member} from './recipe.ts';
// Admit one bounded recipe and dispose any partially assembled hierarchy on error.
export function buildGenerated(recipe:GeneratedRecipe):THREE.Group{
  const p=validateRecipe(recipe),group=new THREE.Group();group.name=p.id;
  try{
    if(p.member){isolate(group,p,p.member);return group;}
    if(p.trees>0)shoreline(group,p.seed);
    const layout=forestLayout(p);group.add(buildTerrain());addPuddles(group,layout.puddles);
    addVegetation(group,layout);addDetails(group,layout);return group;
  }catch(error){disposeSceneResources(group);throw error;}
}

// A sheltered demonstration transect, entirely within the one-acre plot.
// Sea stage is zero. Tree roots meet the same triangles used for walking.
function shoreline(group:THREE.Group,seed:number){
  const width=ACRE_SIDE/2-28;
  const water=new THREE.Mesh(new THREE.PlaneGeometry(width,ACRE_SIDE,24,280),
    new THREE.MeshStandardMaterial({color:0x337b78,roughness:.21,transparent:true,opacity:.77,side:THREE.DoubleSide}));
  // Gentle ripples fade before the bank to preserve the zero-stage shoreline.
  const pos=water.geometry.getAttribute('position');
  for(let j=0;j<pos.count;j++){
    const x=pos.getX(j),z=pos.getY(j);
    pos.setZ(j,.022*(.5-x/width)*Math.sin(x*9+z*.7)*Math.sin(z*5.7));
  }
  water.geometry.computeVertexNormals();
  water.rotation.x=-Math.PI/2;water.position.x=-28-width/2;water.name='Tidal water';group.add(water);
  for(const [i,kind] of coast.entries()){
    const tree=specimen(kind,seed+i),x=[-29,-26,-23,-19.5][i],z=10-6*i;
    tree.position.set(x,surfaceHeight(x,z),z);tree.userData.member={kind,index:0};group.add(tree);
  }
}
// Rebuild exactly one identified member at its own datum for local reuse.
function isolate(group:THREE.Group,p:GeneratedRecipe,member:Member){
  const k=member.kind as Coastal;
  if(coast.includes(k)){group.add(specimen(k,p.seed+coast.indexOf(k)));return;}
  const key=member.kind as ForestCount;
  const layout=forestLayout(p),site=layout[key][member.index];
  if(!site)throw Error('Member missing from this forest seed');
  const single:ForestLayout={trees:[],bamboo:[],rocks:[],grass:[],stumps:[],puddles:[]};
  // Puddle boundaries require the original slope before recentering.
  if(key==='puddles'){
    addPuddles(group,[site]);
    if(!group.children.length)throw Error('No admitted water surface');
    group.children[0].position.set(-site.x,-site.y-.035,-site.z);return;
  }
  Object.assign(single,{[key]:[{...site,x:0,y:0,z:0}]});
  addVegetation(group,single);addDetails(group,single);
}

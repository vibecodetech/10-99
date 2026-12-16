/**
 * File: src/pocket/generated/registry.ts — allowlisted native generator dispatch.
 * Owns generated scene composition and failure cleanup. Depends on three, recipe.ts,
 * forestLayout.ts, forestTerrain.ts, forestVegetation.ts, forestDetails.ts, ../pocketSceneResources.ts.
 * Consumers ../pocketObjectScene.ts and tests/pocket-forest-geometry.ts.
 * Local metric Y-up; same validated recipe produces same authored layout. No eval or external URLs.
 * Runtime only constructs owned creative geometry; Earth publication not authorized.
 * Knowledge: artifacts/r253-forest.md. Status: R253 candidate.
 */
import * as THREE from 'three';
import {validateRecipe,type GeneratedRecipe} from './recipe.ts';
import {forestLayout} from './forestLayout.ts';
import {buildTerrain,addPuddles} from './forestTerrain.ts';
import {addVegetation} from './forestVegetation.ts';
import {addDetails} from './forestDetails.ts';
import {disposeSceneResources} from '../pocketSceneResources.ts';
export function buildGenerated(recipe:GeneratedRecipe):THREE.Group{
  const p=validateRecipe(recipe),group=new THREE.Group();group.name=p.id;
  try{
    const layout=forestLayout(p);group.add(buildTerrain());addPuddles(group,layout.puddles);
    addVegetation(group,layout);addDetails(group,layout);return group;
  }catch(error){disposeSceneResources(group);throw error;}
}

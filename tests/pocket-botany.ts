/**
 * File: tests/pocket-botany.ts — independent seed, habitat, extraction and Earth checks.
 * Owns CPU fixtures, WGS84 degrees and local SI metres. No browser or durable data.
 * Depends on three, node:assert, src/botany/{habitat,earthSites}.ts, src/types.ts,
 * src/pocket/{assetPanel,pocketModel,pocketSceneResources,generated/registry}.ts,
 * src/planet/{plantedAssets,localTerrainFrame}.ts. Consumer package.json test:unit.
 * Deterministic checks throw on drift. No survey, collision or visual acceptance.
 * R256 implemented. artifacts/r256.md, CHANGELOG.md.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {coast,coastalSpecies} from '../src/botany/habitat.ts';
import {acceptsSite,validateSite,zones,type EarthSite} from '../src/botany/earthSites.ts';
import {newForestObject,newWorkspace,validateWorkspace} from '../src/pocket/pocketModel.ts';
import {individual} from '../src/pocket/assetPanel.ts';
import {buildGenerated} from '../src/pocket/generated/registry.ts';
import {disposeSceneResources} from '../src/pocket/pocketSceneResources.ts';
import {PlantedAssets} from '../src/planet/plantedAssets.ts';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';
import type {TerrainSample} from '../src/types.ts';
const source=newForestObject(),group=buildGenerated(source.recipe!);
const lat=17.49,lon=-88.19,frame=new LocalTerrainFrame(lat,lon),overlay=new PlantedAssets();
const geometry=new Set<number>();
let triangles=0;
// Count all instances, not just their prototype buffers.
group.traverse(n=>{
 if(n instanceof T.Mesh)triangles+=(n.geometry.index?.count??n.geometry.attributes.position.count)/3*(n instanceof T.InstancedMesh?n.count:1);
});
assert.ok(triangles<3200000,'Default forest exceeds triangle budget');
for(const [i,kind] of coast.entries()){
 // Check the authored transect against the standalone seed and the actual terrain.
 const tree=group.children.find(n=>n.userData.member?.kind===kind)!;
 const ray=new T.Raycaster(new T.Vector3(tree.position.x,20,tree.position.z),new T.Vector3(0,-1,0));
 const terrain=group.getObjectByName('Terrain and winding trail')!;
 assert.ok(Math.abs(ray.intersectObject(terrain)[0].point.y-tree.position.y)<.001);
 const asset=individual(source,{kind,index:0}),copy=buildGenerated(asset.recipe!);
 assert.notEqual(asset.id,source.id);
 validateWorkspace({...newWorkspace(kind,'asset'),objects:[asset]});
 const wood=tree.getObjectByName(kind+' woody geometry') as T.Mesh;
 geometry.add(wood.geometry.attributes.position.count);
 assert.deepEqual((copy.getObjectByName(wood.name) as T.Mesh).geometry.attributes.position.array,wood.geometry.attributes.position.array);
 assert.ok(copy.getObjectByName('Flowering shoots and fruit'));
 disposeSceneResources(copy);
 // Exercise actual Earth attachment, removal on occupation and disposal with a real chart.
 const site:EarthSite=validateSite({lat,lon,asset,biome:'mangrove_wetland',zone:zones[i+2]});
 const bed=tree.position.y;
 const sample={biome:site.biome,elevationMeters:bed,isLand:bed>=0,vegetationDensity:.8,
   ...(bed<0?{waterSurfaceElevM:0}:{})} as TerrainSample;
 const storage={getItem:()=>JSON.stringify([site])};
 assert.ok(acceptsSite(site,sample,()=>false));
 assert.equal(acceptsSite(site,{...sample,biome:'urban_coastal'},()=>true),false);
 overlay.refresh(frame,()=>sample,()=>false,storage);
 const resident=overlay.getObjectByName(asset.name)!;
 assert.ok(resident&&Math.abs(resident.position.y-bed)<.001);
 overlay.refresh(frame,()=>sample,()=>true,storage);
 assert.equal(overlay.getObjectByName(asset.name),undefined);
 assert.throws(()=>validateSite({...site,lat:NaN}));
 assert.throws(()=>validateSite({...site,zone:'dry ground'}));
 assert.throws(()=>validateSite({...site,lon:130}));
}
// White and buttonwood share a root topology but differ in dimensions and leaf shape.
assert.ok(geometry.size>=3);
for(const kind of ['trees','bamboo','rocks','grass','stumps','puddles'] as const){
 const member=individual(source,{kind,index:0}),root=buildGenerated(member.recipe!);
 assert.ok(root.children.length>0);
 disposeSceneResources(root);
}
// Reject invalid sites, unsafe selectors and forged full-environment extraction.
assert.throws(()=>individual(source));
assert.throws(()=>individual(source,{kind:'grass',index:28000}));
assert.equal(coastalSpecies(lat,lon,'mangrove_wetland',-3,3,false,1),null);
assert.equal(coastalSpecies(lat,lon,'mangrove_wetland',12,.1,true,0),null);
assert.equal(coastalSpecies(55,lon,'mangrove_wetland',.1,null,false,1),null);
overlay.dispose();disposeSceneResources(group);
console.log('PASS four grounded coastal profiles, six other asset classes, Earth overlay, occupancy and negative controls. Triangles',triangles);

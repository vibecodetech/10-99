/**
 * File: src/botany/earthSites.ts — browser-owned Earth planting records.
 * Owns bounded localStorage snapshots, no remote publishing, simulation or mesh state.
 * Depends on habitat.ts, ../pocket/pocketModel.ts, ../types.ts and ../world/legacyTerrainSupport.ts.
 * EarthSite, biomes, zones, readSites, addSite, removeSite and acceptsSite feed
 * ../pocket/assetPanel.ts and ../planet/plantedAssets.ts. WGS84 degrees, SI metres.
 * Deterministic admission; invalid input/storage throws. Single-browser, no cross-tab locking.
 * R256 implemented. tests/pocket-botany.ts, artifacts/r256.md, CHANGELOG.md.
 */
import {validateObject,type PocketObject} from '../pocket/pocketModel.ts';
import {coast,coastalSpecies,type Coastal} from './habitat.ts';
import {terrainWaterStage} from '../world/legacyTerrainSupport.ts';
import type {TerrainSample} from '../types.ts';
const key='10-99.earth.sites.v1';
export const biomes=['mangrove_wetland','coastal_beach','tropical_rainforest','tropical_savanna','grassland','temperate_forest','boreal_forest','urban_coastal','scrubland','desert','alpine_rock'] as const;
export const zones=['dry ground','water bank','tidal fringe','intertidal basin','upper flat','dry coastal ridge'] as const;
export interface EarthSite{lat:number;lon:number;biome:typeof biomes[number];zone:typeof zones[number];asset:PocketObject}
// Reject oversized geometry and unsupported recipes before allocating anything on Earth.
export function validateSite(v:EarthSite):EarthSite{
 if(!Number.isFinite(v.lat)||!Number.isFinite(v.lon)||Math.abs(v.lat)>90||Math.abs(v.lon)>180||
   !biomes.includes(v.biome)||!zones.includes(v.zone))throw Error('Invalid Earth coordinates or habitat');
 const asset=validateObject(v.asset),member=asset.recipe?.member;
 if((asset.recipe&&!member)||Math.max(...asset.size)>12)throw Error('Choose one individual asset under 12 m or one specimen');
 const species=coast.indexOf(member?.kind as Coastal);
 if(species>=0){
  if(v.zone!==zones[species+2]||v.biome!=='mangrove_wetland'||Math.abs(v.lat)>29||v.lon< -118||v.lon> -34)
    throw Error('Choose a suitable tropical American coastal zone for this species');
 }else if(zones.indexOf(v.zone)>1)throw Error('Select dry ground or a water bank');
 if(member?.kind==='trees'&&v.biome!=='temperate_forest')throw Error('Oak and birch require the temperate forest profile');
 if(member?.kind==='puddles'&&v.zone!=='water bank')throw Error('Choose a water bank for a water surface');
 return {lat:v.lat,lon:v.lon,biome:v.biome,zone:v.zone,asset};
}
// Each record is an immutable copy of the selected object at the time of placement.
export function readSites(storage:Pick<Storage,'getItem'>):EarthSite[]{
 const raw:unknown=JSON.parse(storage.getItem(key)??'[]');
 if(!Array.isArray(raw)||raw.length>32)throw Error('Invalid local planting list');
 return raw.map(validateSite);
}
export function addSite(site:EarthSite,storage:Storage){
 const list=readSites(storage),item=validateSite(site);
 if(list.length>=32)throw Error('Local Earth placement limit reached');
 if(list.some(s=>s.lat===item.lat&&s.lon===item.lon))throw Error('This coordinate already has a local asset');
 storage.setItem(key,JSON.stringify([...list,item]));
}
export function removeSite(site:EarthSite,storage:Storage){
 const list=readSites(storage).filter(s=>s.lat!==site.lat||s.lon!==site.lon||s.asset.id!==site.asset.id);
 storage.setItem(key,JSON.stringify(list));
}
// Bank requires an actual wet neighbour within the sampling radius, not a biome name.
export function acceptsSite(site:EarthSite,s:TerrainSample,nearWater:()=>boolean){
 if(site.biome!==s.biome)return false;
 const stage=terrainWaterStage(s),kind=site.asset.recipe?.member?.kind;
 if(kind&&coast.includes(kind as Coastal)){
  return coastalSpecies(site.lat,site.lon,s.biome,s.elevationMeters,stage===null?null:stage-s.elevationMeters,!!s.isInlandWaterway,s.vegetationDensity)===kind;
 }
 return stage===null&&(site.zone==='dry ground'||nearWater());
}

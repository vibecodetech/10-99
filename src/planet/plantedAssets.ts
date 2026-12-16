/**
 * File: src/planet/plantedAssets.ts — local authored Earth overlay.
 * Owns resident groups, not durable records, world data, network or collision.
 * Depends on three, localTerrainFrame.ts, ../botany/earthSites.ts, ../types.ts,
 * ../pocket/pocketObjectScene.ts and ../pocket/pocketSceneResources.ts.
 * PlantedAssets.refresh/dispose consumed by localEnvironment.ts per terrain rebuild.
 * WGS84 degrees to local east/up/south metres. Deterministic conditional placement.
 * Invalid browser records produce diagnostics without taking Earth offline.
 * R256 implemented. tests/pocket-botany.ts, artifacts/r256.md, CHANGELOG.md.
 */
import * as T from 'three';
import type {LocalTerrainFrame} from './localTerrainFrame.ts';
import type {TerrainSample} from '../types.ts';
import {readSites,acceptsSite} from '../botany/earthSites.ts';
import {createObjectScene} from '../pocket/pocketObjectScene.ts';
import {disposeSceneResources} from '../pocket/pocketSceneResources.ts';
type Sample=(lat:number,lon:number,x:number,z:number)=>TerrainSample;
export class PlantedAssets extends T.Group{
 // Recheck occupancy and bed every patch. No snapping or fallback relocation.
 refresh(frame:LocalTerrainFrame,sample:Sample,occupied:(lat:number,lon:number)=>boolean,storage?:Pick<Storage,"getItem">){
  const next=new T.Group(),p=new T.Vector3();
  try{
   if(!storage&&typeof window==='undefined')return;
   for(const site of readSites(storage??window.localStorage)){
    const {lat,lon,asset}=site;
    frame.point(lat,lon,0,p);
    // Reject the antipodal projection and anything outside resident vegetation range.
    if(p.length()>255||occupied(lat,lon))continue;
    const s=sample(lat,lon,p.x,p.z);
    const bank=()=>[2,5,9].some(r=>[0,1,2,3,4,5,6,7].some(i=>{
     const x=p.x+r*Math.cos(i*Math.PI/4),z=p.z+r*Math.sin(i*Math.PI/4);
     const c=frame.coordinate(x,z);
     return !sample(c.latDeg,c.lonDeg,x,z).isLand;
    }));
    if(!acceptsSite(site,s,bank))continue;
    // Authored plants have a root datum. Other solid primitives rest on their bounds.
    const node=createObjectScene({...asset,position:[0,0,0]});next.add(node);
    const lift=asset.recipe?0:-new T.Box3().setFromObject(node).min.y;
    frame.point(lat,lon,s.elevationMeters+lift,node.position);
   }
  }catch(error){
   disposeSceneResources(next);console.error('Local Earth asset validation failed',error);
  }
  this.dispose();this.add(next);
 }
 dispose(){disposeSceneResources(this);}
}

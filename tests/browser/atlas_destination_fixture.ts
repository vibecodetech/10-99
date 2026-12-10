/**
 * File: tests/browser/atlas_destination_fixture.ts — actual title/atlas controls on an offline DOM.
 * Depends on src/ui/{fullMapView,titleSpawnView}.ts, native index and real catalogue builder.
 * Consumer atlas_destination_ui.py. Uses deterministic flat terrain only and instrumented
 * travel callbacks; not game physics, native chunk construction, or WebGL.
 * Owns fixture state and promise settlement; WGS84 exact coordinates, metres elevation.
 * No remote IO. Errors propagate; knowledge gameplay.md and validation.md; R101 candidate.
 */
import {FullMapView} from '../../src/ui/fullMapView.ts';
import {TitleSpawnView} from '../../src/ui/titleSpawnView.ts';
import {buildTitleDestinationCatalogue} from '../../src/geospatial/titleDestinationCatalogue.ts';
import {narcoWorldRepo} from '../../src/world/narcoWorldRepo.ts';
import type {GeospatialPipeline} from '../../src/geospatial/geospatialPipeline.ts';
import type {NarcoSearchEntry} from '../../src/world/worldRegistryTypes.ts';
import index from '../../public/narco-world/regions/belize/search_index.json';

// Supply only the archived search index to the real repository search/reverse-inspect methods.
// The repository is intentionally not bootstrapped or hydrated in this UI-only fixture.
Object.assign(narcoWorldRepo,{searchIndex:index});
const catalogue=buildTitleDestinationCatalogue(index as NarcoSearchEntry[],'Belize');
const state:{calls:{kind:string;target:number[]}[];errors:string[];closed:number;pending:{resolve:(ok:boolean)=>void;reject:(error:Error)=>void}|null}={calls:[],errors:[],closed:0,pending:null};
const pending=(kind:string,target:number[])=>{
  state.calls.push({kind,target});return new Promise<boolean>((resolve,reject)=>{state.pending={resolve,reject};});
};
// Keep both production controls mounted to expose any duplicate IDs or shared state.
const title=new TitleSpawnView(catalogue,()=>{},()=>{},()=>{});
const titleHost=document.createElement('div');titleHost.hidden=true;titleHost.append(title.element);document.body.append(titleHost);
const pipeline={sampleTerrain:()=>({elevationMeters:3,biome:'urban',colorR:0.3,colorG:0.4,colorB:0.5})} as unknown as GeospatialPipeline;
const map=new FullMapView(pipeline,catalogue,{
  onClose:()=>{if(map.closeMap())state.closed++;},
  onSpawnCharacter:(lat,lon)=>pending('character',[lat,lon]),
  onTeleportCamera:(lat,lon,alt)=>pending('camera',[lat,lon,alt]),
  onTravelError:error=>state.errors.push(String(error)),
});
const open=()=>map.openMap({latDeg:17.4956,lonDeg:-88.1864,altMeters:2},0);
document.body.append(map.element);open();Object.assign(window,{atlasFixture:{map,title,state,open}});

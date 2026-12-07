/**
 * File: tests/browser/title_destination_fixture.ts — standalone actual title UI test mount.
 * Depends on src/ui/titleSpawnView.ts and packaged native search index JSON; consumed by
 * title_destination_ui.py via locked esbuild. No world renderer, networking or gameplay.
 * Owns controllable callback recording and pending promises; WGS84 degrees unchanged.
 * Errors propagate to browser test. Knowledge gameplay.md, R100; DOM-only evidence.
 */
import {TitleSpawnView} from '../../src/ui/titleSpawnView.ts';
import index from '../../public/narco-world/regions/belize/search_index.json';
import type {NarcoSearchEntry} from '../../src/world/worldRegistryTypes.ts';
import {buildTitleDestinationCatalogue,type SpawnCoordinate} from '../../src/geospatial/titleDestinationCatalogue.ts';

const state:{calls:number[][];notices:string[];xr:SpawnCoordinate[];xrPending:{resolve:()=>void;reject:(error:Error)=>void}|null;pending:{resolve:()=>void;reject:(error:Error)=>void}|null}={calls:[],notices:[],xr:[],xrPending:null,pending:null};
// Instrument the exact entry callback without constructing a fake game or moving a player.
const view=new TitleSpawnView(buildTitleDestinationCatalogue(index as NarcoSearchEntry[],'Belize'),(lat,lon)=>{
  state.calls.push([lat,lon]);return new Promise<void>((resolve,reject)=>{state.pending={resolve,reject};});
},(latDeg,lonDeg)=>{state.xr.push({latDeg,lonDeg});return new Promise<void>((resolve,reject)=>{state.xrPending={resolve,reject};});},message=>state.notices.push(message));
Object.assign(window,{titleFixture:{state,view}});
const host=document.querySelector('.title-hero');if(!host)throw Error('Fixture host missing');host.append(view.element);

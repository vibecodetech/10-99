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
import type {SpawnCoordinate} from '../../src/geospatial/titleDestinationCatalogue.ts';

const state:{calls:number[][];notices:string[];xr:(SpawnCoordinate|null)[];pending:{resolve:()=>void;reject:(error:Error)=>void}|null}={calls:[],notices:[],xr:[],pending:null};
// Instrument the exact entry callback without constructing a fake game or moving a player.
const view=new TitleSpawnView(index as NarcoSearchEntry[],(lat,lon)=>{
  state.calls.push([lat,lon]);return new Promise<void>((resolve,reject)=>{state.pending={resolve,reject};});
},()=>state.xr.push(view.coordinates()),message=>state.notices.push(message));
Object.assign(window,{titleFixture:{state,view}});
const host=document.querySelector('.title-hero');if(!host)throw Error('Fixture host missing');host.append(view.element);

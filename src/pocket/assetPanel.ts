/**
 * File: src/pocket/assetPanel.ts — individual Pocket assets and Earth destinations.
 * Owns temporary DOM fields and selection conversion. No simulation or remote writes.
 * Depends on pocketModel.ts, generated/recipe.ts, ../botany/habitat.ts and ../botany/earthSites.ts.
 * Consumer pocketStudio.ts. Coastal catalogue and save actions create independent identities.
 * WGS84 decimal degrees. Synchronous validation errors reach studio.run. Browser-local only.
 * R256 implemented. tests/pocket-botany.ts, artifacts/r256.md, CHANGELOG.md.
 */
import {coast,profiles,type Coastal} from '../botany/habitat.ts';
import {addSite,biomes,readSites,removeSite,zones} from '../botany/earthSites.ts';
import {newForestObject,validateObject,type PocketObject} from './pocketModel.ts';
import type {Member} from './generated/recipe.ts';
type Button=(title:string,action:()=>void|Promise<void>)=>HTMLButtonElement;
// Recenter only the new asset. Never edit its parent or keep references to mutable transforms.
export function individual(o:PocketObject,member?:Member){
 const recipe=o.recipe;
 if(recipe&&!recipe.member&&!member)throw Error('Pick an individual plant or object first');
 if(recipe&&member&&!recipe.member){
  const name=coast.includes(member.kind as Coastal)?profiles[member.kind as Coastal].name:member.kind+' '+(member.index+1);
  return validateObject({...o,id:crypto.randomUUID(),position:[0,0,0],name,recipe:{...recipe,member}});
 }
 return validateObject({...o,id:crypto.randomUUID(),position:[0,0,0]});
}
// Text nodes keep imported workspace names out of HTML parsing.
function text(tag:string,label:string){
 const node=document.createElement(tag);node.textContent=label;return node;
}
export function addCatalogue(host:HTMLElement,button:Button,choose:(o:PocketObject)=>void){
 host.append(text('h2','Belize · Coastal trees'));
 for(const kind of coast){
  const b=button('+ '+profiles[kind].name,()=>choose(individual(newForestObject(),{kind,index:0})));
  b.title=profiles[kind].latin+' · '+profiles[kind].zone;host.append(b);
 }
}
// Keep destination controls available even after leaving the source workspace.
export function listSites(host:HTMLElement,button:Button,refresh:()=>void){
 const list=document.createElement('details');
 list.append(text('summary','Local Earth placements'));
 try{
  const sites=readSites(localStorage);
  if(!sites.length)list.append(text('p','No placements on this browser.'));
  for(const s of sites){
   list.append(text('p',s.asset.name+' · '+s.lat+', '+s.lon+' · '+s.zone),
     button('Remove placement',()=>{removeSite(s,localStorage);refresh();}));
  }
 }catch(error){list.append(text('p',String(error)));}
 host.append(list);
}
// Controls are collapsed until requested. No default coordinate or implicit publication.
export function addDestinations(host:HTMLElement,button:Button,get:()=>PocketObject,save:(asset:PocketObject)=>Promise<void>,done:()=>void){
 const asset=get(),kind=asset.recipe?.member?.kind,idx=coast.indexOf(kind as Coastal);
 const saveButton=button('Save as individual asset',()=>save(get()));
 saveButton.dataset.individual='true';
 host.append(text('h2',asset.name),saveButton);
 if(idx>=0){
  const p=profiles[coast[idx]];
  host.append(text('p',p.latin+' · '+p.zone+(idx===3?' · associate':'')));
 }
 const panel=document.createElement('details');panel.append(text('summary','Add to Earth'));
 panel.append(text('p','Local to this browser. Appears on the next Earth load only where terrain, biome and clearance match. No collision.'));
 // Numeric parsing rejects missing coordinates rather than treating blank input as zero.
 function coordinate(title:string){
  const label=text('label',title),field=document.createElement('input');
  field.type='number';field.step='any';field.required=true;label.append(field);panel.append(label);return field;
 }
 function menu<T extends string>(label:string,values:readonly T[],initial:T){
  const row=text('label',label),select=document.createElement('select');
  for(const value of values)select.add(new Option(value.replaceAll('_',' '),value));
  select.value=initial;row.append(select);panel.append(row);return ()=>select.value as T;
 }
 const lat=coordinate('Latitude'),lon=coordinate('Longitude');
 const biome=menu('Biome',biomes,idx>=0?'mangrove_wetland':kind==='trees'?'temperate_forest':'grassland');
 const zone=menu('Habitat',zones,idx>=0?zones[idx+2]:kind==='puddles'?'water bank':'dry ground');
 panel.append(button('Save Earth placement',()=>{
  addSite({lat:lat.valueAsNumber,lon:lon.valueAsNumber,asset:get(),biome:biome(),zone:zone()},localStorage);
  panel.open=false;done();
 }));
 host.append(panel);
}

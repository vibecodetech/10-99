/**
 * File: src/ui/titleSpawnView.ts — title destination and coordinate entry.
 * Owns the title-screen form, selected target label and callback dispatch; never loads chunks,
 * moves player or owns XR. Depends on constants.ts, hudController.ts (caller supplies shared verified catalogue), geospatial/titleDestinationCatalogue.ts, titleDestinationPicker.ts;
 * presentation titleDestinationPicker.css linked by index.html.
 * Consumer hudController.ts. Exports TitleSpawnView, coordinates and start/XR entry callbacks.
 * WGS84 degrees; no coordinate rounding/clamping, invalid input explicitly rejected.
 * Subtree-only lifecycle; no global listeners, no remote geographical requests.
 * Tests tests/browser/title_destination_ui.py, tests/title-destination-catalogue.ts;
 * R102: desktop and XR share one captured-coordinate entry gate until settlement.
 * knowledge gameplay.md, CHANGELOG R102. Status implemented; physical spawn pending.
 */
import {DEFAULT_SPAWN_BELIZE} from '../constants.ts';
import {parseSpawnCoordinate,type SpawnCoordinate,type TitleDestination} from '../geospatial/titleDestinationCatalogue.ts';
import {TitleDestinationPicker} from './titleDestinationPicker.ts';

export class TitleSpawnView {
  readonly element=document.createElement('div');
  private readonly lat=document.createElement('input');
  private readonly lon=document.createElement('input');
  private readonly label=document.createElement('span');
  private readonly startButton=document.createElement('button');
  private readonly xrButton=document.createElement('button');
  private readonly picker:TitleDestinationPicker;
  private starting=false;

  constructor(catalogue:readonly TitleDestination[],private readonly onStart:(lat:number,lon:number)=>void|Promise<void>,private readonly onXr:(lat:number,lon:number)=>void|Promise<void>,private readonly notify:(message:string)=>void){
    this.element.className='title-spawn-view';
    const spawnBox=document.createElement('div');spawnBox.className='spawn-config';
    const header=document.createElement('div');header.className='spawn-config-label';
    const heading=document.createElement('span');heading.textContent='Initial Spawn Coordinate';
    this.label.className='tabular title-spawn-label';this.label.textContent='Belize City, Belize (default)';this.label.setAttribute('aria-live','polite');header.append(heading,this.label);
    this.picker=new TitleDestinationPicker(catalogue,'Belize',country=>{
      // Changing country must never leave a previous country's coordinates silently selected.
      this.lat.value='';this.lon.value='';this.label.textContent=`Choose a destination in ${country}`;this.syncValidity();
    },destination=>{
      this.lat.value=String(destination.latDeg);this.lon.value=String(destination.lonDeg);
      this.label.textContent=`${destination.name}, ${destination.country}`;this.syncValidity();
    });
    const latGroup=this.coordinateField(this.lat,'spawn-lat','Latitude (°)',DEFAULT_SPAWN_BELIZE.latDeg);
    const lonGroup=this.coordinateField(this.lon,'spawn-lon','Longitude (°)',DEFAULT_SPAWN_BELIZE.lonDeg);
    spawnBox.append(header,this.picker.element,latGroup,lonGroup);
    const actions=document.createElement('div');actions.className='title-actions';
    this.startButton.type='button';this.startButton.className='btn btn-primary';this.startButton.textContent='Enter World';
    this.xrButton.type='button';this.xrButton.className='btn';this.xrButton.textContent='Enter XR';
    this.startButton.addEventListener('click',()=>void this.start());this.xrButton.addEventListener('click',()=>void this.startXr());
    actions.append(this.startButton,this.xrButton);this.element.append(spawnBox,actions);this.syncValidity();
  }

  private coordinateField(input:HTMLInputElement,id:string,labelText:string,value:number):HTMLDivElement{
    const group=document.createElement('div');group.className='field-group';
    const label=document.createElement('label');label.htmlFor=id;label.textContent=labelText;
    input.id=id;input.className='ui-input';input.inputMode='decimal';input.value=String(value);
    // Manual edits become an explicitly custom target and clear only the selected list highlight.
    input.addEventListener('input',()=>{this.picker.clearSelection();this.label.textContent='Custom coordinates';this.syncValidity();});
    group.append(label,input);return group;
  }
  coordinates():SpawnCoordinate|null{return parseSpawnCoordinate(this.lat.value,this.lon.value);}
  private syncValidity():void{
    const valid=!this.starting&&this.coordinates()!==null;this.startButton.disabled=!valid;this.xrButton.disabled=!valid;
  }
  private reportInvalid():void{this.notify('Choose a destination or enter valid latitude (±89.9°) and longitude (±180°).');}
  start():Promise<void>{return this.runEntry(this.onStart);}
  startXr():Promise<void>{return this.runEntry(this.onXr);}
  /** Both entry paths own the same form and exact snapshot until settlement. */
  private async runEntry(action:(lat:number,lon:number)=>void|Promise<void>):Promise<void>{
    if(this.starting)return;
    const target=this.coordinates();if(!target){this.reportInvalid();return;}
    // Freeze the chosen target while the existing asynchronous entry gate prepares it.
    this.starting=true;this.element.inert=true;this.element.setAttribute('aria-busy','true');this.syncValidity();
    try{await action(target.latDeg,target.lonDeg);}
    catch(error){console.error('Title world entry failed',error);this.notify('World entry failed. Retry or inspect developer diagnostics.');}
    finally{this.starting=false;this.element.inert=false;this.element.removeAttribute('aria-busy');this.syncValidity();}
  }
}

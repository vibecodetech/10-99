/**
 * File: src/ui/atlasDestinationSearch.ts — in-world atlas search and destination browser.
 * UI layer owns search DOM, selected target and panel visibility; not player physics,
 * catalogue construction, map projection, or chunk residency. Depends on titleDestinationPicker.ts,
 * fullMapInspector.ts and ../geospatial/titleDestinationCatalogue.ts; consumer fullMapView.ts.
 * Public element, dismissOutside(), close(); callbacks dispatch exact WGS84 degrees.
 * Preserves existing street search; explicit Inspect/Travel only; country change invalidates target.
 * Subtree listeners only; empty/invalid targets disable actions; no geographic network calls.
 * Tests tests/browser/atlas_destination_ui.py; knowledge gameplay.md, validation.md; R101 candidate.
 */
import {parseSpawnCoordinate,type SpawnCoordinate,type TitleDestination} from '../geospatial/titleDestinationCatalogue.ts';
import type {NarcoSearchEntry} from '../world/worldRegistryTypes.ts';
import {renderAtlasSearchDropdown} from './fullMapInspector.ts';
import {TitleDestinationPicker} from './titleDestinationPicker.ts';

interface AtlasSearchActions {
  onQuickHit: (hit: NarcoSearchEntry) => void;
  onInspect: (coordinate: SpawnCoordinate) => void;
  onTravel: (coordinate: SpawnCoordinate) => void;
}

export class AtlasDestinationSearch {
  readonly element = document.createElement('div');
  private readonly query = document.createElement('input');
  private readonly results = document.createElement('div');
  private readonly toggle = document.createElement('button');
  private readonly panel = document.createElement('section');
  private readonly lat = document.createElement('input');
  private readonly lon = document.createElement('input');
  private readonly label = document.createElement('div');
  private readonly inspect = document.createElement('button');
  private readonly travel = document.createElement('button');
  private readonly picker: TitleDestinationPicker;

  constructor(catalogue: readonly TitleDestination[], private readonly actions: AtlasSearchActions) {
    this.element.className = 'full-map-search-wrap';
    const row = document.createElement('div'); row.className = 'atlas-search-row';
    this.query.type = 'search'; this.query.className = 'ui-input full-map-search-input';
    this.query.placeholder = 'Search streets or places…'; this.query.setAttribute('aria-label','Search atlas streets or places');
    this.results.className = 'full-map-search-results hidden';
    this.toggle.type = 'button'; this.toggle.className = 'btn btn-sm atlas-destination-toggle';
    this.toggle.textContent = 'Destinations ▾'; this.toggle.setAttribute('aria-controls','atlas-destination-panel');
    row.append(this.query,this.toggle);
    this.panel.className = 'atlas-destination-panel'; this.panel.id = 'atlas-destination-panel';
    this.panel.setAttribute('aria-label','Browse world destinations');
    this.label.className = 'atlas-destination-target'; this.label.setAttribute('aria-live','polite');
    this.label.textContent = 'Choose a destination in Belize';
    // The title and atlas share filter logic but never share mutable form state or DOM IDs.
    this.picker = new TitleDestinationPicker(catalogue,'Belize',country=>{
      this.lat.value='';this.lon.value='';this.label.textContent=`Choose a destination in ${country}`;this.syncValidity();
    },destination=>{
      this.lat.value=String(destination.latDeg);this.lon.value=String(destination.lonDeg);
      this.label.textContent=`${destination.name}, ${destination.country} · ${destination.source}`;this.syncValidity();
    },'atlas');
    const coordinates = document.createElement('div'); coordinates.className = 'atlas-destination-coordinates';
    coordinates.append(this.coordinateField(this.lat,'atlas-lat','Latitude (°)'),this.coordinateField(this.lon,'atlas-lon','Longitude (°)'));
    const buttons = document.createElement('div'); buttons.className = 'atlas-destination-actions';
    this.inspect.type='button';this.inspect.className='btn btn-sm';this.inspect.textContent='Show on map';
    this.travel.type='button';this.travel.className='btn btn-sm btn-primary-sm';this.travel.textContent='Travel here';
    buttons.append(this.inspect,this.travel);this.panel.append(this.picker.element,this.label,coordinates,buttons);
    this.element.append(row,this.results,this.panel);
    // Search modes are mutually exclusive. Retain prior selection when dismissed.
    const updateQuickSearch=()=>{
      this.setPanel(false);
      renderAtlasSearchDropdown(this.query.value,this.results,hit=>{this.close();this.actions.onQuickHit(hit);});
    };
    this.query.addEventListener('input',updateQuickSearch);this.query.addEventListener('focus',updateQuickSearch);
    this.toggle.addEventListener('click',()=>this.setPanel(this.panel.hidden===true));
    this.inspect.addEventListener('click',()=>{const target=this.coordinates();if(target){this.close();this.actions.onInspect(target);}});
    this.travel.addEventListener('click',()=>{const target=this.coordinates();if(target)this.actions.onTravel(target);});
    // Escape dismisses an open search surface first, leaving the atlas itself open.
    this.element.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&!event.defaultPrevented&&(!this.panel.hidden||!this.results.classList.contains('hidden'))){
        event.preventDefault();event.stopPropagation();this.close();this.toggle.focus();
      }
    });
    this.close();this.syncValidity();
  }

  private coordinateField(input:HTMLInputElement,id:string,text:string): HTMLDivElement {
    const group=document.createElement('div');group.className='field-group';
    const label=document.createElement('label');label.htmlFor=id;label.textContent=text;
    input.id=id;input.className='ui-input';input.inputMode='decimal';
    input.addEventListener('input',()=>{this.picker.clearSelection();this.label.textContent='Custom coordinates';this.syncValidity();});
    group.append(label,input);return group;
  }

  private coordinates(): SpawnCoordinate|null {return parseSpawnCoordinate(this.lat.value,this.lon.value);}
  private syncValidity(): void {const valid=this.coordinates()!==null;this.inspect.disabled=!valid;this.travel.disabled=!valid;}
  private setPanel(open:boolean):void {
    this.panel.hidden=!open;this.toggle.setAttribute('aria-expanded',String(open));
    if(open)this.results.classList.add('hidden');else this.picker.closeCountryDropdown();
  }
  /** Dismiss transient surfaces without clearing coordinates or emitting a travel request. */
  close():void {this.results.classList.add('hidden');this.setPanel(false);}
  dismissOutside(target:EventTarget|null):void {if(!(target instanceof Node)||!this.element.contains(target))this.close();}
}

/**
 * File: src/ui/titleDestinationPicker.ts — shared country-scoped destination browser.
 * Owns UI selection, category/search/page and native list; not physical entry or world residency.
 * Depends on ../geospatial/titleDestinationCatalogue.ts and titleCountryCombobox.ts.
 * Consumers titleSpawnView.ts and atlasDestinationSearch.ts; public element, clearSelection and closeCountryDropdown; coordinates passed unchanged.
 * 60 records per page bounds DOM, not catalogue coverage. No IO or global listeners.
 * Country change clears old target, filters never trigger spawn. Empty results explicit.
 * Tests tests/title-destination-catalogue.ts, tests/browser/title_destination_ui.py;
 * knowledge gameplay.md, CHANGELOG v0.1.126-alpha. Status implemented; world acceptance separate.
 */
import {DESTINATION_CATEGORIES,destinationCountries,filterTitleDestinations,type DestinationCategory,type TitleDestination} from '../geospatial/titleDestinationCatalogue.ts';
import {TitleCountryCombobox} from './titleCountryCombobox.ts';

const PAGE_SIZE = 60;
export class TitleDestinationPicker {
  readonly element = document.createElement('section');
  private readonly search = document.createElement('input');
  private readonly category = document.createElement('select');
  private readonly list = document.createElement('select');
  private readonly count = document.createElement('span');
  private readonly prev = document.createElement('button');
  private readonly next = document.createElement('button');
  private readonly countries: TitleCountryCombobox;
  private country: string;
  private selectedId = '';
  private page = 0;
  private visible: readonly TitleDestination[] = [];

  constructor(private readonly catalogue: readonly TitleDestination[], country: string, onCountry: (country: string) => void, private readonly onDestination: (destination: TitleDestination) => void, idPrefix = 'spawn') {
    this.country = country; this.element.className = 'title-destination-picker'; this.element.setAttribute('aria-label','Choose world destination');
    this.countries = new TitleCountryCombobox(destinationCountries(catalogue),country,value=>{
      this.country=value;this.selectedId='';this.search.value='';this.category.value='All';this.page=0;onCountry(value);this.render();
    },idPrefix);
    const filterRow = document.createElement('div'); filterRow.className='title-destination-filters';
    const searchGroup = document.createElement('div');searchGroup.className='field-group';
    const searchLabel = document.createElement('label');searchLabel.htmlFor=`${idPrefix}-destination-search`;searchLabel.textContent='Search destinations';
    this.search.id=`${idPrefix}-destination-search`;this.search.type='search';this.search.className='ui-input';this.search.placeholder='City, POI, vista…';
    searchGroup.append(searchLabel,this.search);
    const categoryGroup = document.createElement('div');categoryGroup.className='field-group';
    const categoryLabel=document.createElement('label');categoryLabel.htmlFor=`${idPrefix}-destination-category`;categoryLabel.textContent='Type';
    this.category.id=`${idPrefix}-destination-category`;this.category.className='ui-select';
    for(const value of ['All',...DESTINATION_CATEGORIES])this.category.add(new Option(value,value));
    categoryGroup.append(categoryLabel,this.category);filterRow.append(searchGroup,categoryGroup);
    const listLabel=document.createElement('label');listLabel.htmlFor=`${idPrefix}-destination`;listLabel.textContent='Destinations (select one)';
    this.list.id=`${idPrefix}-destination`;this.list.className='title-destination-list';this.list.size=4;
    const footer=document.createElement('div');footer.className='title-destination-pagination';
    this.count.className='title-destination-status';this.count.setAttribute('aria-live','polite');
    for(const [button,label] of [[this.prev,'Previous'],[this.next,'Next']] as const){button.type='button';button.className='btn';button.textContent=label;}
    footer.append(this.count,this.prev,this.next);
    const coverage=document.createElement('div');coverage.className='title-destination-status';
    coverage.textContent='Mapped index = native records; atlas anchors = reference locations. World detail varies by region.';
    this.element.append(this.countries.element,filterRow,listLabel,this.list,footer,coverage);
    // Native controls retain keyboard navigation. Selection updates coordinates, never starts the world.
    const resetPage=()=>{this.page=0;this.render();};this.search.addEventListener('input',resetPage);this.category.addEventListener('change',resetPage);
    this.prev.addEventListener('click',()=>{this.page--;this.render();});this.next.addEventListener('click',()=>{this.page++;this.render();});
    this.list.addEventListener('change',()=>{
      const place=this.visible.find(entry=>entry.id===this.list.value);
      if(place){this.selectedId=place.id;this.onDestination(place);}
    });
    this.render();
  }

  /** Manual coordinates no longer claim to represent a selected catalogue entry. */
  clearSelection(): void {this.selectedId='';this.list.selectedIndex=-1;}

  /** Close only the transient country list; preserve the selected destination. */
  closeCountryDropdown(): void {this.countries.close();}

  private render(): void {
    const matches=filterTitleDestinations(this.catalogue,this.country,this.search.value,this.category.value as DestinationCategory|'All');
    const lastPage=Math.max(0,Math.ceil(matches.length/PAGE_SIZE)-1);this.page=Math.max(0,Math.min(lastPage,this.page));
    const start=this.page*PAGE_SIZE;this.visible=matches.slice(start,start+PAGE_SIZE);this.list.replaceChildren();
    // Show provenance and coordinates to distinguish similarly named mapped and atlas records.
    for(const place of this.visible){
      const label=`${place.name} · ${place.category} · ${place.source} · ${place.latDeg.toFixed(5)}, ${place.lonDeg.toFixed(5)}`;
      this.list.add(new Option(label,place.id));
    }
    this.list.value=this.selectedId; if(!this.visible.some(place=>place.id===this.selectedId))this.list.selectedIndex=-1;
    this.list.disabled=matches.length===0;
    this.count.textContent=matches.length?`${start+1}–${start+this.visible.length} of ${matches.length.toLocaleString('en')} locations`:'No matching destinations.';
    this.prev.disabled=this.page===0;this.next.disabled=this.page===lastPage;
  }
}

/**
 * File: src/ui/titleCountryCombobox.ts — searchable country dropdown.
 * UI owns focus, expansion, filter and active option; no destination/spawn state or IO.
 * Depends on ../geospatial/titleDestinationCatalogue.ts; consumer titleDestinationPicker.ts (title and atlas namespaces).
 * Public TitleCountryCombobox.element; emits only explicit country selections.
 * No spatial units. Keyboard/pointing selection and Escape/focus-out restore committed label.
 * DOM lifecycle is subtree ownership; no global listeners. Empty results explicit.
 * Tests tests/browser/title_destination_ui.py; knowledge gameplay.md; v0.1.126-alpha.
 * Status implemented; DOM regression separate from world/GPU acceptance.
 */
import {destinationSearchKey} from '../geospatial/titleDestinationCatalogue.ts';

export class TitleCountryCombobox {
  readonly element = document.createElement('div');
  private readonly input = document.createElement('input');
  private readonly toggle = document.createElement('button');
  private readonly list = document.createElement('div');
  private readonly empty = document.createElement('div');
  private matches: readonly string[] = [];
  private active = -1;
  private opened = false;

  constructor(private readonly countries: readonly string[], private selected: string, private readonly onSelect: (country: string) => void, private readonly idPrefix = 'spawn') {
    this.element.className = 'title-country-picker';
    const label = document.createElement('label'); label.htmlFor = `${idPrefix}-country`; label.textContent = 'Country / territory / region';
    const row = document.createElement('div'); row.className = 'title-country-row';
    this.input.id = `${idPrefix}-country`; this.input.className = 'ui-input'; this.input.type = 'search'; this.input.autocomplete = 'off';
    this.input.value = selected; this.input.placeholder = 'Search countries…'; this.input.setAttribute('role','combobox');
    this.input.setAttribute('aria-autocomplete','list'); this.input.setAttribute('aria-controls',`${idPrefix}-country-list`);
    this.toggle.type = 'button'; this.toggle.className = 'btn title-country-toggle'; this.toggle.textContent = '▾';
    this.toggle.setAttribute('aria-label','Show countries'); this.toggle.setAttribute('aria-controls',`${idPrefix}-country-list`);
    this.list.id = `${idPrefix}-country-list`; this.list.className = 'title-country-list'; this.list.setAttribute('role','listbox');
    this.empty.className = 'title-destination-status'; this.empty.textContent = 'No matching countries.'; this.empty.setAttribute('role','status');
    row.append(this.input,this.toggle); this.element.append(label,row,this.list,this.empty);
    // Clicking into the current committed label opens the full catalogue; typing filters it.
    this.input.addEventListener('focus', () => {this.input.select(); this.open('');});
    this.input.addEventListener('click', () => {if(!this.opened)this.open('');});
    this.input.addEventListener('input', () => this.open(this.input.value));
    this.toggle.addEventListener('click', () => {if(this.opened)this.close();else{this.input.focus();this.open('');}});
    this.input.addEventListener('keydown', event => this.handleKey(event));
    this.element.addEventListener('focusout', event => {if(!(event.relatedTarget instanceof Node) || !this.element.contains(event.relatedTarget))this.close();});
    this.close();
  }

  private open(query: string): void {
    this.opened = true;
    const key = destinationSearchKey(query);
    this.matches = this.countries.filter(country => destinationSearchKey(country).includes(key));
    this.list.replaceChildren(); this.active = -1;
    // Options retain input focus, so keyboard navigation and pointer selection use one state.
    for (const [index,country] of this.matches.entries()) {
      const option = document.createElement('div'); option.id = `${this.idPrefix}-country-option-${index}`;
      option.className = 'title-country-option'; option.setAttribute('role','option'); option.setAttribute('aria-selected','false'); option.textContent = country;
      option.addEventListener('pointerdown', event => event.preventDefault());
      option.addEventListener('click', () => this.select(country)); this.list.appendChild(option);
    }
    this.list.hidden = this.matches.length === 0; this.empty.hidden = this.matches.length > 0;
    this.input.setAttribute('aria-expanded','true'); this.toggle.setAttribute('aria-expanded','true');
    this.input.removeAttribute('aria-activedescendant');
  }

  /** Restore the committed label when the containing search surface is dismissed. */
  close(): void {
    this.opened = false; this.input.value = this.selected; this.list.hidden = true; this.empty.hidden = true;
    this.input.setAttribute('aria-expanded','false'); this.toggle.setAttribute('aria-expanded','false'); this.input.removeAttribute('aria-activedescendant');
  }

  private select(country: string): void {
    const changed = this.selected !== country; this.selected = country; this.close();
    if(changed) this.onSelect(country);
  }

  private handleKey(event: KeyboardEvent): void {
    // Consume dropdown navigation so global title shortcuts cannot trigger a spawn.
    if(event.key === 'Escape' && this.opened){event.preventDefault(); event.stopPropagation(); this.close(); return;}
    if(event.key === 'ArrowDown' || event.key === 'ArrowUp'){
      event.preventDefault(); if(!this.opened)this.open(''); if(!this.matches.length)return;
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      this.active = this.active < 0 ? (direction > 0 ? 0 : this.matches.length-1) : (this.active+direction+this.matches.length)%this.matches.length;
      for(const [index,node] of Array.from(this.list.children).entries())node.setAttribute('aria-selected',String(index===this.active));
      const option = this.list.children[this.active]; this.input.setAttribute('aria-activedescendant',option.id); option.scrollIntoView({block:'nearest'}); return;
    }
    if(event.key === 'Enter'){
      event.preventDefault(); event.stopPropagation();
      const exact = this.matches.find(country=>destinationSearchKey(country)===destinationSearchKey(this.input.value));
      const selected = this.active >= 0 ? this.matches[this.active] : exact ?? (this.matches.length===1 ? this.matches[0] : undefined);
      if(this.opened && selected)this.select(selected);
    }
  }
}

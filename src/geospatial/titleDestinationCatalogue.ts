/**
 * File: src/geospatial/titleDestinationCatalogue.ts — shared offline destination catalogue projection.
 * L1/L2 reference adapter: owns immutable UI records and filters, not world loading,
 * geographic reconstruction, collision or spawn placement. Depends on locationPresets.ts,
 * ../world/narcoSearchIndex.ts and worldRegistryTypes.ts; consumers ../ui/hudController.ts, titleDestinationPicker.ts, titleSpawnView.ts and atlasDestinationSearch.ts.
 * Exports catalogue, category and search contracts. WGS84 decimal degrees, no altitude override.
 * Source identities remain distinct; atlas anchors are not proof of constructed detail.
 * No IO, mutation of sources or invented locations. Invalid coordinates are not offered.
 * Tests tests/title-destination-catalogue.ts; knowledge gameplay.md, CHANGELOG v0.1.126-alpha.
 * Status: implemented, actual physical spawn acceptance separate.
 */
import {GLOBAL_LOCATIONS} from './locationPresets.ts';
import {searchInternalIndex} from '../world/narcoSearchIndex.ts';
import type {NarcoSearchEntry} from '../world/worldRegistryTypes.ts';

export const DESTINATION_CATEGORIES = ['Cities', 'Towns', 'Villages', 'POIs', 'Vistas', 'Other places'] as const;
export type DestinationCategory = typeof DESTINATION_CATEGORIES[number];
export interface SpawnCoordinate { readonly latDeg: number; readonly lonDeg: number }
export interface TitleDestination extends SpawnCoordinate {
  readonly id: string;
  readonly name: string;
  readonly country: string;
  readonly region: string;
  readonly category: DestinationCategory;
  readonly kind: string;
  readonly source: 'Mapped index' | 'Atlas anchor';
}

/** Match names with or without diacritics without changing displayed source labels. */
export function destinationSearchKey(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('en').trim();
}

/** The character entry path has historically limited latitude to ±89.9 degrees. */
export function parseSpawnCoordinate(lat: string, lon: string): SpawnCoordinate | null {
  if (!lat.trim() || !lon.trim()) return null;
  const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
  if (!decimal.test(lat.trim()) || !decimal.test(lon.trim())) return null;
  const latDeg = Number(lat), lonDeg = Number(lon);
  return Number.isFinite(latDeg) && Number.isFinite(lonDeg) && Math.abs(latDeg) <= 89.9 && Math.abs(lonDeg) <= 180
    ? {latDeg, lonDeg} : null;
}

/** Group source kinds without turning a developer orbital view into a ground spawn. */
function categoryFor(kind: string, category: string): DestinationCategory {
  if (kind === 'capital' || kind === 'city') return 'Cities';
  if (kind === 'town') return 'Towns';
  if (kind === 'village' || kind === 'hamlet') return 'Villages';
  if (['viewpoint', 'peak', 'natural_landmark'].includes(kind)) return 'Vistas';
  if (category === 'settlement') return 'Other places';
  return 'POIs';
}

/** The native index includes linear ways; only discrete destination classes belong in this selector. */
function isDestination(entry: NarcoSearchEntry): boolean {
  if (entry.category === 'road') return entry.kind === 'bridge';
  if (entry.category === 'landform') return ['peak', 'cave_entrance', 'volcano', 'waterfall', 'viewpoint'].includes(entry.kind);
  return ['settlement', 'landmark', 'transport'].includes(entry.category);
}

/** Build once from the already verified native Belize index and embedded global catalogue. */
export function buildTitleDestinationCatalogue(nativeIndex: readonly NarcoSearchEntry[], nativeCountry: string): readonly TitleDestination[] {
  const records = new Map<string, TitleDestination>();
  const add = (entry: TitleDestination): void => {
    // Never silently relocate unsupported coordinates or merge nearby different places.
    if (entry.name.trim() && entry.country.trim() && parseSpawnCoordinate(String(entry.latDeg), String(entry.lonDeg))) records.set(entry.id, entry);
  };
  // These four historical developer presets describe specific POIs, not cities.
  const landmarkIds = new Set(['belize-swing-bridge','baron-bliss-lighthouse','belcan-flag-roundabout','belize-city-downtown']);
  for (const place of GLOBAL_LOCATIONS) {
    if (place.kind === 'orbit') continue;
    add({id: `atlas:${place.id}`, name: place.name, country: place.country, region: place.region,
      latDeg: place.latDeg, lonDeg: place.lonDeg, kind: landmarkIds.has(place.id) ? 'landmark' : place.kind,
      category: landmarkIds.has(place.id) ? 'POIs' : categoryFor(place.kind, 'settlement'), source: 'Atlas anchor'});
  }
  // The existing search policy includes the source-backed BelCan bridge midpoint when absent.
  const belcan = nativeCountry === 'Belize' ? searchInternalIndex(nativeIndex, 'BelCan Bridge').find(entry => entry.id === 'w_780381204') : undefined;
  for (const place of belcan ? [...nativeIndex, belcan] : nativeIndex) {
    if (!isDestination(place)) continue;
    add({id: `mapped:${nativeCountry}:${place.id}`, name: place.name, country: nativeCountry, region: place.region,
      latDeg: place.lat, lonDeg: place.lon, kind: place.kind,
      category: categoryFor(place.kind, place.category), source: 'Mapped index'});
  }
  // Stable grouping keeps cities/towns prominent, with distinct identities for same-name POIs.
  return [...records.values()].sort((a,b) => a.country.localeCompare(b.country, 'en') ||
    DESTINATION_CATEGORIES.indexOf(a.category)-DESTINATION_CATEGORIES.indexOf(b.category) ||
    a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id, 'en'));
}

/** Explicit cross-border atlas labels contribute to each named country without changing provenance. */
function countryMembership(country: string): readonly string[] { return country.split(' / ').map(value => value.trim()).filter(Boolean); }

export function destinationCountries(catalogue: readonly TitleDestination[]): readonly string[] {
  return [...new Set(catalogue.flatMap(place => countryMembership(place.country)))].sort((a,b) => a.localeCompare(b, 'en'));
}

/** Filter within one explicitly chosen country; all matches remain accessible by paging. */
export function filterTitleDestinations(catalogue: readonly TitleDestination[], country: string, query: string, category: DestinationCategory | 'All'): readonly TitleDestination[] {
  const tokens = destinationSearchKey(query).split(/\s+/).filter(Boolean);
  return catalogue.filter(place => countryMembership(place.country).includes(country) && (category === 'All' || place.category === category) &&
    tokens.every(token => destinationSearchKey(`${place.name} ${place.region} ${place.kind} ${place.category}`).includes(token)));
}

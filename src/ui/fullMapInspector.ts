/**
 * File: src/ui/fullMapInspector.ts — 10-99 Earth Atlas search/inspector.
 * UI layer; owns search and inspector DOM; consumer src/ui/fullMapView.ts.
 * Public surface: layer panel, marker drawing, search dropdown, coordinate inspection.
 * Exact read-only dataset lat/lon use WGS84 degrees; no player state mutation except callbacks.
 * R101: delegate travel lifecycle to fullMapView.ts/atlasTravelGate.ts; do not close on dispatch.
 * Tests: tests/browser/game_ui.py, run_smoke.py; docs/browser-smoke.md; CHANGELOG.md.
 * Status: implemented; browser validation pending.
 *
 * Purpose:
 *   Renders the internal search autocomplete dropdown and click-to-inspect
 *   location card for the Full-Screen NARCO Earth Atlas using exclusively
 *   NARCO's Layer 2 search index and WGS84 elevation sampler.
 * Responsibilities:
 *   - Query `narcoWorldRepo.searchInternal` for instant local results.
 *   - Populate the coordinate inspection panel with elevation, distance from
 *     player, street/place context, and one-click Spawn/Fly actions.
 * Dependencies:
 *   - `../world/narcoWorldRepo.ts`, `../geodesy/wgs84.ts`,
 *     `../geospatial/geospatialPipeline.ts`, `../types.ts`.
 * Invariants:
 *   - Zero external Nominatim or geocoding API calls.
 * Limitations:
 *   - Full street/village search covers constructed Belize; global places use
 *     NARCO's embedded Americas & World atlas.
 */

import {geodesicDistanceMeters} from '../geodesy/wgs84.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {GeodeticCoord} from '../types.ts';
import {
  narcoWorldRepo,
  type InternalInspectResult,
} from '../world/narcoWorldRepo.ts';
import type {NarcoSearchEntry} from '../world/worldRegistryTypes.ts';
import type {InternalMapLayerFlags} from './internalMapRenderer.ts';

const DEG_TO_RAD = Math.PI / 180.0;

export interface InspectedSpot {
  latDeg: number;
  lonDeg: number;
  elevMeters: number;
  biome: string;
  distMeters: number;
  info: InternalInspectResult;
}

export function buildAtlasLayerPanel(
  layers: InternalMapLayerFlags,
  onChange: () => void
): HTMLDivElement {
  const layerPanel = document.createElement('div');
  layerPanel.className = 'full-map-layers';
  const layerTitle = document.createElement('div');
  layerTitle.className = 'full-map-panel-title';
  layerTitle.textContent = 'Internal Atlas Layers';
  layerPanel.appendChild(layerTitle);

  const items: ReadonlyArray<{key: keyof InternalMapLayerFlags; label: string; swatch: string}> = [
    {key: 'localStreets', label: 'Belize Streets & Buildings', swatch: '#eab349'},
    {key: 'highways', label: 'Highways & Corridors', swatch: '#f09a36'},
    {key: 'rivers', label: 'Rivers & Waterways', swatch: '#4cc2f0'},
    {key: 'borders', label: 'National Borders', swatch: '#9aa8ba'},
    {key: 'settlements', label: 'Cities, Towns & Peaks', swatch: '#f3f5f8'},
    {key: 'pois', label: 'Airports, Ports & Reefs', swatch: '#34d399'},
    {key: 'graticule', label: 'WGS84 Lat/Lon Grid', swatch: '#64748b'},
  ];
  for (const item of items) {
    const row = document.createElement('label');
    row.className = 'full-map-layer-row';
    const sw = document.createElement('span');
    sw.className = 'layer-swatch';
    sw.style.background = item.swatch;
    const lbl = document.createElement('span');
    lbl.className = 'layer-label';
    lbl.textContent = item.label;
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = layers[item.key];
    cb.addEventListener('change', () => {
      layers[item.key] = cb.checked;
      onChange();
    });
    row.append(sw, lbl, cb);
    layerPanel.appendChild(row);
  }
  return layerPanel;
}

export function drawAtlasPlayerMarker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  dpr: number,
  headingDeg: number
): void {
  if (x < -40 || x > w + 40 || y < -40 || y > h + 40) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(headingDeg * DEG_TO_RAD);
  const sz = 9 * dpr;
  ctx.beginPath();
  ctx.moveTo(0, -sz * 1.3);
  ctx.lineTo(sz * 0.9, sz * 0.95);
  ctx.lineTo(0, sz * 0.4);
  ctx.lineTo(-sz * 0.9, sz * 0.95);
  ctx.closePath();
  ctx.fillStyle = '#e5a93c';
  ctx.fill();
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = 2 * dpr;
  ctx.stroke();
  ctx.restore();
}

export function drawAtlasInspectedPin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dpr: number
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 10 * dpr, 0, Math.PI * 2);
  ctx.strokeStyle = '#7ce8f5';
  ctx.lineWidth = 2 * dpr;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 4 * dpr, 0, Math.PI * 2);
  ctx.fillStyle = '#7ce8f5';
  ctx.fill();
  ctx.restore();
}

export function renderAtlasSearchDropdown(
  query: string,
  container: HTMLDivElement,
  onSelect: (hit: NarcoSearchEntry) => void
): void {
  const hits = narcoWorldRepo.searchInternal(query, 12);
  container.innerHTML = '';
  if (hits.length === 0) {
    container.classList.add('hidden');
    return;
  }
  for (const hit of hits) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'full-map-search-item';
    // Expose exact source selection for accessible UI inspection and regression evidence.
    btn.dataset.lat = String(hit.lat);
    btn.dataset.lon = String(hit.lon);
    const left = document.createElement('div');
    const nameDiv = document.createElement('div');
    nameDiv.textContent = hit.name;
    const subDiv = document.createElement('div');
    subDiv.className = 'location-sub';
    subDiv.textContent = `${hit.kind} · ${hit.region}`;
    left.append(nameDiv, subDiv);

    const badge = document.createElement('span');
    badge.className = 'location-sub tabular';
    badge.textContent = `${hit.lat.toFixed(2)}°, ${hit.lon.toFixed(2)}°`;
    btn.append(left, badge);
    btn.addEventListener('click', () => onSelect(hit));
    container.appendChild(btn);
  }
  container.classList.remove('hidden');
}

export function inspectAtlasCoordinate(
  latDeg: number,
  lonDeg: number,
  playerCoord: GeodeticCoord,
  pipeline: GeospatialPipeline,
  inspectorEl: HTMLDivElement,
  actions: {
    onSpawnCharacter: (latDeg: number, lonDeg: number) => void;
    onTeleportCamera: (latDeg: number, lonDeg: number, altMeters: number) => void;
  }
): InspectedSpot {
  const sample = pipeline.sampleTerrain(latDeg, lonDeg, true);
  const distMeters = geodesicDistanceMeters(playerCoord, {latDeg, lonDeg});
  const info = narcoWorldRepo.reverseInspectInternal(latDeg, lonDeg);
  const spot: InspectedSpot = {
    latDeg,
    lonDeg,
    elevMeters: sample.elevationMeters,
    biome: sample.biome.replace(/_/g, ' '),
    distMeters,
    info,
  };

  // Coordinates belong to the inspected selection, not the rounded display string.
  inspectorEl.dataset.lat = String(latDeg);
  inspectorEl.dataset.lon = String(lonDeg);
  inspectorEl.innerHTML = '';
  const title = document.createElement('div');
  title.className = 'dossier-title';
  title.textContent = info.title;
  const sub = document.createElement('div');
  sub.className = 'dossier-sub';
  sub.textContent = info.subtitle;
  const coords = document.createElement('div');
  coords.className = 'dossier-metrics tabular';
  coords.textContent = `${latDeg.toFixed(5)}°, ${lonDeg.toFixed(5)}° · ${sample.elevationMeters.toFixed(1)} m ASL · ${(distMeters / 1000).toFixed(2)} km away`;
  const details = document.createElement('div');
  details.className = 'audit-detail';
  details.textContent = `Street: ${info.nearestStreet} · Place: ${info.nearestPlace} · Biome: ${spot.biome}`;
  const status = document.createElement('div');
  status.className = 'dossier-provenance';
  status.textContent = info.regionStatus;

  const btnRow = document.createElement('div');
  btnRow.className = 'full-map-actions';
  btnRow.style.marginTop = '8px';

  const spawnBtn = document.createElement('button');
  spawnBtn.type = 'button';
  spawnBtn.className = 'btn btn-sm btn-primary-sm';
  spawnBtn.textContent = 'Spawn Character Here';
  spawnBtn.addEventListener('click', () => {
    actions.onSpawnCharacter(latDeg, lonDeg);
  });

  const flyBtn = document.createElement('button');
  flyBtn.type = 'button';
  flyBtn.className = 'btn btn-sm';
  flyBtn.textContent = 'Fly Camera Here';
  flyBtn.addEventListener('click', () => {
    actions.onTeleportCamera(latDeg, lonDeg, Math.max(85, sample.elevationMeters + 95));
  });

  btnRow.append(spawnBtn, flyBtn);
  inspectorEl.append(title, sub, coords, details, status, btnRow);
  inspectorEl.classList.remove('hidden');
  return spot;
}

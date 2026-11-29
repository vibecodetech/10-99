/**
 * NARCO System B — Full-Screen Internal Earth Atlas (M)
 *
 * Purpose:
 *   Provides a full-viewport interactive 1:1 WGS84 Earth Atlas powered 100% by
 *   NARCO's permanently persisted Layer 2 rasters, Belize spatial chunks,
 *   overview vectors, and internal search index — zero external API calls.
 * Responsibilities:
 *   - Support pan, cursor-centered zoom, switchable `Street` / `Satellite` /
 *     `Terrain` views, overlay toggles, and quick scale presets.
 *   - Coordinate internal search and click-to-inspect via `fullMapInspector.ts`.
 * Dependencies:
 *   - `./internalMapRenderer.ts`, `./fullMapInspector.ts`,
 *     `../geospatial/mercatorMath.ts`, `../world/narcoWorldRepo.ts`,
 *     `../geospatial/geospatialPipeline.ts`.
 * Invariants:
 *   - ZERO external geographical network calls; displays mandatory ODbL & Open
 *     DEM attribution in footer.
 * v0.1.40: atlasDrawPolicy.ts suppresses unchanged marker redraws; source/interaction invalidations remain.
 * Test: tests/terrain-atlas-query-parity.ts; browser performance not accepted.
 * Limitations:
 *   - Street-level building & road detail is complete across Belize; outside
 *     Belize renders global borders, highways, rivers, settlements, and relief.
 */

import {atlasMarkerChanged} from './atlasDrawPolicy.ts';
import {DEFAULT_SPAWN_BELIZE} from '../constants.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {
  clampMercatorLat,
  latLonToWorldPixel,
  metersPerPixelAtLat,
  normalizeLon,
  worldPixelToLatLon,
} from '../geospatial/mercatorMath.ts';
import {GeodeticCoord, MapBasemapStyle} from '../types.ts';
import {narcoWorldRepo} from '../world/narcoWorldRepo.ts';
import {
  buildAtlasLayerPanel,
  drawAtlasInspectedPin,
  drawAtlasPlayerMarker,
  inspectAtlasCoordinate,
  renderAtlasSearchDropdown,
  type InspectedSpot,
} from './fullMapInspector.ts';
import {
  InternalMapRenderer,
  type InternalMapLayerFlags,
} from './internalMapRenderer.ts';

const MIN_ZOOM = 2.0;
const MAX_ZOOM = 18.2;

export interface FullMapCallbacks {
  onClose: () => void;
  onTeleportCamera: (latDeg: number, lonDeg: number, altMeters: number) => void;
  onSpawnCharacter: (latDeg: number, lonDeg: number) => void;
  onBasemapChange?: (style: MapBasemapStyle) => void;
}

export class FullMapView {
  readonly element: HTMLDivElement;

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly renderer: InternalMapRenderer;

  private readonly searchInput: HTMLInputElement;
  private readonly searchResultsEl: HTMLDivElement;
  private readonly inspectorEl: HTMLDivElement;
  private readonly cursorCoordsEl: HTMLDivElement;
  private readonly scaleBarLabelEl: HTMLSpanElement;
  private readonly scaleBarLineEl: HTMLDivElement;
  private readonly basemapButtons = new Map<MapBasemapStyle, HTMLButtonElement>();

  private open = false;
  private basemap: MapBasemapStyle = 'street';
  private centerLat = DEFAULT_SPAWN_BELIZE.latDeg;
  private centerLon = DEFAULT_SPAWN_BELIZE.lonDeg;
  private zoom = 15.2;

  private isDragging = false;
  private dragMovedPx = 0;
  private lastDragX = 0;
  private lastDragY = 0;

  private playerCoord: GeodeticCoord = {...DEFAULT_SPAWN_BELIZE};
  private playerHeadingDeg = 0;
  private inspected: InspectedSpot | null = null;
  private rafScheduled = false;
  private unsubscribeRepo: (() => void) | null = null;

  private readonly layers: InternalMapLayerFlags = {
    highways: true,
    localStreets: true,
    rivers: true,
    borders: true,
    settlements: true,
    pois: true,
    graticule: false,
  };

  constructor(
    private readonly pipeline: GeospatialPipeline,
    private readonly callbacks: FullMapCallbacks
  ) {
    this.renderer = new InternalMapRenderer(pipeline);
    this.element = document.createElement('div');
    this.element.className = 'full-map-overlay hidden';
    this.element.setAttribute('role', 'dialog');
    this.element.setAttribute('aria-label', '10-99 Earth Atlas');

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'full-map-canvas';
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D context for 10-99 Earth Atlas');
    this.ctx = ctx;

    const topBar = document.createElement('div');
    topBar.className = 'full-map-topbar';
    const brand = document.createElement('div');
    brand.className = 'full-map-brand';
    brand.innerHTML = `<span class="hud-brand">10-99 ATLAS</span><span class="full-map-sub">PERSISTENT 1:1</span>`;

    const searchWrap = document.createElement('div');
    searchWrap.className = 'full-map-search-wrap';
    this.searchInput = document.createElement('input');
    this.searchInput.type = 'text';
    this.searchInput.className = 'ui-input full-map-search-input';
    this.searchInput.placeholder = 'Search Belize cities, towns, villages, streets, peaks…';
    this.searchInput.addEventListener('input', () => this.updateSearch());
    this.searchInput.addEventListener('focus', () => this.updateSearch());
    this.searchResultsEl = document.createElement('div');
    this.searchResultsEl.className = 'full-map-search-results hidden';
    searchWrap.append(this.searchInput, this.searchResultsEl);

    const basemapSwitch = document.createElement('div');
    basemapSwitch.className = 'full-map-basemap-switch';
    for (const [style, label] of [
      ['street', 'Street'],
      ['satellite', 'Satellite'],
      ['terrain', 'Terrain'],
    ] as const) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'basemap-tab';
      btn.textContent = label;
      btn.addEventListener('click', () => this.setBasemapStyle(style, true));
      this.basemapButtons.set(style, btn);
      basemapSwitch.appendChild(btn);
    }

    const presetRow = document.createElement('div');
    presetRow.className = 'full-map-presets';
    for (const p of [
      {label: 'Block (1:2k)', z: 16.2},
      {label: 'Belize City', z: 13.8, lat: 17.5018, lon: -88.1945},
      {label: 'Belize', z: 8.4, lat: 17.18, lon: -88.55},
      {label: 'Americas', z: 3.9, lat: 14.0, lon: -82.0},
      {label: 'Earth', z: 2.3, lat: 12.0, lon: -42.0},
    ]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-sm';
      btn.textContent = p.label;
      btn.addEventListener('click', () => {
        if (p.lat !== undefined && p.lon !== undefined) {
          this.centerLat = p.lat;
          this.centerLon = p.lon;
        }
        this.zoom = p.z;
        this.scheduleDraw();
      });
      presetRow.appendChild(btn);
    }

    const actionsRow = document.createElement('div');
    actionsRow.className = 'full-map-actions';
    const centerBtn = document.createElement('button');
    centerBtn.type = 'button';
    centerBtn.className = 'btn btn-sm';
    centerBtn.textContent = 'Center Player';
    centerBtn.addEventListener('click', () => {
      this.centerLat = this.playerCoord.latDeg;
      this.centerLon = this.playerCoord.lonDeg;
      this.zoom = Math.max(this.zoom, 15.2);
      this.scheduleDraw();
    });
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn btn-sm btn-primary-sm';
    closeBtn.textContent = 'Close (M)';
    closeBtn.addEventListener('click', () => this.callbacks.onClose());
    actionsRow.append(centerBtn, closeBtn);
    topBar.append(brand, searchWrap, basemapSwitch, presetRow, actionsRow);

    const layerPanel = buildAtlasLayerPanel(this.layers, () => this.scheduleDraw());

    const bottomLeft = document.createElement('div');
    bottomLeft.className = 'full-map-bottom-left';
    const zoomBtns = document.createElement('div');
    zoomBtns.className = 'full-map-zoom-row';
    const zIn = document.createElement('button');
    zIn.type = 'button';
    zIn.className = 'btn btn-sm';
    zIn.textContent = '+';
    zIn.addEventListener('click', () => this.zoomByDelta(1.0));
    const zOut = document.createElement('button');
    zOut.type = 'button';
    zOut.className = 'btn btn-sm';
    zOut.textContent = '−';
    zOut.addEventListener('click', () => this.zoomByDelta(-1.0));
    zoomBtns.append(zIn, zOut);

    const scaleBox = document.createElement('div');
    scaleBox.className = 'full-map-scale-box tabular';
    this.scaleBarLabelEl = document.createElement('span');
    this.scaleBarLabelEl.textContent = '200 m';
    this.scaleBarLineEl = document.createElement('div');
    this.scaleBarLineEl.className = 'full-map-scale-line';
    scaleBox.append(this.scaleBarLabelEl, this.scaleBarLineEl);

    this.cursorCoordsEl = document.createElement('div');
    this.cursorCoordsEl.className = 'full-map-cursor tabular';
    this.cursorCoordsEl.textContent = 'Click anywhere to inspect or teleport (0 external calls)';

    const attributionEl = document.createElement('div');
    attributionEl.className = 'full-map-attribution';
    attributionEl.textContent =
      '10-99 Persistent World · © OpenStreetMap contributors (ODbL) · SRTM/GEBCO DEM';

    bottomLeft.append(zoomBtns, scaleBox, this.cursorCoordsEl, attributionEl);

    this.inspectorEl = document.createElement('div');
    this.inspectorEl.className = 'full-map-inspector hidden';
    this.element.append(this.canvas, topBar, layerPanel, bottomLeft, this.inspectorEl);

    this.syncBasemapButtons();
    this.bindEvents();
    this.unsubscribeRepo = narcoWorldRepo.subscribe(() => {
      if (this.open) this.scheduleDraw();
    });
  }

  isOpen(): boolean {
    return this.open;
  }

  setBasemapStyle(style: MapBasemapStyle, emitCallback = false): void {
    if (this.basemap === style) return;
    this.basemap = style;
    this.syncBasemapButtons();
    if (emitCallback) this.callbacks.onBasemapChange?.(style);
    if (this.open) this.scheduleDraw();
  }

  private syncBasemapButtons(): void {
    for (const [style, btn] of this.basemapButtons.entries()) {
      btn.classList.toggle('active', style === this.basemap);
    }
  }

  openMap(playerCoord: GeodeticCoord, playerHeadingDeg: number): void {
    this.playerCoord = {...playerCoord};
    this.playerHeadingDeg = playerHeadingDeg;
    this.centerLat = clampMercatorLat(playerCoord.latDeg);
    this.centerLon = normalizeLon(playerCoord.lonDeg);
    this.zoom = playerCoord.altMeters > 500 ? 9.5 : 15.2;
    this.inspected = null;
    this.inspectorEl.classList.add('hidden');
    this.open = true;
    this.element.classList.remove('hidden');
    this.resizeCanvas();
    this.draw();
  }

  closeMap(): void {
    if (!this.open) return;
    this.open = false;
    this.isDragging = false;
    this.searchResultsEl.classList.add('hidden');
    this.element.classList.add('hidden');
  }

  syncPlayer(playerCoord: GeodeticCoord, playerHeadingDeg: number): void {
    // Retain current altitude for other actions without redrawing an unchanged marker.
    const changed=atlasMarkerChanged(this.playerCoord,this.playerHeadingDeg,playerCoord,playerHeadingDeg);
    this.playerCoord = {...playerCoord};
    this.playerHeadingDeg = playerHeadingDeg;
    if (this.open && changed) this.scheduleDraw();
  }

  private resizeCanvas(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(Math.max(320, window.innerWidth) * dpr);
    this.canvas.height = Math.round(Math.max(240, window.innerHeight) * dpr);
  }

  private scheduleDraw(): void {
    if (!this.open || this.rafScheduled) return;
    this.rafScheduled = true;
    requestAnimationFrame(() => {
      this.rafScheduled = false;
      this.draw();
    });
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => {
      if (!this.open) return;
      this.resizeCanvas();
      this.scheduleDraw();
    });
    this.element.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      if (
        !this.searchInput.contains(e.target as Node) &&
        !this.searchResultsEl.contains(e.target as Node)
      ) {
        this.searchResultsEl.classList.add('hidden');
      }
    });
    this.element.addEventListener('wheel', (e) => e.stopPropagation(), {passive: true});
    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      this.isDragging = true;
      this.dragMovedPx = 0;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.canvas.classList.add('dragging');
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.open) return;
      if (this.isDragging) {
        const dx = e.clientX - this.lastDragX;
        const dy = e.clientY - this.lastDragY;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        this.dragMovedPx += Math.hypot(dx, dy);
        const c = latLonToWorldPixel(this.centerLat, this.centerLon, this.zoom);
        const next = worldPixelToLatLon(c.x - dx, c.y - dy, this.zoom);
        this.centerLat = next.lat;
        this.centerLon = next.lon;
        this.scheduleDraw();
      } else if (e.target === this.canvas) {
        const geo = this.screenCssToGeo(e.clientX, e.clientY);
        this.cursorCoordsEl.textContent =
          `${Math.abs(geo.lat).toFixed(5)}° ${geo.lat >= 0 ? 'N' : 'S'} · ` +
          `${Math.abs(geo.lon).toFixed(5)}° ${geo.lon >= 0 ? 'E' : 'W'} · Z${this.zoom.toFixed(1)}`;
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (!this.open || !this.isDragging) return;
      this.isDragging = false;
      this.canvas.classList.remove('dragging');
      if (this.dragMovedPx < 6 && e.target === this.canvas) {
        const geo = this.screenCssToGeo(e.clientX, e.clientY);
        this.inspectAt(geo.lat, geo.lon);
        this.scheduleDraw();
      }
    });
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.zoomByDelta(e.deltaY > 0 ? -0.45 : 0.45, e.clientX, e.clientY);
      },
      {passive: false}
    );
  }

  private zoomByDelta(deltaZ: number, pivotX?: number, pivotY?: number): void {
    const before =
      pivotX !== undefined && pivotY !== undefined ? this.screenCssToGeo(pivotX, pivotY) : null;
    this.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.zoom + deltaZ));
    if (before && pivotX !== undefined && pivotY !== undefined) {
      const bPx = latLonToWorldPixel(before.lat, before.lon, this.zoom);
      const next = worldPixelToLatLon(
        bPx.x - (pivotX - window.innerWidth * 0.5),
        bPx.y - (pivotY - window.innerHeight * 0.5),
        this.zoom
      );
      this.centerLat = next.lat;
      this.centerLon = next.lon;
    }
    this.scheduleDraw();
  }

  private screenCssToGeo(cssX: number, cssY: number): {lat: number; lon: number} {
    const c = latLonToWorldPixel(this.centerLat, this.centerLon, this.zoom);
    return worldPixelToLatLon(
      c.x + (cssX - window.innerWidth * 0.5),
      c.y + (cssY - window.innerHeight * 0.5),
      this.zoom
    );
  }

  private updateSearch(): void {
    renderAtlasSearchDropdown(this.searchInput.value, this.searchResultsEl, (hit) => {
      this.centerLat = hit.lat;
      this.centerLon = hit.lon;
      this.zoom = hit.category === 'road' ? 16.2 : hit.kind === 'city' ? 13.8 : 14.5;
      this.searchResultsEl.classList.add('hidden');
      this.inspectAt(hit.lat, hit.lon);
      this.scheduleDraw();
    });
  }

  private inspectAt(latDeg: number, lonDeg: number): void {
    this.inspected = inspectAtlasCoordinate(
      latDeg,
      lonDeg,
      this.playerCoord,
      this.pipeline,
      this.inspectorEl,
      this.callbacks
    );
  }

  private draw(): void {
    if (!this.open) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const dpr = w / Math.max(1, window.innerWidth);

    this.renderer.render({
      ctx: this.ctx,
      width: w,
      height: h,
      dpr,
      centerLat: this.centerLat,
      centerLon: this.centerLon,
      zoom: this.zoom,
      style: this.basemap,
      layers: this.layers,
    });

    const [px, py] = this.renderer.projectToScreen(
      this.playerCoord.latDeg,
      this.playerCoord.lonDeg,
      this.centerLat,
      this.centerLon,
      this.zoom,
      w,
      h,
      dpr
    );
    drawAtlasPlayerMarker(this.ctx, px, py, w, h, dpr, this.playerHeadingDeg);
    if (this.inspected) {
      const [ix, iy] = this.renderer.projectToScreen(
        this.inspected.latDeg,
        this.inspected.lonDeg,
        this.centerLat,
        this.centerLon,
        this.zoom,
        w,
        h,
        dpr
      );
      drawAtlasInspectedPin(this.ctx, ix, iy, dpr);
    }
    this.updateScaleBar();
  }

  private updateScaleBar(): void {
    const mPerPx = metersPerPixelAtLat(this.centerLat, this.zoom);
    const target = mPerPx * 116;
    const steps = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000];
    let chosen = steps[0];
    for (const s of steps) if (s <= target * 1.45) chosen = s;
    this.scaleBarLineEl.style.width = `${Math.round(Math.max(42, Math.min(180, chosen / Math.max(0.01, mPerPx))))}px`;
    this.scaleBarLabelEl.textContent = chosen >= 1000 ? `${chosen / 1000} km` : `${chosen} m`;
  }

  dispose(): void {
    this.unsubscribeRepo?.();
  }
}

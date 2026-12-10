/**
 * NARCO System B — Developer Exploration & Diagnostics Drawer (F2)
 *
 * Purpose:
 *   Hosts the isolated Developer Exploration interface for testing planetary
 *   scale, free-flight ground-to-space navigation, WGS84 coordinate teleport,
 *   geodesic measurement, Layer 2 World Build auditing, streaming diagnostics,
 *   and the in-engine numerical verification suite.
 * Responsibilities:
 *   - Manage drawer visibility and tab switching (`Explore`, `Measure`,
 *     `World Build`, `Diagnostics`, `Verify`).
 *   - Keep developer tools cleanly separated from normal character locomotion.
 * Dependencies:
 *   - `../geospatial/locationPresets.ts`, `../dev/geodesicMeasure.ts`, `../types.ts`,
 *     `./worldBuildTab.ts`, `./devDiagnosticsTab.ts`.
 * Invariants:
 *   - Zero external geographical requests.
 *   - Delegates sampled route/parcel measurement to routeParcelMeasurePanel.ts;
 *     customaryUnits.ts formats SI display; teleport and simulation units unchanged.
 * R94: location presets isolated from foundational constants; atlas-first test
 * tests/location-preset-initialization.ts. See CHANGELOG.md and quality-register.md.
 * Limitations:
 *   - Live metrics update only while the drawer is open.
 */

import {formatDistance,formatMph} from '../geodesy/customaryUnits.ts';
import {createRouteParcelMeasurePanel} from './routeParcelMeasurePanel.ts';
import {GLOBAL_LOCATIONS} from '../geospatial/locationPresets.ts';
import type {GeodesicMeasurementState} from '../dev/geodesicMeasure.ts';
import type {
  GeodeticCoord,
  StreamingDiagnostics,
  SurfaceCollisionSample,
  VerificationResult,
} from '../types.ts';
import type {BuildingInspectRecord} from '../planet/chunkBuildingDetails.ts';
import type {CollisionStats} from '../planet/worldCollisionSystem.ts';
import {DevDiagnosticsPanel} from './devDiagnosticsTab.ts';
import {WorldBuildTab} from './worldBuildTab.ts';

export interface DevDrawerActions {
  onClose: () => void;
  onToggleFreeFlight: (enabled: boolean) => void;
  onSetFlightSpeed: (speedMs: number) => void;
  onToggleAutoSpeed: (enabled: boolean) => void;
  onTeleport: (lat: number, lon: number, alt: number, moveCharacter: boolean) => void;
  onSetPointA: () => GeodesicMeasurementState;
  onSetPointB: () => GeodesicMeasurementState;
  onClearMeasure: () => GeodesicMeasurementState;
  onToggleWireframe: (enabled: boolean) => void;
  onToggleLodHeat: (enabled: boolean) => void;
  onToggleCollisionOverlay: (enabled: boolean) => void;
  onToggleTopologyOverlay: (enabled: boolean) => void;
  onToggleRoadWireframe: (enabled: boolean) => void;
  onToggleWaterwayOverlay: (enabled: boolean) => void;
  onRunVerification: () => VerificationResult[];
  onFlushRamCache: () => number;
  onRequestLiveRefresh?: () => void;
  onStatusToast?: (msg: string) => void;
}

type DevTab = 'explore' | 'measure' | 'worldbuild' | 'diagnostics' | 'verify';

export class DevDrawerView {
  readonly element: HTMLElement;
  private activeTab: DevTab = 'explore';
  private open = false;

  private readonly tabButtons = new Map<DevTab, HTMLButtonElement>();
  private readonly tabPanels = new Map<DevTab, HTMLDivElement>();
  private readonly worldBuildTab: WorldBuildTab;
  private readonly diagnosticsPanel: DevDiagnosticsPanel;

  private freeFlightBtn!: HTMLButtonElement;
  private speedSlider!: HTMLInputElement;
  private speedValueEl!: HTMLSpanElement;
  private autoSpeedCheck!: HTMLInputElement;
  private latInput!: HTMLInputElement;
  private lonInput!: HTMLInputElement;
  private altInput!: HTMLInputElement;
  private moveCharCheck!: HTMLInputElement;
  private searchInput!: HTMLInputElement;
  private locationListEl!: HTMLDivElement;

  private measureAEl!: HTMLSpanElement;
  private measureBEl!: HTMLSpanElement;
  private measureSurfaceEl!: HTMLSpanElement;
  private measureChordEl!: HTMLSpanElement;

  constructor(private readonly actions: DevDrawerActions) {
    this.element = document.createElement('aside');
    this.element.className = 'dev-drawer hidden';
    this.element.inert=true;
    this.element.setAttribute('aria-label', 'Developer Exploration Tools');
    this.worldBuildTab = new WorldBuildTab({
      onFlushRamCache: () => this.actions.onFlushRamCache(),
      onStatusToast: this.actions.onStatusToast,
    });
    this.diagnosticsPanel = new DevDiagnosticsPanel({
      onToggleWireframe: (en) => this.actions.onToggleWireframe(en),
      onToggleLodHeat: (en) => this.actions.onToggleLodHeat(en),
      onToggleCollisionOverlay: (en) => this.actions.onToggleCollisionOverlay(en),
      onToggleTopologyOverlay: (en) => this.actions.onToggleTopologyOverlay(en),
      onToggleRoadWireframe: (en) => this.actions.onToggleRoadWireframe(en),
      onToggleWaterwayOverlay: (en) => this.actions.onToggleWaterwayOverlay(en),
      onRunVerification: () => this.actions.onRunVerification(),
    });
    this.buildDom();
    this.renderLocations('');
  }

  setOpen(open: boolean): void {
    this.open = open;
    this.element.classList.toggle('hidden', !open);
    this.element.inert=!open;
    if (open) {
      this.actions.onRequestLiveRefresh?.();
      if (this.activeTab === 'worldbuild') {
        void this.worldBuildTab.refresh();
      }
    }
  }

  isOpen(): boolean {
    return this.open;
  }

  syncFreeFlightState(active: boolean, baseSpeedMs: number): void {
    this.freeFlightBtn.textContent = active
      ? 'Free-Flight Active (Click for Character)'
      : 'Enable Free-Flight Camera';
    this.freeFlightBtn.classList.toggle('btn-active', active);
    const logVal = Math.log10(Math.max(1, baseSpeedMs));
    this.speedSlider.value = logVal.toFixed(2);
    this.speedValueEl.textContent = formatSpeed(baseSpeedMs);
  }

  updateLiveMetrics(
    coord: GeodeticCoord,
    terrainElevMeters: number,
    provenance: string,
    diag: StreamingDiagnostics,
    nearestBuilding?: BuildingInspectRecord | null,
    surfaceSample?: SurfaceCollisionSample | null,
    collisionStats?: CollisionStats | null
  ): void {
    if (!this.open) return;
    this.diagnosticsPanel.updateLiveMetrics(
      coord,
      terrainElevMeters,
      provenance,
      diag,
      nearestBuilding,
      surfaceSample,
      collisionStats
    );
  }

  private buildDom(): void {
    const header = document.createElement('div');
    header.className = 'dev-header';
    const title = document.createElement('h2');
    title.className = 'dev-title';
    title.textContent = '10-99 Developer Tools (F2)';
    const closeBtn = document.createElement('button');
    closeBtn.className = 'btn btn-sm';
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', () => this.actions.onClose());
    header.append(title, closeBtn);

    const tabsBar = document.createElement('div');
    tabsBar.className = 'dev-tabs';
    const tabs: Array<[DevTab, string]> = [
      ['explore', 'Explore'],
      ['measure', 'Measure'],
      ['worldbuild', 'World Build'],
      ['diagnostics', 'Diag'],
      ['verify', 'Verify'],
    ];
    for (const [id, label] of tabs) {
      const btn = document.createElement('button');
      btn.className = `dev-tab${id === this.activeTab ? ' active' : ''}`;
      btn.textContent = label;
      btn.addEventListener('click', () => this.selectTab(id));
      this.tabButtons.set(id, btn);
      tabsBar.appendChild(btn);
    }

    const body = document.createElement('div');
    body.className = 'dev-body';

    const explorePanel = this.buildExploreTab();
    const measurePanel = this.buildMeasureTab();

    this.tabPanels.set('explore', explorePanel);
    this.tabPanels.set('measure', measurePanel);
    this.tabPanels.set('worldbuild', this.worldBuildTab.element);
    this.tabPanels.set('diagnostics', this.diagnosticsPanel.diagnosticsElement);
    this.tabPanels.set('verify', this.diagnosticsPanel.verifyElement);

    body.append(
      explorePanel,
      measurePanel,
      this.worldBuildTab.element,
      this.diagnosticsPanel.diagnosticsElement,
      this.diagnosticsPanel.verifyElement
    );
    this.element.append(header, tabsBar, body);
    this.selectTab('explore');
  }

  private selectTab(tab: DevTab): void {
    this.activeTab = tab;
    for (const [id, btn] of this.tabButtons.entries()) {
      btn.classList.toggle('active', id === tab);
    }
    for (const [id, panel] of this.tabPanels.entries()) {
      panel.style.display = id === tab ? 'flex' : 'none';
    }
    if (tab === 'worldbuild') void this.worldBuildTab.refresh();
    if (tab === 'diagnostics' && this.open) this.actions.onRequestLiveRefresh?.();
  }

  private buildExploreTab(): HTMLDivElement {
    const panel = document.createElement('div');
    panel.style.cssText = 'flex-direction: column; gap: 14px;';

    const flightSec = document.createElement('div');
    flightSec.className = 'dev-section';
    const flightTitle = document.createElement('h3');
    flightTitle.className = 'dev-section-title';
    flightTitle.textContent = 'Camera & Flight Mode (W/A/S/D · Q/E · Shift 5x)';

    this.freeFlightBtn = document.createElement('button');
    this.freeFlightBtn.className = 'btn';
    this.freeFlightBtn.textContent = 'Enable Free-Flight Camera';
    this.freeFlightBtn.addEventListener('click', () => {
      const next = !this.freeFlightBtn.classList.contains('btn-active');
      this.actions.onToggleFreeFlight(next);
    });

    const speedRow = document.createElement('div');
    speedRow.className = 'metric-row';
    const speedLbl = document.createElement('span');
    speedLbl.className = 'metric-label';
    speedLbl.textContent = 'Base Flight Speed';
    this.speedValueEl = document.createElement('span');
    this.speedValueEl.className = 'metric-value tabular';
    this.speedValueEl.textContent = formatMph(120);
    speedRow.append(speedLbl, this.speedValueEl);

    this.speedSlider = document.createElement('input');
    this.speedSlider.type = 'range';
    this.speedSlider.min = '0';
    this.speedSlider.max = '6.4';
    this.speedSlider.step = '0.05';
    this.speedSlider.value = '2.08';
    this.speedSlider.style.width = '100%';
    this.speedSlider.style.accentColor = '#e5a93c';
    this.speedSlider.addEventListener('input', () => {
      const speed = Math.pow(10, parseFloat(this.speedSlider.value));
      this.speedValueEl.textContent = formatSpeed(speed);
      this.actions.onSetFlightSpeed(speed);
    });

    const autoRow = document.createElement('label');
    autoRow.className = 'toggle-row';
    autoRow.innerHTML = '<span>Altitude-Adaptive Flight Speed</span>';
    this.autoSpeedCheck = document.createElement('input');
    this.autoSpeedCheck.type = 'checkbox';
    this.autoSpeedCheck.checked = true;
    this.autoSpeedCheck.addEventListener('change', () => {
      this.actions.onToggleAutoSpeed(this.autoSpeedCheck.checked);
    });
    autoRow.appendChild(this.autoSpeedCheck);
    flightSec.append(flightTitle, this.freeFlightBtn, speedRow, this.speedSlider, autoRow);

    const tpSec = document.createElement('div');
    tpSec.className = 'dev-section';
    const tpTitle = document.createElement('h3');
    tpTitle.className = 'dev-section-title';
    tpTitle.textContent = 'Coordinate Teleport (WGS84)';

    const grid = document.createElement('div');
    grid.className = 'dev-grid-3';
    this.latInput = this.createField(grid, 'Lat (°)', '17.4958');
    this.lonInput = this.createField(grid, 'Lon (°)', '-88.1862');
    this.altInput = this.createField(grid, 'Alt (m)', '120');

    const moveCharRow = document.createElement('label');
    moveCharRow.className = 'toggle-row';
    moveCharRow.innerHTML = '<span>Spawn playable character at destination</span>';
    this.moveCharCheck = document.createElement('input');
    this.moveCharCheck.type = 'checkbox';
    this.moveCharCheck.checked = false;
    moveCharRow.appendChild(this.moveCharCheck);

    const tpBtn = document.createElement('button');
    tpBtn.className = 'btn btn-primary';
    tpBtn.style.height = '36px';
    tpBtn.textContent = 'Teleport to Coordinate';
    tpBtn.addEventListener('click', () => {
      const lat = parseFloat(this.latInput.value);
      const lon = parseFloat(this.lonInput.value);
      const alt = parseFloat(this.altInput.value);
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        this.actions.onTeleport(
          lat,
          lon,
          Number.isFinite(alt) ? alt : 120,
          this.moveCharCheck.checked
        );
      }
    });
    tpSec.append(tpTitle, grid, moveCharRow, tpBtn);

    const searchSec = document.createElement('div');
    searchSec.className = 'dev-section';
    const searchTitle = document.createElement('h3');
    searchTitle.className = 'dev-section-title';
    searchTitle.textContent = `Americas & Global Gazetteer (${GLOBAL_LOCATIONS.length} Internal Places)`;

    this.searchInput = document.createElement('input');
    this.searchInput.className = 'ui-input';
    this.searchInput.placeholder = 'Search Belize, Belmopan, San Pedro, Bogota, Orbit...';
    this.searchInput.addEventListener('input', () => {
      this.renderLocations(this.searchInput.value);
    });

    this.locationListEl = document.createElement('div');
    this.locationListEl.className = 'location-list';
    searchSec.append(searchTitle, this.searchInput, this.locationListEl);

    panel.append(flightSec, tpSec, searchSec);
    return panel;
  }

  private renderLocations(query: string): void {
    const q = query.trim().toLowerCase();
    this.locationListEl.innerHTML = '';
    const matches = GLOBAL_LOCATIONS.filter(
      (loc) =>
        !q ||
        loc.name.toLowerCase().includes(q) ||
        loc.country.toLowerCase().includes(q) ||
        loc.region.toLowerCase().includes(q) ||
        loc.continent.toLowerCase().includes(q) ||
        loc.kind.replace(/_/g, ' ').includes(q)
    );

    for (const loc of matches) {
      const btn = document.createElement('button');
      btn.className = 'location-item';
      const left = document.createElement('div');
      const nameDiv = document.createElement('div');
      nameDiv.textContent = loc.name;
      const subDiv = document.createElement('div');
      subDiv.className = 'location-sub';
      subDiv.textContent = `${loc.kind.replace(/_/g, ' ')} · ${loc.country} · ${loc.expectedElevationDesc}`;
      left.append(nameDiv, subDiv);

      const coordTag = document.createElement('span');
      coordTag.className = 'location-sub tabular';
      coordTag.textContent = `${loc.latDeg.toFixed(1)}°, ${loc.lonDeg.toFixed(1)}°`;
      btn.append(left, coordTag);

      btn.addEventListener('click', () => {
        this.latInput.value = loc.latDeg.toFixed(4);
        this.lonInput.value = loc.lonDeg.toFixed(4);
        this.altInput.value = String(loc.viewAltMeters);
        this.actions.onTeleport(
          loc.latDeg,
          loc.lonDeg,
          loc.viewAltMeters,
          this.moveCharCheck.checked && loc.viewAltMeters < 15_000
        );
      });
      this.locationListEl.appendChild(btn);
    }
  }

  private buildMeasureTab(): HTMLDivElement {
    const panel = document.createElement('div');
    panel.style.cssText = 'flex-direction: column; gap: 14px;';

    const sec = document.createElement('div');
    sec.className = 'dev-section';
    const title = document.createElement('h3');
    title.className = 'dev-section-title';
    title.textContent = 'Real-World WGS84 Geodesic Distance Ruler';

    const btnRow = document.createElement('div');
    btnRow.className = 'dev-grid-3';
    const btnA = document.createElement('button');
    btnA.className = 'btn btn-sm';
    btnA.textContent = 'Set Point A';
    btnA.addEventListener('click', () => this.updateMeasureReadout(this.actions.onSetPointA()));
    const btnB = document.createElement('button');
    btnB.className = 'btn btn-sm';
    btnB.textContent = 'Set Point B';
    btnB.addEventListener('click', () => this.updateMeasureReadout(this.actions.onSetPointB()));
    const btnClr = document.createElement('button');
    btnClr.className = 'btn btn-sm';
    btnClr.textContent = 'Clear';
    btnClr.addEventListener('click', () => this.updateMeasureReadout(this.actions.onClearMeasure()));
    btnRow.append(btnA, btnB, btnClr);

    this.measureAEl = this.createMetricRow(sec, 'Point A', 'Not set');
    this.measureBEl = this.createMetricRow(sec, 'Point B', 'Not set');
    this.measureSurfaceEl = this.createMetricRow(sec, 'WGS84 Geodesic Surface', '—');
    this.measureChordEl = this.createMetricRow(sec, '3D ECEF Chord', '—');

    const note = document.createElement('p');
    note.className = 'audit-detail';
    note.textContent =
      'Computes Vincenty ellipsoid distance directly on the 1:1 WGS84 Earth model and draws a 3D great-circle arc across terrain or orbit.';
    sec.prepend(title, btnRow);
    sec.appendChild(note);
    panel.appendChild(sec);
    // Capture actual coordinates, never rounded HUD values.
    panel.appendChild(createRouteParcelMeasurePanel(()=>{const s=this.actions.onSetPointB();this.updateMeasureReadout(s);return s.pointB;}));
    return panel;
  }

  private updateMeasureReadout(state: GeodesicMeasurementState): void {
    this.measureAEl.textContent = state.pointA
      ? `${state.pointA.latDeg.toFixed(4)}°, ${state.pointA.lonDeg.toFixed(4)}°`
      : 'Not set';
    this.measureBEl.textContent = state.pointB
      ? `${state.pointB.latDeg.toFixed(4)}°, ${state.pointB.lonDeg.toFixed(4)}°`
      : 'Not set';
    if (state.surfaceDistanceMeters !== null) {
      const m = state.surfaceDistanceMeters;
      this.measureSurfaceEl.textContent =
        formatDistance(m);
    } else {
      this.measureSurfaceEl.textContent = '—';
    }
    if (state.chordDistanceMeters !== null) {
      const c = state.chordDistanceMeters;
      this.measureChordEl.textContent = formatDistance(c);
    } else {
      this.measureChordEl.textContent = '—';
    }
  }

  private createField(parent: HTMLElement, labelText: string, defaultValue: string): HTMLInputElement {
    const grp = document.createElement('div');
    grp.className = 'field-group';
    const lbl = document.createElement('label');
    lbl.textContent = labelText;
    const input = document.createElement('input');
    input.className = 'ui-input';
    input.value = defaultValue;
    grp.append(lbl, input);
    parent.appendChild(grp);
    return input;
  }

  private createMetricRow(parent: HTMLElement, label: string, initialValue: string): HTMLSpanElement {
    const row = document.createElement('div');
    row.className = 'metric-row';
    const lbl = document.createElement('span');
    lbl.className = 'metric-label';
    lbl.textContent = label;
    const val = document.createElement('span');
    val.className = 'metric-value tabular';
    val.textContent = initialValue;
    row.append(lbl, val);
    parent.appendChild(row);
    return val;
  }

  dispose(): void {
    this.worldBuildTab.dispose();
  }
}

function formatSpeed(ms: number): string {
  return formatMph(ms);
}

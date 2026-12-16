/**
 * v0.1.17-alpha: controls reference includes E physical door interaction, routed by earthSceneScript.ts.
 * HUD owns feedback only; tests/browser/world_route_smoke.py.
 * File: src/ui/hudController.ts — title, HUD and pause presentation.
 * Responsibilities: create shell, controls and live telemetry display; delegate atlas/minimap/dev.
 * Non-responsibilities: physics, world persistence or release deployment.
 * Layer: frontend UI; owns DOM nodes and input presentation; consumes callbacks and telemetry.
 * Depends on: ../releaseVersion.ts, ../world/narcoWorldRepo.ts, ../types.ts, ../geospatial/geospatialPipeline.ts,
 * ./titleSpawnView.ts, ./titleChangelogView.ts, ../releaseNotes.json, ../geospatial/titleDestinationCatalogue.ts (types),
 * R146/R147 title notes: close on mode change; tests/browser/title_changelog_ui.py, tests/browser/title_changelog_hud_wiring.py; r147-release-notes-audit.md.
 * ./devDrawerView.ts, ./fullMapView.ts, ./minimapView.ts, ../planet collision/building contracts.
 * Public surface: HudController, HudCallbacks; UI updates do not mutate physics directly.
 * Units: WGS84 degrees, SI telemetry; customaryUnits.ts formats player display. UI lifecycle follows app mode.
 * Failures: callbacks own action errors; no remote version lookup; baked release identity.
 * R97/R98: expose terrain resident count, capacity, per-frame deferral and logical owned buffer bytes in telemetry;
 * sceneDiagnostics.ts owns measurement; no byte or GPU acceptance claim.
 * R100/R101: title and atlas share one verified destination catalogue; each owns its own UI state.
 * R102: title desktop/XR callbacks share the guarded immutable target contract.
 * Tests: tests/browser/title_destination_ui.py, tests/browser/run_smoke.py, tests/scene-simulation-routing.ts. Knowledge: artifacts/operations.md, CHANGELOG.md.
 * Status: implemented; existing UI decomposition and runtime verification remain open.
 * R108 recovery: JSON telemetry includes chunk_buffers CPU lifecycle counts.
 * R249: title navigation to index.ts exclusive creative branch; pocketStudio.ts owns creative session. See r249-pocket-dimension.md.
 */
import {formatDistance,formatMph} from '../geodesy/customaryUnits.ts';
import {GAME_VERSION} from '../releaseVersion.ts';
import {narcoWorldRepo} from '../world/narcoWorldRepo.ts';
import {TitleSpawnView} from './titleSpawnView.ts';
import {TitleChangelogView} from './titleChangelogView.ts';
import releaseNotes from '../releaseNotes.json';
import {buildTitleDestinationCatalogue,type TitleDestination} from '../geospatial/titleDestinationCatalogue.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {
  AppMode,
  CameraPerspective,
  GeodeticCoord,
  LocationContext,
  MapBasemapStyle,
  PlayerTelemetry,
  StreamingDiagnostics,
  SurfaceCollisionSample,
} from '../types.ts';
import type {BuildingInspectRecord} from '../planet/chunkBuildingDetails.ts';
import type {CollisionStats} from '../planet/worldCollisionSystem.ts';
import {DevDrawerActions, DevDrawerView} from './devDrawerView.ts';
import {FullMapCallbacks, FullMapView} from './fullMapView.ts';
import {MinimapView} from './minimapView.ts';

export interface HudCallbacks {
  onStartWorld: (latDeg: number, lonDeg: number) => void | Promise<void>;
  onResume: () => void;
  onReturnToTitle: () => void;
  onEnterXr: (latDeg:number,lonDeg:number) => void | Promise<void>;
  onTogglePerspective: () => void;
  onSetUtcHours: (hours: number) => void;
  onToggleMute: () => boolean;
  onResetBelize: () => void;
  onToggleDevMode: () => void;
  onToggleFullMap: () => void;
}

/**
 * Full-Viewport Game Shell & Low-Occlusion HUD Controller:
 * - Atmospheric Title Screen with bespoke inline SVG 10-99 wordmark & configurable spawn
 * - Minimal top-left live WGS84 coordinate & biome readout
 * - Single collapsible bottom utility dock (H toggles Cinema/Zen Mode)
 * - Pause / Controls reference modal (Esc)
 * - Integrates the separate F2 Developer Exploration Drawer.
 */
export class HudController {
  readonly devDrawer: DevDrawerView;
  readonly minimap: MinimapView;
  readonly fullMap: FullMapView;
  private readonly root: HTMLElement;
  private readonly destinationCatalogue: readonly TitleDestination[];

  private titleOverlay!: HTMLDivElement;
  private titleSpawn!: TitleSpawnView;
  private titleChangelog!: TitleChangelogView;
  private hudShell!: HTMLDivElement;
  private crosshairEl!: HTMLDivElement;
  private toastEl!: HTMLDivElement;
  private toastTimer = 0;

  private regionEl!: HTMLSpanElement;
  private coordsEl!: HTMLDivElement;
  private dockWrapper!: HTMLDivElement;
  private dockToggleBtn!: HTMLButtonElement;
  private perspectiveBtn!: HTMLButtonElement;
  private timeSlider!: HTMLInputElement;
  private timeReadout!: HTMLSpanElement;
  private muteBtn!: HTMLButtonElement;
  private mapBtn!: HTMLButtonElement;
  private devBtn!: HTMLButtonElement;
  private pauseModal!: HTMLDivElement;

  private dockCollapsed = false;

  constructor(
    root: HTMLElement,
    pipeline: GeospatialPipeline,
    private readonly callbacks: HudCallbacks,
    devActions: DevDrawerActions,
    fullMapCallbacks: FullMapCallbacks,
  ) {
    this.root = root;
    // Both UI surfaces share one offline catalogue with distinct DOM namespaces.
    this.destinationCatalogue=buildTitleDestinationCatalogue(narcoWorldRepo.getNativeDestinationIndex(),'Belize');
    this.devDrawer = new DevDrawerView(devActions);
    this.minimap = new MinimapView(
      pipeline,
      () => this.callbacks.onToggleFullMap(),
      (style: MapBasemapStyle) => this.fullMap.setBasemapStyle(style, false),
    );
    this.fullMap = new FullMapView(pipeline, this.destinationCatalogue, {
      ...fullMapCallbacks,
      onBasemapChange: (style: MapBasemapStyle) => {
        this.minimap.setBasemapStyle(style, false);
        fullMapCallbacks.onBasemapChange?.(style);
      },
    });
    this.buildUi();
  }

  private buildUi(): void {
    this.root.innerHTML = '';

    // 1. Atmospheric Title Screen
    this.titleOverlay = document.createElement('div');
    this.titleOverlay.className = 'title-overlay';

    const titleHeader = document.createElement('div');
    titleHeader.className = 'title-header';
    titleHeader.innerHTML = `
      <div class="title-meta">
        <span>10-99</span>
        <span data-game-version="title">v${GAME_VERSION}</span>
        <span class="hud-sep">·</span>
        <span>Phase 1: Permanent Planet Earth</span>
      </div>
      <div class="title-meta tabular">
        <span>WGS84 1:1</span>
        <span class="hud-sep">·</span>
        <span>12,756.274 km Eq</span>
        <span class="hud-sep">·</span>
        <span>12,713.505 km Pol</span>
      </div>
    `;

    const hero = document.createElement('div');
    hero.className = 'title-hero';
    hero.innerHTML = `
      <svg width="260" height="72" viewBox="0 0 260 72" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="10-99">
        <text x="0" y="54" fill="#F3F5F8" font-family="'Barlow Condensed', sans-serif" font-weight="700" font-size="64" letter-spacing="6">10-99</text>
        <rect x="0" y="66" width="84" height="2.5" fill="#E5A93C" />
        <rect x="92" y="66" width="152" height="1" fill="rgba(255,255,255,0.24)" />
      </svg>
      <p class="title-subtitle">
        An independent, permanent 1:1 WGS84 digital reconstruction of Planet Earth.
        Explore constructed Belize — cities, towns, villages, highways, reefs, and mountains — with zero external runtime requests.
      </p>
    `;

    // Reuse the verified offline index; the title form owns selection, not physical spawning.
    this.titleSpawn = new TitleSpawnView(this.destinationCatalogue,
      (lat,lon)=>this.callbacks.onStartWorld(lat,lon),(lat,lon)=>this.callbacks.onEnterXr(lat,lon),message=>this.showToast(message));
    hero.append(this.titleSpawn.element);
    // The bundled notes view owns modal focus without changing world entry.
    this.titleChangelog = new TitleChangelogView(releaseNotes.releases, GAME_VERSION);
    hero.append(this.titleChangelog.element);
    // R249: navigate to an isolated authoring session; no shared Earth mutations.
    const pocketButton=document.createElement('button');pocketButton.className='btn';
    pocketButton.textContent='Pocket Dimension';pocketButton.type='button';
    pocketButton.onclick=()=>{const url=new URL(location.href);url.searchParams.set('mode','pocket');location.assign(url.href);};
    hero.append(pocketButton);

    const titleFooter = document.createElement('div');
    titleFooter.className = 'title-footer';
    titleFooter.innerHTML = `
      <span>WASD Move · Mouse Look · Shift Sprint · Space Jump · Q Character Flight · V Camera · M Atlas · F2 Dev Mode</span>
      <span>© OpenStreetMap contributors (ODbL) · SRTM/GEBCO DEM</span>
    `;

    this.titleOverlay.append(titleHeader, hero, titleFooter);

    // 2. Playing HUD Shell (Low-Occlusion Perimeter)
    this.hudShell = document.createElement('div');
    this.hudShell.className = 'hud-shell hidden';
    this.hudShell.inert=true;

    const topLeft = document.createElement('div');
    topLeft.className = 'hud-top-left';
    const brandRow = document.createElement('div');
    brandRow.className = 'hud-brand-row';
    const brand = document.createElement('span');
    brand.className = 'hud-brand';
    brand.textContent = '10-99';
    // Keep the baked version visible in gameplay recordings, independent of network state.
    const version = document.createElement('span');
    // Keep the region selector unique for telemetry and browser tests.
    version.className = 'tabular';
    version.dataset.gameVersion = 'hud';
    version.textContent = `v${GAME_VERSION}`;
    this.regionEl = document.createElement('span');
    this.regionEl.className = 'hud-region';
    this.regionEl.textContent = 'Belize City · Urban Coastal';
    brandRow.append(brand, version, this.regionEl);

    this.coordsEl = document.createElement('div');
    this.coordsEl.className = 'hud-coords tabular';
    this.coordsEl.textContent = '17.4956° N · 88.1864° W · 2.0 m ASL';
    topLeft.append(brandRow, this.coordsEl);

    this.crosshairEl = document.createElement('div');
    this.crosshairEl.className = 'hud-crosshair';

    // Collapsible Bottom Control Dock (Cinema Mode on H)
    this.dockWrapper = document.createElement('div');
    this.dockWrapper.className = 'dock-wrapper';

    this.dockToggleBtn = document.createElement('button');
    this.dockToggleBtn.className = 'dock-toggle';
    this.dockToggleBtn.textContent = 'Hide Controls (H)';
    this.dockToggleBtn.addEventListener('click', () => this.toggleDockCollapse());

    const dockBar = document.createElement('div');
    dockBar.className = 'dock-bar';

    this.perspectiveBtn = document.createElement('button');
    this.perspectiveBtn.className = 'btn btn-sm';
    this.perspectiveBtn.textContent = '3rd Person (V)';
    this.perspectiveBtn.addEventListener('click', () =>
      this.callbacks.onTogglePerspective(),
    );

    const timeGroup = document.createElement('div');
    timeGroup.className = 'dock-slider-group';
    const timeLbl = document.createElement('span');
    timeLbl.textContent = 'Solar UTC';
    this.timeSlider = document.createElement('input');
    this.timeSlider.type = 'range';
    this.timeSlider.min = '0';
    this.timeSlider.max = '24';
    this.timeSlider.step = '0.1';
    this.timeSlider.value = '16.2';
    this.timeSlider.addEventListener('input', () => {
      const h = parseFloat(this.timeSlider.value);
      this.timeReadout.textContent = formatUtc(h);
      this.callbacks.onSetUtcHours(h);
    });
    this.timeReadout = document.createElement('span');
    this.timeReadout.className = 'tabular';
    this.timeReadout.textContent = '16:12';
    timeGroup.append(timeLbl, this.timeSlider, this.timeReadout);

    this.muteBtn = document.createElement('button');
    this.muteBtn.className = 'btn btn-sm';
    this.muteBtn.textContent = 'Audio On';
    this.muteBtn.addEventListener('click', () => {
      const muted = this.callbacks.onToggleMute();
      this.muteBtn.textContent = muted ? 'Muted' : 'Audio On';
    });

    const homeBtn = document.createElement('button');
    homeBtn.className = 'btn btn-sm';
    homeBtn.textContent = 'Belize Spawn';
    homeBtn.addEventListener('click', () => this.callbacks.onResetBelize());

    this.mapBtn = document.createElement('button');
    this.mapBtn.className = 'btn btn-sm';
    this.mapBtn.textContent = 'Full Map (M)';
    this.mapBtn.addEventListener('click', () => this.callbacks.onToggleFullMap());

    this.devBtn = document.createElement('button');
    this.devBtn.className = 'btn btn-sm';
    this.devBtn.textContent = 'Dev Mode (F2)';
    this.devBtn.addEventListener('click', () => this.callbacks.onToggleDevMode());

    const div1 = document.createElement('div');
    div1.className = 'dock-divider';
    const div2 = document.createElement('div');
    div2.className = 'dock-divider';

    dockBar.append(
      this.perspectiveBtn,
      div1,
      timeGroup,
      div2,
      this.muteBtn,
      homeBtn,
      this.mapBtn,
      this.devBtn,
    );
    this.dockWrapper.append(this.dockToggleBtn, dockBar);

    this.hudShell.append(
      topLeft,
      this.crosshairEl,
      this.minimap.element,
      this.dockWrapper,
      this.devDrawer.element,
    );

    // 3. Pause & Controls Reference Modal
    this.pauseModal = document.createElement('div');
    this.pauseModal.className = 'pause-modal hidden';
    this.pauseModal.inert=true;
    const pauseCard = document.createElement('div');
    pauseCard.className = 'pause-card';
    pauseCard.innerHTML = `
      <h2 style="margin:0; font-family: var(--font-display); font-size: 28px; letter-spacing: 0.04em;">Paused — Controls</h2>
      <div class="controls-table">
        <span class="key-label">W A S D</span><span>Walk / Swim / Free-Flight Move</span>
        <span class="key-label">Mouse</span><span>Click canvas or drag to look around</span>
        <span class="key-label">Shift</span><span>Sprint / Character Flight Boost / Developer Free-Flight Boost</span>
        <span class="key-label">Space</span><span>Jump / Swim Up / Character Flight Up</span>
        <span class="key-label">Q</span><span>Toggle Character Flight (independent of F2); press again to restore gravity</span>
        <span class="key-label">Ctrl / C</span><span>Crouch / Dive / Character Flight Down</span>
        <span class="key-label">V</span><span>Toggle 3rd-Person / 1st-Person Camera</span>
        <span class="key-label">Scroll Wheel</span><span>Camera Distance / Flight Speed</span>
        <span class="key-label">M</span><span>Open / Close Full-Screen World Map</span>
        <span class="key-label">F2</span><span>Toggle Developer Exploration Mode</span>
        <span class="key-label">E</span><span>Open / Close Nearby Physical Door (step clear of swing)</span>
        <span class="key-label">I</span><span>Toggle Location & Street Details</span>
        <span class="key-label">H</span><span>Hide or Show Bottom Control Dock</span>
      </div>
    `;
    const pauseActions = document.createElement('div');
    pauseActions.className = 'title-actions';
    const resumeBtn = document.createElement('button');
    resumeBtn.className = 'btn btn-primary';
    resumeBtn.textContent = 'Resume Exploration';
    resumeBtn.addEventListener('click', () => this.callbacks.onResume());
    const toTitleBtn = document.createElement('button');
    toTitleBtn.className = 'btn';
    toTitleBtn.textContent = 'Title Screen';
    toTitleBtn.addEventListener('click', () => this.callbacks.onReturnToTitle());
    pauseActions.append(resumeBtn, toTitleBtn);
    pauseCard.appendChild(pauseActions);
    this.pauseModal.appendChild(pauseCard);

    // 4. Non-intrusive Toast Feedback
    this.toastEl = document.createElement('div');
    this.toastEl.className = 'hud-toast';

    this.root.append(
      this.titleOverlay,
      this.hudShell,
      this.fullMap.element,
      this.pauseModal,
      this.toastEl,
    );
  }

  /** External SDK entry uses the same guarded title form as desktop entry. */
  triggerStartFromInputs(): void { void this.titleSpawn.start(); }

  setMode(mode: AppMode): void {
    // Retire the modal before the title becomes inert.
    if (mode !== 'title') this.titleChangelog.close();
    this.titleOverlay.classList.toggle('hidden', mode !== 'title');
    this.hudShell.classList.toggle('hidden', mode === 'title');
    this.pauseModal.classList.toggle('hidden', mode !== 'paused');
    // Opacity alone does not remove invisible buttons from keyboard focus.
    this.titleOverlay.inert=mode!=='title';this.hudShell.inert=mode==='title'||this.fullMap.isOpen();this.pauseModal.inert=mode!=='paused';
    this.hudShell.dataset.appMode=mode;
  }

  toggleDockCollapse(): void {
    this.dockCollapsed = !this.dockCollapsed;
    this.dockWrapper.classList.toggle('collapsed', this.dockCollapsed);
    this.dockToggleBtn.textContent = this.dockCollapsed
      ? 'Show Controls (H)'
      : 'Hide Controls (H)';
  }

  setDevActiveIndicator(active: boolean): void {
    this.devBtn.classList.toggle('btn-active', active);
  }

  setPerspectiveLabel(perspective: CameraPerspective): void {
    this.perspectiveBtn.textContent =
      perspective === 'first-person' ? '1st Person (V)' : '3rd Person (V)';
    this.crosshairEl.classList.toggle('visible', perspective === 'first-person');
  }

  showToast(message: string, durationMs = 2800): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    if (durationMs > 0) {
      this.toastTimer = window.setTimeout(() => {
        this.toastEl.classList.remove('visible');
      }, durationMs);
    }
  }

  toggleLocationInfo(): void {
    this.minimap.toggleLocationInfo();
  }

  setFullMapIndicator(open: boolean): void {
    // A modal atlas owns input; hidden/covered HUD buttons cannot supersede a pending travel.
    this.hudShell.inert=open||this.hudShell.dataset.appMode==='title';
    this.mapBtn.classList.toggle('btn-active', open);
  }

  updateHud(
    activeCoord: GeodeticCoord,
    telemetry: PlayerTelemetry,
    isFreeFlight: boolean,
    utcHours: number,
    diag: StreamingDiagnostics,
    locationCtx?: LocationContext,
    nearestBuilding?: BuildingInspectRecord | null,
    surfaceSample?: SurfaceCollisionSample | null,
    collisionStats?: CollisionStats | null,
  ): void {
    const latDir = activeCoord.latDeg >= 0 ? 'N' : 'S';
    const lonDir = activeCoord.lonDeg >= 0 ? 'E' : 'W';
    // Display customary units without changing SI telemetry or physics.
    const altStr = formatDistance(activeCoord.altMeters);

    const modeLabel = isFreeFlight
      ? activeCoord.altMeters >= 80_000
        ? 'Free-Flight · Space Altitude'
        : 'Free-Flight'
      : telemetry.vehicleMode?'Dump Truck · '+formatMph(telemetry.speedMetersPerSec):`${telemetry.locomotion} · ${formatMph(telemetry.speedMetersPerSec)}`;
    const regimeLabel =
      activeCoord.altMeters >= 100_000
        ? 'Outer Space · Geodetic Altitude'
        : activeCoord.altMeters >= 50_000
          ? 'Mesosphere / Karman Transition'
          : activeCoord.altMeters >= 12_000
            ? 'Stratosphere · Upper Atmosphere'
            : activeCoord.altMeters >= 4_000 && isFreeFlight
              ? 'High Altitude · Troposphere'
              : telemetry.biome.replace(/_/g, ' ');

    if (activeCoord.altMeters >= 80_000) {
      const subPoint = locationCtx?.settlement
        ? `Over ${locationCtx.settlement.country}`
        : 'Planet Earth';
      this.regionEl.textContent = `${subPoint} · ${regimeLabel}`;
    } else if (locationCtx?.activeStreet && locationCtx.settlement && activeCoord.altMeters < 600) {
      this.regionEl.textContent = `${locationCtx.activeStreet} · ${locationCtx.settlement.name} · ${regimeLabel}`;
    } else if (locationCtx?.activeHighway && activeCoord.altMeters < 1_500) {
      const hw = locationCtx.activeHighwayRef
        ? `${locationCtx.activeHighway} (${locationCtx.activeHighwayRef})`
        : locationCtx.activeHighway;
      this.regionEl.textContent = `${hw} · ${regimeLabel}`;
    } else if (locationCtx?.settlement && locationCtx.inSettlementBounds) {
      this.regionEl.textContent = `${locationCtx.settlement.name}, ${locationCtx.settlement.country} · ${regimeLabel}`;
    } else {
      this.regionEl.textContent = `${isFreeFlight ? 'Developer Camera' : 'Character'} · ${regimeLabel}`;
    }

    // Read-only exact telemetry for developer acceptance; compact display remains unchanged.
    this.coordsEl.dataset.telemetry=JSON.stringify({lat:activeCoord.latDeg,lon:activeCoord.lonDeg,alt_m:activeCoord.altMeters,mode:isFreeFlight?'flight':telemetry.vehicleMode?'vehicle':'player',speed_mps:telemetry.speedMetersPerSec,heading_deg:telemetry.headingDeg,locomotion:telemetry.locomotion,flight_distance_m:diag.flightDistanceM,frame_ms:diag.frameMs,max_frame_ms:diag.maxFrameMs,terrain_build_ms:diag.terrainBuildMs,terrain_build_count:diag.terrainBuildCount,terrain_coverage_failures:diag.terrainCoverageFailures,terrain_cache_capacity:diag.terrainCacheCapacity,terrain_admission_denials:diag.terrainAdmissionDenials,terrain_buffer_bytes:diag.terrainBufferBytes,terrain_buffer_capacity_bytes:diag.terrainBufferCapacityBytes,terrain_peak_buffer_bytes:diag.terrainPeakBufferBytes,chunk_buffers:diag.chunkBufferStats,cached_tiles:diag.cachedTiles,active_tiles:diag.activeTiles,origin_shifts:diag.originShifts});
    this.coordsEl.innerHTML = `
      <span>${Math.abs(activeCoord.latDeg).toFixed(4)}° ${latDir}</span>
      <span class="hud-sep">·</span>
      <span>${Math.abs(activeCoord.lonDeg).toFixed(4)}° ${lonDir}</span>
      <span class="hud-sep">·</span>
      <span>${altStr} ASL</span>
      <span class="hud-sep">·</span>
      <span>${modeLabel}</span>
      <span class="hud-sep">·</span>
      <span>${formatUtc(utcHours)} UTC</span>
    `;

    this.timeReadout.textContent = formatUtc(utcHours);
    this.devDrawer.updateLiveMetrics(
      activeCoord,
      telemetry.terrainElevationMeters,
      locationCtx?.provenanceLabel ?? telemetry.provenance,
      diag,
      nearestBuilding,
      surfaceSample,
      collisionStats,
    );
  }

  updateMinimap(
    coord: GeodeticCoord,
    headingDeg: number,
    isFreeFlight: boolean,
    locationCtx: LocationContext | null,
    forceReadout = false,
  ): void {
    this.minimap.update(coord, headingDeg, isFreeFlight, locationCtx, forceReadout);
  }

  invalidateMinimap(): void {
    this.minimap.invalidate();
  }

  dispose(): void {
    this.titleChangelog.dispose();
    this.devDrawer.dispose();
    this.fullMap.dispose();
    this.minimap.dispose();
  }
}

function formatUtc(hours: number): string {
  const h = Math.floor(((hours % 24) + 24) % 24);
  const m = Math.floor((((hours % 1) + 1) % 1) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

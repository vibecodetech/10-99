/**
 * NARCO System B — Circular Internal HUD Minimap & Location Dossier (I)
 *
 * Purpose:
 *   Renders a crisp, circular real-scale minimap powered 100% by NARCO's
 *   internal Layer 2 persistent rasters, Belize spatial chunks, and global
 *   planetary baseline — synced with the Full-Screen NARCO Earth Atlas.
 * Responsibilities:
 *   - Support Heading-Up / North-Up orientation and switchable `Street` /
 *     `Satellite` / `Terrain` internal styles.
 *   - Highlight the player's active persistent Belize street and compute real
 *     coastline proximity.
 *   - Display the toggleable Location Dossier (`I`) with zero external calls.
 * Dependencies:
 *   - `./internalMapRenderer.ts`, `../geospatial/geospatialPipeline.ts`,
 *     `../geospatial/globalLandMask.ts`, `../world/narcoWorldRepo.ts`,
 *     `../types.ts`.
 * Invariants:
 *   - ZERO external map tile requests; never shows HTTP 403 error tiles.
 * Limitations:
 *   - Uses `InternalMapRenderer` shared with `FullMapView` for visual parity.
 */

import {DEFAULT_SPAWN_BELIZE} from '../constants.ts';
import {evaluateLandMask} from '../geospatial/globalLandMask.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {
  GeodeticCoord,
  LocationContext,
  MapBasemapStyle,
} from '../types.ts';
import {narcoHydrology} from '../world/narcoHydrology.ts';
import {narcoWorldRepo} from '../world/narcoWorldRepo.ts';
import {InternalMapRenderer} from './internalMapRenderer.ts';

const DEG_TO_RAD = Math.PI / 180.0;
const METERS_PER_DEG_LAT = 111_132.0;
const ZOOM_PRESETS_M = [
  180, 380, 820, 2_200, 7_500, 26_000, 95_000, 320_000, 1_100_000,
];
const BASEMAP_ORDER: readonly MapBasemapStyle[] = ['street', 'satellite', 'terrain'];
const BASEMAP_SHORT: Record<MapBasemapStyle, string> = {
  street: 'STR',
  satellite: 'SAT',
  terrain: 'TOP',
};
const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

export class MinimapView {
  readonly element: HTMLDivElement;

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly renderer: InternalMapRenderer;

  private readonly placeLabelEl: HTMLSpanElement;
  private readonly infoBtn: HTMLButtonElement;
  private readonly dossierEl: HTMLDivElement;
  private readonly coastValueEl: HTMLSpanElement;
  private readonly scaleValueEl: HTMLSpanElement;
  private readonly modeBtn: HTMLButtonElement;
  private readonly styleBtn: HTMLButtonElement;
  private readonly zoomOutBtn: HTMLButtonElement;
  private readonly zoomInBtn: HTMLButtonElement;

  private basemapStyle: MapBasemapStyle = 'street';
  private zoomIndex = 1;
  private manualZoomOverride = false;
  private headingUp = true;
  private infoOpen = false;
  private lastCoord: GeodeticCoord = {...DEFAULT_SPAWN_BELIZE};
  private lastHeadingDeg = 0;
  private lastFreeFlight = false;
  private lastLocationCtx: LocationContext | null = null;
  private lastReadoutMs = 0;
  private lastDrawLat = NaN;
  private lastDrawLon = NaN;
  private lastDrawHeading = NaN;
  private lastDrawRadius = NaN;
  private lastDrawStyle: MapBasemapStyle = 'street';
  private lastDrawMs = 0;
  private dirty = true;
  private unsubscribeRepo: (() => void) | null = null;

  constructor(
    private readonly pipeline: GeospatialPipeline,
    private readonly onOpenFullMap?: () => void,
    private readonly onBasemapChange?: (style: MapBasemapStyle) => void
  ) {
    this.renderer = new InternalMapRenderer(pipeline);
    this.element = document.createElement('div');
    this.element.className = 'minimap-widget';
    this.element.setAttribute('aria-label', '10-99 persistent street, satellite, and terrain mini-map');

    this.dossierEl = document.createElement('div');
    this.dossierEl.className = 'location-dossier hidden';

    const dialFrame = document.createElement('div');
    dialFrame.className = 'minimap-dial';

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'minimap-canvas';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(184 * dpr);
    this.canvas.height = Math.round(184 * dpr);
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize minimap 2D context');
    this.ctx = ctx;
    this.canvas.title = 'Click to open Full-Screen 10-99 Atlas (M)';
    this.canvas.addEventListener('click', () => this.onOpenFullMap?.());

    this.styleBtn = document.createElement('button');
    this.styleBtn.type = 'button';
    this.styleBtn.className = 'minimap-ctrl minimap-ctrl-style';
    this.styleBtn.textContent = BASEMAP_SHORT[this.basemapStyle];
    this.styleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const next = BASEMAP_ORDER[(BASEMAP_ORDER.indexOf(this.basemapStyle) + 1) % BASEMAP_ORDER.length];
      this.setBasemapStyle(next, true);
    });

    this.modeBtn = document.createElement('button');
    this.modeBtn.type = 'button';
    this.modeBtn.className = 'minimap-ctrl minimap-ctrl-mode';
    this.modeBtn.textContent = 'HDG';
    this.modeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.headingUp = !this.headingUp;
      this.modeBtn.textContent = this.headingUp ? 'HDG' : 'N-UP';
      this.modeBtn.classList.toggle('active', !this.headingUp);
      this.drawFrame();
    });

    const expandBtn = document.createElement('button');
    expandBtn.type = 'button';
    expandBtn.className = 'minimap-ctrl minimap-ctrl-expand';
    expandBtn.textContent = 'MAP';
    expandBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onOpenFullMap?.();
    });

    const zoomCluster = document.createElement('div');
    zoomCluster.className = 'minimap-zoom-cluster';
    this.zoomInBtn = document.createElement('button');
    this.zoomInBtn.type = 'button';
    this.zoomInBtn.className = 'minimap-ctrl';
    this.zoomInBtn.textContent = '+';
    this.zoomInBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.stepZoom(-1);
    });
    this.zoomOutBtn = document.createElement('button');
    this.zoomOutBtn.type = 'button';
    this.zoomOutBtn.className = 'minimap-ctrl';
    this.zoomOutBtn.textContent = '−';
    this.zoomOutBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.stepZoom(1);
    });
    zoomCluster.append(this.zoomInBtn, this.zoomOutBtn);
    dialFrame.append(this.canvas, this.styleBtn, expandBtn, this.modeBtn, zoomCluster);

    const placeStrip = document.createElement('div');
    placeStrip.className = 'minimap-place-strip';
    this.placeLabelEl = document.createElement('span');
    this.placeLabelEl.className = 'minimap-place-label';
    this.placeLabelEl.textContent = 'Belize City · Persistent Layer 2';
    this.infoBtn = document.createElement('button');
    this.infoBtn.type = 'button';
    this.infoBtn.className = 'minimap-info-btn';
    this.infoBtn.textContent = 'Info (I)';
    this.infoBtn.addEventListener('click', () => this.toggleLocationInfo());
    placeStrip.append(this.placeLabelEl, this.infoBtn);

    const metaBar = document.createElement('div');
    metaBar.className = 'minimap-meta tabular';
    this.coastValueEl = document.createElement('span');
    this.coastValueEl.className = 'minimap-coast-readout';
    this.coastValueEl.textContent = 'Coast --';
    const sep = document.createElement('span');
    sep.className = 'hud-sep';
    sep.textContent = '·';
    this.scaleValueEl = document.createElement('span');
    this.scaleValueEl.className = 'minimap-scale-readout';
    this.scaleValueEl.textContent = '380 m';
    metaBar.append(this.coastValueEl, sep, this.scaleValueEl);

    this.element.addEventListener('mousedown', (e) => e.stopPropagation());
    this.element.addEventListener(
      'wheel',
      (e) => {
        e.stopPropagation();
        if (this.dossierEl.contains(e.target as Node)) return;
        e.preventDefault();
        this.stepZoom(e.deltaY > 0 ? 1 : -1);
      },
      {passive: false}
    );

    this.element.append(this.dossierEl, dialFrame, placeStrip, metaBar);
    this.updateZoomButtons();
    this.updateReadouts(ZOOM_PRESETS_M[this.zoomIndex], null);
    this.unsubscribeRepo = narcoWorldRepo.subscribe(() => {
      this.dirty = true;
      this.drawFrame();
    });
  }

  setBasemapStyle(style: MapBasemapStyle, emitCallback = false): void {
    if (this.basemapStyle === style) return;
    this.basemapStyle = style;
    this.styleBtn.textContent = BASEMAP_SHORT[style];
    if (emitCallback) this.onBasemapChange?.(style);
    this.dirty = true;
    this.drawFrame();
  }

  invalidate(): void {
    this.dirty = true;
    this.drawFrame();
  }

  toggleLocationInfo(): void {
    this.infoOpen = !this.infoOpen;
    this.dossierEl.classList.toggle('hidden', !this.infoOpen);
    this.infoBtn.classList.toggle('active', this.infoOpen);
    if (this.infoOpen) this.renderDossier();
  }

  private stepZoom(delta: number): void {
    const next = Math.max(0, Math.min(ZOOM_PRESETS_M.length - 1, this.zoomIndex + delta));
    if (next === this.zoomIndex) return;
    this.zoomIndex = next;
    this.manualZoomOverride = true;
    this.updateZoomButtons();
    this.drawFrame();
  }

  private updateZoomButtons(): void {
    this.zoomInBtn.disabled = this.zoomIndex <= 0;
    this.zoomOutBtn.disabled = this.zoomIndex >= ZOOM_PRESETS_M.length - 1;
  }

  private resolveRadiusMeters(altMeters: number, isFreeFlight: boolean): number {
    if (!this.manualZoomOverride && (isFreeFlight || altMeters > 260)) {
      return Math.min(1_200_000, Math.max(220, altMeters * 0.55));
    }
    return ZOOM_PRESETS_M[this.zoomIndex];
  }

  update(
    coord: GeodeticCoord,
    headingDeg: number,
    isFreeFlight: boolean,
    locationCtx: LocationContext | null,
    forceReadout = false
  ): void {
    this.lastCoord = {...coord};
    this.lastHeadingDeg = headingDeg;
    this.lastFreeFlight = isFreeFlight;
    this.lastLocationCtx = locationCtx;

    const radiusM = this.resolveRadiusMeters(coord.altMeters, isFreeFlight);
    const now = performance.now();
    if (forceReadout || now - this.lastReadoutMs >= 110) {
      this.lastReadoutMs = now;
      this.updateReadouts(radiusM, locationCtx);
      if (this.infoOpen) this.renderDossier();
    }

    const movedM = Number.isNaN(this.lastDrawLat)
      ? Infinity
      : Math.hypot(
          (coord.latDeg - this.lastDrawLat) * METERS_PER_DEG_LAT,
          (coord.lonDeg - this.lastDrawLon) *
            111_320.0 *
            Math.max(0.1, Math.cos(coord.latDeg * DEG_TO_RAD))
        );
    const dHeading = Number.isNaN(this.lastDrawHeading)
      ? Infinity
      : Math.abs(((headingDeg - this.lastDrawHeading + 540) % 360) - 180);
    const radiusChanged =
      Number.isNaN(this.lastDrawRadius) ||
      Math.abs(radiusM - this.lastDrawRadius) > this.lastDrawRadius * 0.01;
    const styleChanged = this.basemapStyle !== this.lastDrawStyle;

    if (
      this.dirty ||
      forceReadout ||
      movedM > 0.6 ||
      dHeading > 1.5 ||
      radiusChanged ||
      styleChanged ||
      now - this.lastDrawMs >= 240
    ) {
      this.drawFrame(radiusM);
    }
  }

  private updateReadouts(radiusM: number, ctx: LocationContext | null): void {
    const altM = this.lastCoord.altMeters;
    const isOrbital = altM >= 80_000;
    this.scaleValueEl.textContent = isOrbital
      ? `LEO ${(altM / 1000).toFixed(0)} km`
      : formatDist(radiusM);

    if (isOrbital) {
      this.coastValueEl.textContent = 'Orbital Subpoint';
      this.placeLabelEl.textContent = ctx?.settlement
        ? `Over ${ctx.settlement.country} · Orbit`
        : 'Planet Earth · Orbital View';
      return;
    }

    const sample = this.pipeline.sampleTerrain(
      this.lastCoord.latDeg,
      this.lastCoord.lonDeg,
      true
    );
    const elev = sample.elevationMeters;
    const coast = narcoHydrology.queryCoastline(
      this.lastCoord.latDeg,
      this.lastCoord.lonDeg
    );

    if (sample.isInlandWaterway) {
      this.coastValueEl.textContent =
        coast && coast.absDistM < 250
          ? `Waterway · Coast ${Math.round(coast.absDistM)} m`
          : 'Inland Canal / Creek';
    } else if (coast) {
      if (coast.signedLandDistM < 0 && elev < 0) {
        this.coastValueEl.textContent = `Offshore ${formatDist(coast.absDistM)}`;
      } else if (coast.absDistM < 120) {
        this.coastValueEl.textContent = `Coast ${Math.round(coast.absDistM)} m`;
      } else {
        this.coastValueEl.textContent = `Land ${Math.max(0, Math.round(elev))} m ASL`;
      }
    } else {
      const mask = evaluateLandMask(this.lastCoord.latDeg, this.lastCoord.lonDeg);
      const approxM = Math.max(5, Math.abs(mask.signedDistDeg) * METERS_PER_DEG_LAT);
      this.coastValueEl.textContent =
        elev < 0 && mask.signedDistDeg < 0
          ? `Offshore ≈${formatDist(approxM)}${mask.distanceCapped?' (capped)':''}`
          : approxM < 120
            ? `Coast ≈${Math.round(approxM)} m`
            : `Land ${Math.max(0, Math.round(elev))} m ASL`;
    }

    if (ctx?.activeStreet && ctx.settlement && altM < 600) {
      this.placeLabelEl.textContent = `${ctx.activeStreet} · ${ctx.settlement.name}`;
    } else if (ctx?.activeStreet && altM < 600) {
      this.placeLabelEl.textContent = ctx.activeStreet;
    } else if (ctx?.settlement) {
      const dir = CARDINALS[Math.round(ctx.bearingToSettlementDeg / 45) % 8];
      this.placeLabelEl.textContent = ctx.inSettlementBounds
        ? `${ctx.settlement.name}, ${ctx.settlement.country}`
        : `${ctx.settlement.name} · ${formatDist(ctx.distanceToSettlementM)} ${dir}`;
    }
  }

  private renderDossier(): void {
    const info = narcoWorldRepo.reverseInspectInternal(
      this.lastCoord.latDeg,
      this.lastCoord.lonDeg
    );
    const elev = this.pipeline.sampleElevation(
      this.lastCoord.latDeg,
      this.lastCoord.lonDeg
    );
    this.dossierEl.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'dossier-header';
    const titleWrap = document.createElement('div');
    const t = document.createElement('div');
    t.className = 'dossier-title';
    t.textContent = info.title;
    const sub = document.createElement('div');
    sub.className = 'dossier-sub';
    sub.textContent = info.subtitle;
    titleWrap.append(t, sub);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'dossier-close';
    close.textContent = '×';
    close.addEventListener('click', () => this.toggleLocationInfo());
    head.append(titleWrap, close);

    const row = document.createElement('div');
    row.className = 'dossier-street-row';
    const k = document.createElement('span');
    k.className = 'dossier-key';
    k.textContent = 'Street';
    const v = document.createElement('span');
    v.className = 'dossier-val';
    v.textContent = info.nearestStreet;
    row.append(k, v);

    const meta = document.createElement('div');
    meta.className = 'dossier-metrics tabular';
    meta.textContent = `Elev ${elev.toFixed(1)} m ASL · ${info.nearestPlace}`;

    const prov = document.createElement('div');
    prov.className = 'dossier-provenance';
    prov.textContent = info.regionStatus;

    this.dossierEl.append(head, row, meta, prov);
  }

  private drawFrame(radiusOverrideM?: number): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const dpr = w / 184;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const mapR = Math.min(cx, cy) - Math.round(w * 0.045);

    const radiusM =
      radiusOverrideM ??
      this.resolveRadiusMeters(this.lastCoord.altMeters, this.lastFreeFlight);
    const cosLat = Math.max(0.1, Math.cos(this.lastCoord.latDeg * DEG_TO_RAD));
    const desiredMPerCssPx = radiusM / (mapR / dpr);
    const zoom = Math.max(
      2.0,
      Math.min(18.0, Math.log2((156543.03392804097 * cosLat) / Math.max(0.2, desiredMPerCssPx)))
    );

    const headingRad = this.lastHeadingDeg * DEG_TO_RAD;
    const mapRotRad = this.headingUp ? -headingRad : 0;

    this.dirty = false;
    this.lastDrawLat = this.lastCoord.latDeg;
    this.lastDrawLon = this.lastCoord.lonDeg;
    this.lastDrawHeading = this.lastHeadingDeg;
    this.lastDrawRadius = radiusM;
    this.lastDrawStyle = this.basemapStyle;
    this.lastDrawMs = performance.now();

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, mapR, 0, Math.PI * 2);
    ctx.clip();

    this.renderer.render({
      ctx,
      width: w,
      height: h,
      dpr,
      centerLat: this.lastCoord.latDeg,
      centerLon: this.lastCoord.lonDeg,
      zoom,
      style: this.basemapStyle,
      rotationRad: mapRotRad,
      layers: {
        highways: true,
        localStreets: true,
        rivers: true,
        borders: true,
        settlements: false,
        pois: false,
        graticule: false,
      },
      activeStreetName: this.lastLocationCtx?.activeStreet ?? null,
      isMinimap: true,
    });

    // Subtle range ring & player chevron
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = Math.max(1, w * 0.003);
    ctx.beginPath();
    ctx.arc(cx, cy, mapR * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    const arrowAngle = this.headingUp ? 0 : headingRad;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(arrowAngle);
    const sz = w * 0.036;
    ctx.beginPath();
    ctx.moveTo(0, -sz * 1.25);
    ctx.lineTo(sz * 0.88, sz * 0.92);
    ctx.lineTo(0, sz * 0.42);
    ctx.lineTo(-sz * 0.88, sz * 0.92);
    ctx.closePath();
    ctx.fillStyle = '#e5a93c';
    ctx.fill();
    ctx.strokeStyle = '#0a0e14';
    ctx.lineWidth = Math.max(1.6, w * 0.0065);
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // Outer instrument bezel + N indicator
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = Math.max(1.5, w * 0.006);
    ctx.beginPath();
    ctx.arc(cx, cy, mapR, 0, Math.PI * 2);
    ctx.stroke();

    const northAng = mapRotRad - Math.PI * 0.5;
    const nx = cx + Math.cos(northAng) * mapR;
    const ny = cy + Math.sin(northAng) * mapR;
    ctx.beginPath();
    ctx.arc(nx, ny, w * 0.04, 0, Math.PI * 2);
    ctx.fillStyle = '#0a0e14';
    ctx.fill();
    ctx.strokeStyle = '#e5a93c';
    ctx.lineWidth = Math.max(1.2, w * 0.005);
    ctx.stroke();
    ctx.fillStyle = '#e5a93c';
    ctx.font = `700 ${Math.round(w * 0.056)}px 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny + 0.5);
  }

  dispose(): void {
    this.unsubscribeRepo?.();
  }
}

function formatDist(meters: number): string {
  if (meters >= 1000) {
    const km = meters / 1000;
    return km >= 100 ? `${Math.round(km)} km` : `${km.toFixed(1)} km`;
  }
  return `${Math.round(meters)} m`;
}

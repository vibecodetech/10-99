/**
 * File: src/ui/devDiagnosticsTab.ts — Developer Diagnostics, 1:1 Scale Inspector & Verification Tabs
 * R97/R98: present resident count/deferrals and logical owned CPU buffer bytes, not process/GPU memory.
 * Layer UI; consumer devDrawerView.ts; source sceneDiagnostics.ts via types.ts.
 * Tests scene-simulation-routing.ts; knowledge hierarchical-world-streaming.md; CHANGELOG R97.
 *
 * Purpose:
 *   Builds and updates the Diagnostics (streaming metrics, 1:1 Building &
 *   Scale Inspector, wireframe/LOD heat, geospatial dataset licenses) and
 *   Verify (live numerical acceptance suite) panels for the F2 Developer Drawer.
 * Responsibilities:
 *   - Maintain real-time telemetry DOM elements for FPS, memory, tiles, LOD,
 *     floating-origin shifts, and Layer 2 data mode.
 *   - Display live 1:1 physical building measurements (name, semantic type,
 *     width × depth × height, footprint area, floor count, door height, provenance, and scale
 *     using customaryUnits.ts; underlying telemetry stays SI.
 *     ratio against the 1.80 m human character) for the nearest structure.
 *   - Execute and render PASS / FAIL / NOT VERIFIED verification checks.
 * Dependencies:
 *   - `../constants.ts`, `../types.ts`, `../planet/chunkBuildingDetails.ts`.
 * Invariants:
 *   - Pure DOM presentation; zero external network requests.
 * Horizontal contact evidence is historical, not nearest-building identity or current blockage.
 * Floor inspector reports emitted vs represented storeys; not owner accessibility acceptance.
 * Issue #1; tests building-two-storeys.ts; CHANGELOG.md v0.1.22-alpha.
 * Unreleased engineering diagnostics; tests/horizontal-contact-evidence.ts.
 * R67 displays native patch review status from LocalEnvironment through StreamingDiagnostics;
 * explicitly not installed in live terrain. Tests player-terrain-patch-review.ts.
 * Limitations:
 *   - Updated only when the developer drawer is open.
 * R108 recovery: reports unique chunk CPU buffer bytes, not GPU allocation.
 * R213 candidate delegates native defect JSON capture/export to
 * terrainDefectReportPanel.ts; no world editing or admin authority.
 * Tests terrain-defect-report.ts; KB terrain-admin-workflow.md.
 */

import {TerrainDefectReportPanel} from './terrainDefectReportPanel.ts';
import {formatDistance,formatFeet,formatArea} from '../geodesy/customaryUnits.ts';
import {CHARACTER_CONSTANTS, GEOSPATIAL_DATASETS} from '../constants.ts';
import type {BuildingInspectRecord} from '../planet/chunkBuildingDetails.ts';
import type {CollisionStats} from '../planet/worldCollisionSystem.ts';
import type {
  GeodeticCoord,
  StreamingDiagnostics,
  SurfaceCollisionSample,
  VerificationResult,
} from '../types.ts';

export interface DevDiagnosticsCallbacks {
  onToggleWireframe: (enabled: boolean) => void;
  onToggleLodHeat: (enabled: boolean) => void;
  onToggleCollisionOverlay: (enabled: boolean) => void;
  onToggleTopologyOverlay: (enabled: boolean) => void;
  onToggleRoadWireframe: (enabled: boolean) => void;
  onToggleWaterwayOverlay: (enabled: boolean) => void;
  onRunVerification: () => VerificationResult[];
}

export class DevDiagnosticsPanel {
  readonly diagnosticsElement: HTMLDivElement;
  readonly verifyElement: HTMLDivElement;
  private readonly terrainReporter=new TerrainDefectReportPanel();

  private diagFpsEl!: HTMLSpanElement;
  private diagMemEl!: HTMLSpanElement;
  private diagFrameEl!: HTMLSpanElement;
  private diagCoverageEl!: HTMLSpanElement;
  private diagNativeTerrainReviewEl!: HTMLSpanElement;
  private diagBuildEl!: HTMLSpanElement;
  private diagFlightDistanceEl!: HTMLSpanElement;
  private diagTilesEl!: HTMLSpanElement;
  private diagCacheEl!: HTMLSpanElement;
  private diagLodEl!: HTMLSpanElement;
  private diagTrisEl!: HTMLSpanElement;
  private diagOriginEl!: HTMLSpanElement;
  private diagElevEl!: HTMLSpanElement;
  private diagSettlementEl!: HTMLSpanElement;
  private diagProvEl!: HTMLSpanElement;

  private surfKindEl!: HTMLSpanElement;
  private surfRoadEl!: HTMLSpanElement;
  private surfWidthEl!: HTMLSpanElement;
  private surfElevEl!: HTMLSpanElement;
  private surfStatusEl!: HTMLSpanElement;
  private surfCountsEl!: HTMLSpanElement;
  private contactEl!: HTMLSpanElement;

  private bldNameEl!: HTMLSpanElement;
  private bldKindEl!: HTMLSpanElement;
  private bldDimsEl!: HTMLSpanElement;
  private bldFloorsEl!: HTMLSpanElement;
  private bldDoorEl!: HTMLSpanElement;
  private bldAslEl!: HTMLSpanElement;
  private bldRatioEl!: HTMLSpanElement;
  private bldProvEl!: HTMLSpanElement;

  private auditListEl!: HTMLDivElement;

  constructor(private readonly callbacks: DevDiagnosticsCallbacks) {
    this.diagnosticsElement = this.buildDiagnosticsTab();
    this.verifyElement = this.buildVerifyTab();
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
    // Report-only capture shares the exact diagnostic focus, never an edit.
    this.terrainReporter.observe(coord,terrainElevMeters,provenance,surfaceSample,nearestBuilding?.id);
    const contact=collisionStats?.lastContact;
    this.contactEl.textContent=contact
      ? contact.kind+' · '+contact.source+' · chunk '+contact.chunkId+' · '+contact.lat.toFixed(8)+','+contact.lon.toFixed(8)+' · foot '+contact.altM.toFixed(3)+' m · collider '+contact.baseM.toFixed(3)+'–'+contact.topM.toFixed(3)+' m ASL'
      : 'No resolved contact recorded';
    this.diagFpsEl.textContent = `${Math.round(diag.fps)} fps · ${(diag.droppedSimulationSeconds ?? 0).toFixed(2)} s overload time discarded`;
    // CPU timing and structural frontier checks do not assert GPU visual parity.
    this.diagFrameEl.textContent=diag.frameMs===undefined?'N/A':diag.frameMs.toFixed(1)+' ms · session max '+(diag.maxFrameMs??0).toFixed(1)+' ms';
    this.diagCoverageEl.textContent=diag.terrainCoverageFailures===undefined?'N/A':diag.terrainCoverageFailures+' structural frontier failures';
    this.diagNativeTerrainReviewEl.textContent=diag.nativeTerrainReview??'Disabled (research only)';
    this.diagBuildEl.textContent=diag.terrainBuildMs===undefined?'N/A':diag.terrainBuildMs.toFixed(1)+' ms · '+(diag.terrainBuildCount??0)+' tiles built';
    this.diagFlightDistanceEl.textContent=diag.flightDistanceM===undefined?'—':formatDistance(diag.flightDistanceM)+' integrated';
    this.diagMemEl.textContent =
      diag.memoryMb !== null ? `${diag.memoryMb.toFixed(1)} MB` : 'N/A';
    this.diagTilesEl.textContent = `${diag.activeTiles} active / ${diag.queuedBuilds} queued`;
    // Report logical CPU backing allocations separately from process RAM/GPU memory.
    this.diagCacheEl.textContent = diag.terrainCacheCapacity===undefined?`${diag.cachedTiles} tiles`:
      `${diag.cachedTiles}/${diag.terrainCacheCapacity} tiles · ${diag.terrainAdmissionDenials??0} deferred this frame`+
      (diag.terrainBufferBytes===undefined?'':` · ${(diag.terrainBufferBytes/1048576).toFixed(2)}/${((diag.terrainBufferCapacityBytes??0)/1048576).toFixed(2)} MiB buffers`)+
      (diag.chunkBufferStats?` · chunk CPU ${(diag.chunkBufferStats.uniqueBytes/1048576).toFixed(2)} MiB`:'');
    this.diagLodEl.textContent = `LOD ${diag.maxLodLevel}`;
    this.diagTrisEl.textContent = `${(diag.visibleTriangles / 1000).toFixed(1)}k`;
    this.diagOriginEl.textContent = `${diag.originShifts} shifts`;
    this.diagElevEl.textContent = `${terrainElevMeters.toFixed(2)} m ASL (Cam ${Math.round(coord.altMeters)} m)`;
    this.diagSettlementEl.textContent = diag.activeSettlementName
      ? `${diag.activeSettlementName} (${diag.americasAtlasCount} indexed)`
      : `Settlement unresolved (${diag.americasAtlasCount} indexed)`;
    this.diagProvEl.textContent = `${provenance} · Layer 2 Independent`;

    if (surfaceSample) {
      this.surfKindEl.textContent = surfaceSample.surfaceKind.toUpperCase();
      this.surfRoadEl.textContent = surfaceSample.roadName ?? 'Ground / Terrain';
      this.surfWidthEl.textContent =
        surfaceSample.roadWidthM !== null
          ? formatFeet(surfaceSample.roadWidthM)
          : '—';
      this.surfElevEl.textContent = `Support ${surfaceSample.elevM.toFixed(2)} m · run Verify for mesh probe`;
      this.surfStatusEl.textContent = surfaceSample.hasCollider
        ? 'Collider present · parity unverified' : 'Terrain sample';
      this.surfStatusEl.style.color = '#e5a93c';
    } else {
      this.surfKindEl.textContent = '—';
      this.surfRoadEl.textContent = '—';
      this.surfWidthEl.textContent = '—';
      this.surfElevEl.textContent = '—';
      this.surfStatusEl.textContent = '—';
    }

    if (collisionStats) {
      this.surfCountsEl.textContent =
        `${collisionStats.stripCount} strips · ${collisionStats.diskCount} disks · ${collisionStats.buildingCount} bldgs · ${collisionStats.barrierCount} rails · ${collisionStats.culvertCount} culverts`;
    } else {
      this.surfCountsEl.textContent = '—';
    }

    if (nearestBuilding) {
      const distStr =
        nearestBuilding.distanceM !== undefined
          ? ` (${nearestBuilding.distanceM.toFixed(1)} m away)`
          : '';
      this.bldNameEl.textContent = `${nearestBuilding.name}${distStr}`;
      this.bldKindEl.textContent = `${nearestBuilding.semanticKind} (OSM: ${nearestBuilding.osmKind})`;
      this.bldDimsEl.textContent = [nearestBuilding.widthM,nearestBuilding.depthM,nearestBuilding.heightM].map(formatFeet).join(' × ')+(nearestBuilding.footprintAreaM2===undefined?'':' · footprint '+formatArea(nearestBuilding.footprintAreaM2));
      this.bldFloorsEl.textContent = `${nearestBuilding.constructedLevels??0}/${nearestBuilding.levels} constructed · ${formatFeet(nearestBuilding.floorHeightM)} nominal/fl`;
      this.bldDoorEl.textContent = `${formatFeet(nearestBuilding.doorHeightM)} (Player ${formatFeet(CHARACTER_CONSTANTS.heightMeters)})`;
      this.bldAslEl.textContent = `Base ${nearestBuilding.baseElevM.toFixed(2)} m · Roof ${nearestBuilding.roofElevM.toFixed(2)} m`;
      this.bldRatioEl.textContent = `${(nearestBuilding.heightM / CHARACTER_CONSTANTS.heightMeters).toFixed(2)}× human height (1:1)`;
      this.bldProvEl.textContent = nearestBuilding.provenance;
    } else {
      this.bldNameEl.textContent = 'No Layer 2 structure within 85 m';
      this.bldKindEl.textContent = '—';
      this.bldDimsEl.textContent = '—';
      this.bldFloorsEl.textContent = '—';
      this.bldDoorEl.textContent = '—';
      this.bldAslEl.textContent = '—';
      this.bldRatioEl.textContent = '—';
      this.bldProvEl.textContent = '—';
    }
  }

  renderVerificationResults(results: VerificationResult[]): void {
    this.auditListEl.innerHTML = '';
    for (const res of results) {
      const item = document.createElement('div');
      item.className = 'audit-item';
      const head = document.createElement('div');
      head.className = 'audit-head';
      const titleSpan = document.createElement('span');
      titleSpan.textContent = res.title;
      const statusSpan = document.createElement('span');
      statusSpan.className = `tabular status-${res.status}`;
      statusSpan.textContent = res.status.replace('_', ' ');
      head.append(titleSpan, statusSpan);

      const detail = document.createElement('div');
      detail.className = 'audit-detail tabular';
      detail.textContent = `Measured: ${res.measured} | Target: ${res.expected}`;
      item.append(head, detail);
      this.auditListEl.appendChild(item);
    }
  }

  private buildDiagnosticsTab(): HTMLDivElement {
    const panel = document.createElement('div');
    panel.style.cssText = 'flex-direction: column; gap: 14px;';

    const perfSec = document.createElement('div');
    perfSec.className = 'dev-section';
    perfSec.appendChild(this.makeTitle('Streaming, Precision & Performance'));
    this.diagFpsEl = this.createMetricRow(perfSec, 'Frame Rate', '60 fps');
    this.diagFrameEl=this.createMetricRow(perfSec,'Frame Time','N/A');
    this.diagCoverageEl=this.createMetricRow(perfSec,'Terrain Frontier','N/A');
    this.diagBuildEl=this.createMetricRow(perfSec,'Terrain CPU Build','N/A');
    this.diagNativeTerrainReviewEl=this.createMetricRow(perfSec,'Native terrain review','Disabled (research only)');
    this.diagFlightDistanceEl=this.createMetricRow(perfSec,'Flight Distance','—');
    this.diagMemEl = this.createMetricRow(perfSec, 'JS Heap Memory', 'N/A');
    this.diagTilesEl = this.createMetricRow(perfSec, 'Terrain Tiles', '0');
    this.diagCacheEl = this.createMetricRow(perfSec, 'Tile Cache', '0');
    this.diagLodEl = this.createMetricRow(perfSec, 'Deepest Active LOD', 'LOD 0');
    this.diagTrisEl = this.createMetricRow(perfSec, 'Streamed Triangles', '0');
    this.diagOriginEl = this.createMetricRow(perfSec, 'Floating Origin', '0 shifts');
    this.diagElevEl = this.createMetricRow(perfSec, 'Terrain Elevation', '0 m');
    this.diagSettlementEl = this.createMetricRow(perfSec, 'Active Settlement', 'Belize City');
    this.diagProvEl = this.createMetricRow(perfSec, 'Data Mode', '10-99 Layer 2 Persistent');

    const surfSec = document.createElement('div');
    surfSec.className = 'dev-section';
    surfSec.appendChild(this.makeTitle('Road Surface & Physical Collision Inspector'));
    this.surfKindEl = this.createMetricRow(surfSec, 'Active Surface', '—');
    this.surfRoadEl = this.createMetricRow(surfSec, 'Road / Structure', '—');
    this.surfWidthEl = this.createMetricRow(surfSec, 'Surface Width', '—');
    this.surfElevEl = this.createMetricRow(surfSec, 'Vis / Col Elev', '—');
    this.surfStatusEl = this.createMetricRow(surfSec, 'Collider Sync', '—');
    this.surfCountsEl = this.createMetricRow(surfSec, 'Active Colliders', '—');
    this.contactEl = this.createMetricRow(surfSec, 'Last Resolved Contact (historical)', '—');

    const bldSec = document.createElement('div');
    bldSec.className = 'dev-section';
    bldSec.appendChild(this.makeTitle('1:1 Building & Physical Scale Inspector'));
    this.bldNameEl = this.createMetricRow(bldSec, 'Nearest Building', '—');
    this.bldKindEl = this.createMetricRow(bldSec, 'Semantic Class', '—');
    this.bldDimsEl = this.createMetricRow(bldSec, 'W × D × H / footprint', '—');
    this.bldFloorsEl = this.createMetricRow(bldSec, 'Floors built / represented', '—');
    this.bldDoorEl = this.createMetricRow(bldSec, 'Door Clearance', '—');
    this.bldAslEl = this.createMetricRow(bldSec, 'Base / Roof ASL', '—');
    this.bldRatioEl = this.createMetricRow(bldSec, 'Scale Ratio', '—');
    this.bldProvEl = this.createMetricRow(bldSec, 'Provenance', '—');

    const vizSec = document.createElement('div');
    vizSec.className = 'dev-section';
    vizSec.appendChild(this.makeTitle('Infrastructure & Terrain Diagnostics'));
    vizSec.appendChild(
      this.createToggle('Physical Collision & Railing Overlay', false, (v) =>
        this.callbacks.onToggleCollisionOverlay(v)
      )
    );
    vizSec.appendChild(
      this.createToggle('Road Topology & Roundabout Rings', false, (v) =>
        this.callbacks.onToggleTopologyOverlay(v)
      )
    );
    vizSec.appendChild(
      this.createToggle('Road & Sidewalk Wireframe', false, (v) =>
        this.callbacks.onToggleRoadWireframe(v)
      )
    );
    vizSec.appendChild(
      this.createToggle('Canal & Waterway Boundaries', false, (v) =>
        this.callbacks.onToggleWaterwayOverlay(v)
      )
    );
    vizSec.appendChild(
      this.createToggle('Active Terrain Tile Wireframe', false, (v) =>
        this.callbacks.onToggleWireframe(v)
      )
    );
    vizSec.appendChild(
      this.createToggle('LOD Level Color Overlay', false, (v) =>
        this.callbacks.onToggleLodHeat(v)
      )
    );

    const note = document.createElement('p');
    note.className = 'audit-detail';
    note.textContent =
      '10-99 Permanent World Repository active: zero runtime calls to external geographical services. All Belize chunks, binary DEM grids, coastlines, and baked rasters stream exclusively from Layer 2 storage.';
    vizSec.appendChild(note);

    const dsSec = document.createElement('div');
    dsSec.className = 'dev-section';
    dsSec.appendChild(this.makeTitle('Geospatial Dataset Licensing & Attribution'));
    for (const ds of GEOSPATIAL_DATASETS) {
      const card = document.createElement('div');
      card.className = 'audit-item';
      const head = document.createElement('div');
      head.className = 'audit-head';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = ds.name;
      head.appendChild(nameSpan);
      const det = document.createElement('div');
      det.className = 'audit-detail';
      det.textContent = `${ds.license} · ${ds.resolutionDesc}`;
      card.append(head, det);
      dsSec.appendChild(card);
    }

    panel.append(this.terrainReporter.element, perfSec, surfSec, bldSec, vizSec, dsSec);
    return panel;
  }

  private buildVerifyTab(): HTMLDivElement {
    const panel = document.createElement('div');
    panel.style.cssText = 'flex-direction: column; gap: 12px;';

    const runBtn = document.createElement('button');
    runBtn.className = 'btn btn-primary';
    runBtn.style.height = '38px';
    runBtn.textContent = 'Run Live In-Engine Verification Suite';
    runBtn.addEventListener('click', () => {
      const results = this.callbacks.onRunVerification();
      this.renderVerificationResults(results);
    });

    this.auditListEl = document.createElement('div');
    this.auditListEl.style.cssText = 'display: flex; flex-direction: column; gap: 8px;';
    const hint = document.createElement('p');
    hint.className = 'audit-detail';
    hint.textContent =
      'Executes real numerical checks on WGS84 dimensions, Vincenty distances, elevation anchors, floating-origin stability, radial gravity, zero external geographical requests, and 10-99 Layer 2 Belize persistence.';
    this.auditListEl.appendChild(hint);

    panel.append(runBtn, this.auditListEl);
    return panel;
  }

  private makeTitle(text: string): HTMLHeadingElement {
    const h = document.createElement('h3');
    h.className = 'dev-section-title';
    h.textContent = text;
    return h;
  }

  private createMetricRow(
    parent: HTMLElement,
    label: string,
    initialValue: string
  ): HTMLSpanElement {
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

  private createToggle(
    label: string,
    initial: boolean,
    onChange: (checked: boolean) => void
  ): HTMLLabelElement {
    const row = document.createElement('label');
    row.className = 'toggle-row';
    const span = document.createElement('span');
    span.textContent = label;
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = initial;
    input.addEventListener('change', () => onChange(input.checked));
    row.append(span, input);
    return row;
  }
}

/**
 * File: src/ui/worldBuildTab.ts — Developer World Build & Persistence Audit Tab
 * R97/R99: sampled read, optional inspection and mirror work counts (not bytes).
 * Consumers: devDrawerView.ts; layer UI diagnostic presentation only.
 * Depends on world/narcoWorldRepo.ts getStorageStats; tests/world-streaming-leases.ts
 * and tests/deferred-chunk-mirror.ts cover admission; browser rendering unverified.
 * Knowledge hierarchical-world-streaming.md, persistence.md; CHANGELOG R97.
 *
 * Purpose:
 *   Provides a live diagnostic UI inside the F2 Developer Drawer inspecting
 *   NARCO's Layer 2 Persistent World Registry, 8-Stage Maturity Milestones,
 *   Layer 3 RAM working-cache state, IndexedDB storage footprint, and the
 *   Runtime External Geographical Network Guard.
 * Responsibilities:
 *   - Render all 17 Region Registry metadata fields for constructed Belize.
 *   - Display live External Geographical Requests count (`0 — INDEPENDENT`).
 *   - Provide actions to validate Layer 2 integrity, hydrate all Belize chunks
 *     into browser IndexedDB, flush Layer 3 RAM without touching Layer 2, and
 *     toggle External Provider Outage / Block Mode.
 * Dependencies:
 *   - `../world/narcoWorldRepo.ts`, `../world/runtimeNetworkGuard.ts`,
 *     `../world/worldRegistryTypes.ts`.
 * Invariants:
 *   - Triggers zero external geographical requests.
 *   - Flushing Layer 3 RAM never deletes or invalidates Layer 2 storage.
 * Limitations:
 *   - Read-only inspection of Layer 2 packages built by System A.
 */

import {narcoWorldRepo} from '../world/narcoWorldRepo.ts';
import {runtimeNetworkGuard} from '../world/runtimeNetworkGuard.ts';
import type {RegionMaturityMilestones} from '../world/worldRegistryTypes.ts';

export interface WorldBuildTabCallbacks {
  onFlushRamCache: () => number;
  onStatusToast?: (msg: string) => void;
}

const STAGE_LABELS: Array<[keyof RegionMaturityMilestones, string]> = [
  ['stage1_planetaryFoundation', '1. Planetary Foundation (WGS84 1:1)'],
  ['stage2_elevationAndTerrain', '2. Elevation & Persistent Binary DEM'],
  ['stage3_bathymetryAndOceans', '3. Bathymetry & 3D Oceans'],
  ['stage4_coastlinesHydrologyLandcover', '4. Coastlines, Hydrology & Landcover'],
  ['stage5_roadsSettlementsInfrastructure', '5. Roads, Bridges & Settlements'],
  ['stage6_buildingsEnvironmentalAssets', '6. 3D Buildings & Baked Rasters'],
  ['stage7_regionalPhotorealisticRefinement', '7. Regional Photogrammetry / LiDAR'],
  ['stage8_liveGameplaySimulationReady', '8. Live Gameplay Simulation Ready'],
];

export class WorldBuildTab {
  readonly element: HTMLDivElement;

  private netAttemptsEl!: HTMLSpanElement;
  private netSameOriginEl!: HTMLSpanElement;
  private netModeEl!: HTMLSpanElement;
  private blockToggle!: HTMLInputElement;

  private ramActiveEl!: HTMLSpanElement;
  private ramInactiveEl!: HTMLSpanElement;
  private ramUnloadedEl!: HTMLSpanElement;
  private chunkWorkEl!:HTMLSpanElement;
  private packWorkEl!:HTMLSpanElement;
  private mirrorWorkEl!:HTMLSpanElement;
  private inspectionWorkEl!:HTMLSpanElement;
  private idbChunksEl!: HTMLSpanElement;
  private idbBytesEl!: HTMLSpanElement;
  private idbOverlaysEl!: HTMLSpanElement;

  private registryBodyEl!: HTMLDivElement;
  private maturityListEl!: HTMLDivElement;
  private actionStatusEl!: HTMLDivElement;

  private unsubRepo: (() => void) | null = null;
  private unsubNet: (() => void) | null = null;
  private refreshBusy = false;

  constructor(private readonly callbacks: WorldBuildTabCallbacks) {
    this.element = document.createElement('div');
    this.element.style.cssText = 'flex-direction: column; gap: 12px;';
    this.buildDom();
    this.unsubRepo = narcoWorldRepo.subscribe(() => void this.refresh());
    this.unsubNet = runtimeNetworkGuard.subscribe(() => this.refreshNetworkOnly());
    void this.refresh();
  }

  private buildDom(): void {
    // 1. Runtime Independence Guard Section
    const guardSec = document.createElement('div');
    guardSec.className = 'dev-section';
    guardSec.appendChild(this.makeSectionTitle('Runtime Independence Network Guard'));
    this.netAttemptsEl = this.makeMetricRow(guardSec, 'External Geo Requests', '0 — INDEPENDENT');
    this.netSameOriginEl = this.makeMetricRow(guardSec, 'Internal 10-99 Loads', '0');
    this.netModeEl = this.makeMetricRow(guardSec, 'Guard Enforcement', 'ACTIVE (BLOCKING)');

    const blockRow = document.createElement('label');
    blockRow.className = 'toggle-row';
    const blockLbl = document.createElement('span');
    blockLbl.textContent = 'Outage Simulation: Block External Geo Hosts';
    this.blockToggle = document.createElement('input');
    this.blockToggle.type = 'checkbox';
    this.blockToggle.checked = runtimeNetworkGuard.getStats().blockExternalGeoHosts;
    this.blockToggle.addEventListener('change', () => {
      runtimeNetworkGuard.setBlockExternalGeoHosts(this.blockToggle.checked);
      this.refreshNetworkOnly();
    });
    blockRow.append(blockLbl, this.blockToggle);
    guardSec.appendChild(blockRow);

    // 2. Layer 2 vs Layer 3 Storage State
    const memSec = document.createElement('div');
    memSec.className = 'dev-section';
    memSec.appendChild(this.makeSectionTitle('Layer 2 Persistent vs. Layer 3 RAM State'));
    this.ramActiveEl = this.makeMetricRow(memSec, 'Layer 3 RAM ACTIVE', '0');
    this.ramInactiveEl = this.makeMetricRow(memSec, 'Layer 3 RAM INACTIVE', '0');
    this.ramUnloadedEl = this.makeMetricRow(memSec, 'Layer 2 UNLOADED', '0');
    this.chunkWorkEl=this.makeMetricRow(memSec,'Chunk work (last sample)','—');
    this.packWorkEl=this.makeMetricRow(memSec,'Pack work (last sample)','—');
    this.mirrorWorkEl=this.makeMetricRow(memSec,'Optional mirror work (last sample)','—');
    this.inspectionWorkEl=this.makeMetricRow(memSec,'Map prefetch (last sample)','—');
    this.idbChunksEl = this.makeMetricRow(memSec, 'IndexedDB Baseline Chunks', '0');
    this.idbBytesEl = this.makeMetricRow(memSec, 'IndexedDB Persisted Size', '0 KB');
    this.idbOverlaysEl = this.makeMetricRow(memSec, 'Isolated Gameplay Overlays', '0');

    const btnGrid = document.createElement('div');
    btnGrid.style.cssText = 'display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 6px;';

    const validateBtn = document.createElement('button');
    validateBtn.className = 'btn btn-sm';
    validateBtn.textContent = 'Validate Integrity';
    validateBtn.addEventListener('click', () => void this.handleValidate());

    const flushBtn = document.createElement('button');
    flushBtn.className = 'btn btn-sm';
    flushBtn.textContent = 'Flush Layer 3 RAM';
    flushBtn.addEventListener('click', () => void this.handleFlushRam());

    const hydrateBtn = document.createElement('button');
    hydrateBtn.className = 'btn btn-primary btn-sm';
    hydrateBtn.style.gridColumn = 'span 2';
    hydrateBtn.textContent = 'Hydrate Belize Chunks to IndexedDB';
    hydrateBtn.addEventListener('click', () => void this.handleHydrate(hydrateBtn));

    btnGrid.append(validateBtn, flushBtn, hydrateBtn);

    this.actionStatusEl = document.createElement('div');
    this.actionStatusEl.className = 'audit-detail';
    this.actionStatusEl.textContent =
      'Layer 2 packages live in same-origin /narco-world/ and IndexedDB narco_world_repo_v1.';
    memSec.append(btnGrid, this.actionStatusEl);

    // 3. 17-Field Belize Region Registry
    const regSec = document.createElement('div');
    regSec.className = 'dev-section';
    regSec.appendChild(this.makeSectionTitle('Belize Layer 2 Registry (17-Field Manifest)'));
    this.registryBodyEl = document.createElement('div');
    this.registryBodyEl.style.cssText = 'display: flex; flex-direction: column; gap: 4px;';
    regSec.appendChild(this.registryBodyEl);

    // 4. 8-Stage Maturity Milestones
    const matSec = document.createElement('div');
    matSec.className = 'dev-section';
    matSec.appendChild(this.makeSectionTitle('8-Stage World Maturity Checklist'));
    this.maturityListEl = document.createElement('div');
    this.maturityListEl.style.cssText = 'display: flex; flex-direction: column; gap: 4px;';
    matSec.appendChild(this.maturityListEl);

    this.element.append(guardSec, memSec, regSec, matSec);
  }

  private refreshNetworkOnly(): void {
    const net = runtimeNetworkGuard.getStats();
    this.netAttemptsEl.textContent =
      net.externalGeoAttempts === 0
        ? '0 — INDEPENDENT'
        : `${net.externalGeoAttempts} (${net.externalGeoBlocked} blocked)`;
    this.netAttemptsEl.style.color = net.externalGeoAttempts === 0 ? '#3ddc84' : '#f25f5c';
    this.netSameOriginEl.textContent = `${net.sameOriginNarcoLoads} same-origin`;
    this.netModeEl.textContent = net.blockExternalGeoHosts
      ? 'BLOCKING EXTERNAL GEO'
      : 'AUDIT ONLY';
    this.blockToggle.checked = net.blockExternalGeoHosts;
  }

  async refresh(): Promise<void> {
    this.refreshNetworkOnly();
    if (this.refreshBusy) return;
    this.refreshBusy = true;
    try {
      const stats = await narcoWorldRepo.getStorageStats();
      this.ramActiveEl.textContent = String(stats.ramCounts.ACTIVE);
      this.ramInactiveEl.textContent = String(stats.ramCounts.INACTIVE);
      this.ramUnloadedEl.textContent = String(stats.ramCounts.UNLOADED);
      // These snapshots include abandoned in-flight generations until settlement.
      this.chunkWorkEl.textContent=`${stats.chunkWork.outstanding}/${stats.chunkWork.capacity} · peak ${stats.chunkWork.peakOutstanding} · denied ${stats.chunkWork.denied}`;
      this.packWorkEl.textContent=`${stats.packWork.outstanding}/${stats.packWork.capacity} · peak ${stats.packWork.peakOutstanding} · denied ${stats.packWork.denied}`;
      this.mirrorWorkEl.textContent=`${stats.mirrorWork.outstanding}/${stats.mirrorWork.capacity} · peak ${stats.mirrorWork.peakOutstanding} · denied ${stats.mirrorWork.denied}`;
      this.inspectionWorkEl.textContent=`${stats.inspectionWork.outstanding}/${stats.inspectionWork.capacity} · peak ${stats.inspectionWork.peakOutstanding} · denied ${stats.inspectionWork.denied} · headroom ${stats.inspectionWork.headroomDeferred} · residency ${stats.inspectionWork.residencyDeferred}`;
      this.idbChunksEl.textContent = `${stats.idb.persistedChunkCount} chunks`;
      this.idbBytesEl.textContent = formatBytes(stats.idb.estimatedBytes);
      this.idbOverlaysEl.textContent = `${stats.idb.gameplayOverlayCount} isolated`;

      this.renderRegistry();
    } finally {
      this.refreshBusy = false;
    }
  }

  private renderRegistry(): void {
    const reg = narcoWorldRepo.getBelizeRegion();
    const manifest = narcoWorldRepo.getManifest();
    this.registryBodyEl.innerHTML = '';
    this.maturityListEl.innerHTML = '';

    if (!reg || !manifest) {
      const empty = document.createElement('div');
      empty.className = 'audit-detail';
      empty.textContent = 'Loading /narco-world/manifest.json...';
      this.registryBodyEl.appendChild(empty);
      return;
    }

    const rows: Array<[string, string]> = [
      ['Dataset ID', reg.datasetId],
      ['Build ID', manifest.buildId],
      ['Construction Status', `${reg.constructionStatus} · ${reg.validationStatus}`],
      ['Maturity Level', reg.maturityLevel],
      ['Coverage', `${reg.geographicalCoverage.country} (${reg.geographicalCoverage.iso3}) · ${reg.counts.chunks} chunks`],
      ['Features', `${reg.counts.roads.toLocaleString()} roads · ${reg.counts.bridges} bridges · ${reg.counts.buildings.toLocaleString()} bldgs`],
      ['Hydrology & Places', `${reg.counts.waterways.toLocaleString()} water · ${reg.counts.places} places · ${reg.counts.peaks} peaks`],
      ['Layer 2 Size', formatBytes(reg.dataSizeBytes)],
      ['CRS', reg.coordinateReferenceSystem],
      ['Source License', reg.license],
      ['Source SHA-256', `${reg.sourceChecksumSha256.slice(0, 14)}…`],
      ['Constructed SHA-256', `${reg.constructedChecksumSha256.slice(0, 14)}…`],
      ['Acquired At', reg.acquisitionTimestamp.slice(0, 19).replace('T', ' ') + 'Z'],
      ['Constructed At', reg.constructionTimestamp.slice(0, 19).replace('T', ' ') + 'Z'],
    ];

    for (const [label, value] of rows) {
      this.makeMetricRow(this.registryBodyEl, label, value);
    }

    for (const [key, label] of STAGE_LABELS) {
      const done = reg.maturityMilestones[key];
      const val = this.makeMetricRow(this.maturityListEl, label, done ? 'COMPLETE' : 'PLANNED');
      val.style.color = done ? '#3ddc84' : '#9aa4b2';
    }
  }

  private async handleValidate(): Promise<void> {
    this.actionStatusEl.textContent = 'Validating Layer 2 SHA-256 checksums...';
    const report = await narcoWorldRepo.validatePersistedIntegrity();
    const net = runtimeNetworkGuard.getStats();
    this.actionStatusEl.textContent = `${report.notes} (${report.verifiedChunks} sampled, external geo calls: ${net.externalGeoAttempts}).`;
    this.callbacks.onStatusToast?.(report.notes);
    await this.refresh();
  }

  private async handleFlushRam(): Promise<void> {
    const flushed = this.callbacks.onFlushRamCache();
    this.actionStatusEl.textContent = `Flushed ${flushed} Layer 3 RAM/GPU chunks. Layer 2 IndexedDB & /narco-world/ preserved intact.`;
    this.callbacks.onStatusToast?.(`Flushed ${flushed} Layer 3 RAM chunks (Layer 2 preserved).`);
    await this.refresh();
  }

  private async handleHydrate(btn: HTMLButtonElement): Promise<void> {
    btn.disabled = true;
    btn.textContent = 'Hydrating Belize into IndexedDB...';
    try {
      const res = await narcoWorldRepo.hydrateAllBelizeToIndexedDb((done, total) => {
        if (done % 120 === 0 || done === total) {
          this.actionStatusEl.textContent = `Hydrating Layer 2 IndexedDB mirror: ${done}/${total} Belize chunks...`;
        }
      });
      this.actionStatusEl.textContent = `Hydrated ${res.hydrated}/${res.total} Belize chunks into browser IndexedDB.`;
      this.callbacks.onStatusToast?.(`Hydrated ${res.hydrated} Belize chunks to IndexedDB.`);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Hydrate Belize Chunks to IndexedDB';
      await this.refresh();
    }
  }

  private makeSectionTitle(text: string): HTMLHeadingElement {
    const h = document.createElement('h3');
    h.className = 'dev-section-title';
    h.textContent = text;
    return h;
  }

  private makeMetricRow(parent: HTMLElement, label: string, initial: string): HTMLSpanElement {
    const row = document.createElement('div');
    row.className = 'metric-row';
    const l = document.createElement('span');
    l.className = 'metric-label';
    l.textContent = label;
    const v = document.createElement('span');
    v.className = 'metric-value tabular';
    v.textContent = initial;
    row.append(l, v);
    parent.appendChild(row);
    return v;
  }

  dispose(): void {
    this.unsubRepo?.();
    this.unsubNet?.();
  }
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

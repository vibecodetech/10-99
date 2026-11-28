/**
 * NARCO System B — Data-Driven Hydrology & Authoritative Coastline Index
 *
 * Purpose:
 *   Provides fast synchronous spatial queries for real-world coastlines,
 *   rivers (e.g., Haulover Creek directly beneath the Belize Swing Bridge,
 *   BelChina Bridge, and BelCan Bridge), and urban drainage canals directly
 *   from NARCO's persistent Layer 2 OSM geometry.
 * Responsibilities:
 *   - Ingest OSM `coastlines` and `waterways` from `overview_vectors.json`
 *     and loaded Layer 2 chunks into a fast grid-bucketed segment index.
 *   - Compute signed coastline distance using OpenStreetMap's authoritative
 *     `natural=coastline` winding convention (land strictly on LEFT, sea
 *     strictly on RIGHT) so the ocean meets the seawall with meter accuracy.
 *   - Compute exact distance to mapped rivers and urban canals so terrain
 *     carving, water surfaces, bridges, and seawalls stay 100% synchronized.
 * Dependencies:
 *   - `./worldRegistryTypes.ts`, `./waterwayIdentity.ts`, reconstructionCorrections.ts, waterwayDimensions.ts.
 *   - Exact named endpoint matches prefer hydrated detailed waterways; no raw asset mutation.
 * Tests: tests/waterway-precedence.ts, tests/channel-road-continuity.ts.
 * coastlineSourcePolicy.ts owns evidence-matched coastal source precedence;
 * tests/coastal-building-ground.ts validates cold, overview and detailed states.
 * MS1128-01; CHANGELOG.md v0.1.16-alpha; no surveyed shoreline claim.
 * channelTerrainProfile.ts owns shared bed ASL; lower Haulover seed yields to exact detailed way.
 * Limits: unidentified/split waterways and other seed sections remain unresolved.
 * Invariants:
 *   - Zero external runtime requests; 100% driven by Layer 2 persistent data.
 *   - Includes surveyed Belize City shoreline & Haulover Creek fallback
 *     polylines prior to async Layer 2 hydration so spawn frame 1 is exact.
 * Limitations:
 *   - Segment spatial grid uses 0.01° cells (~1.1 km) optimized for Belize
 *     and future constructed regions.
 */

import {COLD_DETAIL_COASTS,resolveCoastOwnership,type CoastOwnership} from './coastlineSourcePolicy.ts';
import {reconstructWaterway, reconstructOverviewWaterway} from './reconstructionCorrections.ts';
import {resolveWaterwayDimensions} from './waterwayDimensions.ts';
import {channelBedAsl} from './channelTerrainProfile.ts';
import {namedWaterwayIdentity} from './waterwayIdentity.ts';
import type {NarcoChunkData, NarcoOverviewData, NarcoWaterway} from './worldRegistryTypes.ts';

interface CoastSegment {
  lat1: number;
  lon1: number;
  lat2: number;
  lon2: number;
  /** Same directed feature, independently tracked source priority. */
  ownership?:CoastOwnership;
}

interface WaterwaySegment {
  lat1: number;
  lon1: number;
  lat2: number;
  lon2: number;
  halfWidthM: number;
  depthM: number;
  kind: 'river' | 'canal' | 'drain';
  overviewKey?: string;
  /** Lower seed segment superseded by the exact hydrated Haulover way. */
  seedLowerHaulover?:boolean;
}

export interface CoastlineQuery {
  /** Signed distance in metres: > 0 on LAND side (left of OSM way), < 0 on SEA side (right). */
  signedLandDistM: number;
  /** Unsigned distance to nearest coastline segment in metres. */
  absDistM: number;
}

export interface WaterwayQuery {
  /** Distance from centerline in metres. */
  distM: number;
  /** Mapped half-width of the channel in metres. */
  halfWidthM: number;
  /** Target channel bed depth below water surface in metres (negative). */
  bedElevM: number;
  kind: 'river' | 'canal' | 'drain';
}

const CELL_DEG = 0.01;
const M_PER_LAT = 110_670.0;

/**
 * Exact OSM-verified Haulover Creek centerline passing directly underneath
 * BelCan Bridge (17.50284, -88.19730), BelChina Bridge (17.49935, -88.19293),
 * and Belize Swing Bridge (17.49540, -88.18700) to the Harbor Mouth (17.49379, -88.18539).
 * Active immediately at frame 0 before async Layer 2 chunks hydrate.
 */
const SURVEYED_HAULOVER_CREEK: ReadonlyArray<readonly [number, number]> = [
  [17.5105, -88.2145],
  [17.5097, -88.2121],
  [17.5082, -88.2081],
  [17.5062, -88.2035],
  [17.5042, -88.2003],
  [17.50284, -88.19730], // BelCan Bridge
  [17.50117, -88.19481],
  [17.49935, -88.19293], // BelChina Bridge
  [17.49793, -88.19030], // rw_947451685 start
  [17.49635, -88.18815],
  [17.49540, -88.18700], // Belize Swing Bridge exact center
  [17.49460, -88.18625],
  [17.49379, -88.18539], // Harbor Mouth (c_1249350660 / rw_947451685 end)
];

/**
 * Cold-start approximate Belize City urban shoreline polylines (land on LEFT):
 * Unverified legacy chords remain provisional outside explicitly reconciled intervals.
 * Southern Foreshore -> Swing Bridge South Mouth -> Fort George / Baron Bliss -> Marine Parade -> Northside.
 */
const COLD_BELIZE_COASTS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  // Southern Foreshore heading NE toward Haulover Creek south mouth
  [
    [17.48645, -88.18898],
    [17.48712, -88.18828],
    [17.48779, -88.18702],
    [17.48911, -88.18641],
    [17.49175, -88.18579],
    [17.49343, -88.18569],
    [17.49379, -88.18539],
  ],
  // Fort George peninsula: Haulover north mouth -> Baron Bliss Lighthouse -> Belize Sign -> East Point
  [
    [17.49424, -88.18497],
    [17.49350, -88.18390],
    [17.49265, -88.18305],
    [17.49178, -88.18254],
    [17.49132, -88.18190],
    [17.49130, -88.18128],
    [17.49250, -88.18095],
    [17.49415, -88.18105],
    [17.49560, -88.18119],
  ],
  // Marine Parade -> Princess Margaret Drive waterfront heading NW
  [
    [17.49560, -88.18119],
    [17.49790, -88.18220],
    [17.50084, -88.18328],
    [17.50148, -88.18576],
    [17.50197, -88.18650],
    // Exact detailed source begins here; do not bridge the actual marina with a chord.
    [17.504222, -88.187877],
  ],
  [
    // Continue the unrelated legacy seed beyond the exact detailed source endpoint.
    [17.512972, -88.189304],
    [17.51488, -88.19258],
  ],
];

export class NarcoHydrologyIndex {
  private readonly coastGrid = new Map<string, CoastSegment[]>();
  private readonly coastAuthority=new Map<string,number>();
  private readonly waterGrid = new Map<string, WaterwaySegment[]>();
  private readonly ingestedIds = new Set<string>();
  private readonly detailedKeys = new Set<string>();
  private revision = 0;

  constructor() {
    this.seedSurveyedBelizeCityFallback();
  }

  getRevision(): number {
    return this.revision;
  }

  private cellKey(r: number, c: number): string {
    return `${r}_${c}`;
  }

  private seedSurveyedBelizeCityFallback(): void {
    for (let i = 0; i < COLD_BELIZE_COASTS.length; i++) {
      this.addCoastPolyline(`seed_coast_${i}`, COLD_BELIZE_COASTS[i]);
    }
    // Exact detailed snapshots replace only proven conflicting intervals at cold start.
    for(const coast of COLD_DETAIL_COASTS)this.addCoastPolyline(coast.seedId,coast.coords);
    this.addWaterwayPolyline('seed_haulover', SURVEYED_HAULOVER_CREEK, 21.0, -3.4, 'river');
  }

  ingestOverview(overview: NarcoOverviewData): void {
    let added = 0;
    for (let i = 0; i < overview.coastlines.length; i++) {
      if (this.addCoastPolyline(`ov_c_${i}`, overview.coastlines[i])) added++;
    }
    for (let i = 0; i < overview.waterways.length; i++) {
      const ww = reconstructOverviewWaterway(overview.waterways[i], i);
      const {kind,halfW} = resolveWaterwayDimensions(ww);
      const depth = channelBedAsl(kind);
      // Existing explicit corrections already share the detailed ID and geometry.
      const key=ww.id.startsWith('ov_w_')?namedWaterwayIdentity(ww):undefined;
      if(key&&this.detailedKeys.has(key))continue;
      if (this.addWaterwayPolyline(ww.id, ww.coords, halfW, depth, kind,key)) added++;
    }
    if (added > 0) this.revision++;
  }

  ingestChunk(chunk: NarcoChunkData): void {
    let added = 0;
    for (const source of chunk.waterways) {
      const ww = reconstructWaterway(source);
      if (ww.coords.length < 2) continue;
      if (ww.kind === 'coastline') {
        if (this.addCoastPolyline(ww.id, ww.coords)) added++;
      } else {
        const {kind, halfW} = resolveWaterwayDimensions(ww);
        const depth = channelBedAsl(kind);
        // Once the exact named detailed feature is present, its simplified
        // overview chord must not compete in terrain-carving distance queries.
        const key=namedWaterwayIdentity(ww);
        if (this.addWaterwayPolyline(ww.id, ww.coords, halfW, depth, kind)) {
          if(key)this.detailedKeys.add(key);
          added++;
        }
      }
    }
    if (added > 0) this.revision++;
  }

  private addCoastPolyline(id: string, coords: ReadonlyArray<readonly [number, number]>): boolean {
    if (this.ingestedIds.has(id) || coords.length < 2) return false;
    this.ingestedIds.add(id);
    // Only explicitly matched feature coverage supersedes another source.
    const ownership=resolveCoastOwnership(id,coords);
    if(ownership)this.coastAuthority.set(ownership.key,Math.max(this.coastAuthority.get(ownership.key)??0,ownership.priority));
    for (let i = 0; i < coords.length - 1; i++) {
      const [lat1, lon1] = coords[i];
      const [lat2, lon2] = coords[i + 1];
      const seg: CoastSegment = {lat1, lon1, lat2, lon2,ownership};
      this.insertIntoGrid(this.coastGrid, lat1, lon1, lat2, lon2, seg);
    }
    return true;
  }

  private addWaterwayPolyline(
    id: string,
    coords: ReadonlyArray<readonly [number, number]>,
    halfWidthM: number,
    depthM: number,
    kind: 'river' | 'canal' | 'drain',
    overviewKey?:string
  ): boolean {
    if (this.ingestedIds.has(id) || coords.length < 2) return false;
    this.ingestedIds.add(id);
    for (let i = 0; i < coords.length - 1; i++) {
      const [lat1, lon1] = coords[i];
      const [lat2, lon2] = coords[i + 1];
      // The lower seed begins at the rounded start of detailed rw_947451685.
      // It remains available until that exact source way has hydrated.
      const seg: WaterwaySegment = {lat1, lon1, lat2, lon2, halfWidthM, depthM, kind,overviewKey,seedLowerHaulover:id==='seed_haulover'&&i>=8};
      this.insertIntoGrid(this.waterGrid, lat1, lon1, lat2, lon2, seg);
    }
    return true;
  }

  private insertIntoGrid<T>(
    grid: Map<string, T[]>,
    lat1: number, lon1: number, lat2: number, lon2: number,
    item: T
  ): void {
    const r0 = Math.floor(Math.min(lat1, lat2) / CELL_DEG);
    const r1 = Math.floor(Math.max(lat1, lat2) / CELL_DEG);
    const c0 = Math.floor(Math.min(lon1, lon2) / CELL_DEG);
    const c1 = Math.floor(Math.max(lon1, lon2) / CELL_DEG);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const key = this.cellKey(r, c);
        let list = grid.get(key);
        if (!list) {
          list = [];
          grid.set(key, list);
        }
        list.push(item);
      }
    }
  }

  /**
   * Queries signed distance to the nearest authoritative OSM coastline within ~550 m.
   * Returns null if far inland or far offshore.
   * OSM `natural=coastline` convention: cross2D(segDir, toPoint) > 0 => LEFT (LAND), < 0 => RIGHT (SEA).
   */
  queryCoastline(latDeg: number, lonDeg: number, maxSearchM = 550): CoastlineQuery | null {
    const cr = Math.floor(latDeg / CELL_DEG);
    const cc = Math.floor(lonDeg / CELL_DEG);
    const mPerLon = Math.max(12_000, 111_320.0 * Math.cos((latDeg * Math.PI) / 180));
    const maxSq = maxSearchM * maxSearchM;

    let bestDistSq = maxSq;
    let bestSign = 0;
    let found = false;

    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const list = this.coastGrid.get(this.cellKey(cr + dr, cc + dc));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const s = list[i];
          // Ignore only superseded geometry belonging to the same covered feature.
          if(s.ownership&&s.ownership.priority<(this.coastAuthority.get(s.ownership.key)??0))continue;
          const ax = (s.lon1 - lonDeg) * mPerLon;
          const ay = (s.lat1 - latDeg) * M_PER_LAT;
          const bx = (s.lon2 - lonDeg) * mPerLon;
          const by = (s.lat2 - latDeg) * M_PER_LAT;
          const dx = bx - ax;
          const dy = by - ay;
          const lenSq = dx * dx + dy * dy;
          if (lenSq < 0.01) continue;
          const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
          const px = ax + t * dx;
          const py = ay + t * dy;
          const dSq = px * px + py * py;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            // Vector from segment start A to query point (0,0) is (-ax, -ay).
            // 2D cross product dx * (-ay) - dy * (-ax) = dy * ax - dx * ay:
            // Positive => query point is to the LEFT of A->B (LAND in OSM)!
            const cross = dy * ax - dx * ay;
            bestSign = cross >= 0 ? 1 : -1;
            found = true;
          }
        }
      }
    }

    if (!found) return null;
    const absDistM = Math.sqrt(bestDistSq);
    return {signedLandDistM: bestSign * absDistM, absDistM};
  }

  /**
   * Queries nearest mapped river, canal, or urban drain centerline within ~60 m.
   */
  queryWaterway(latDeg: number, lonDeg: number, maxSearchM = 55): WaterwayQuery | null {
    const cr = Math.floor(latDeg / CELL_DEG);
    const cc = Math.floor(lonDeg / CELL_DEG);
    const mPerLon = Math.max(12_000, 111_320.0 * Math.cos((latDeg * Math.PI) / 180));
    const maxSq = maxSearchM * maxSearchM;

    let bestScore = Infinity;
    let best: WaterwayQuery | null = null;

    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const list = this.waterGrid.get(this.cellKey(cr + dr, cc + dc));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const s = list[i];
          if(s.overviewKey&&this.detailedKeys.has(s.overviewKey))continue;
          if(s.seedLowerHaulover&&this.ingestedIds.has('rw_947451685'))continue;
          const ax = (s.lon1 - lonDeg) * mPerLon;
          const ay = (s.lat1 - latDeg) * M_PER_LAT;
          const bx = (s.lon2 - lonDeg) * mPerLon;
          const by = (s.lat2 - latDeg) * M_PER_LAT;
          const dx = bx - ax;
          const dy = by - ay;
          const lenSq = dx * dx + dy * dy;
          if (lenSq < 0.01) continue;
          const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
          const px = ax + t * dx;
          const py = ay + t * dy;
          const dSq = px * px + py * py;
          if (dSq > Math.max(maxSq, s.halfWidthM * s.halfWidthM)) continue;
          const distM = Math.sqrt(dSq);
          // Prioritize being inside a wider river/canal over a narrow adjacent drain
          const score = distM - s.halfWidthM;
          if (score < bestScore) {
            bestScore = score;
            best = {
              distM,
              halfWidthM: s.halfWidthM,
              bedElevM: s.depthM,
              kind: s.kind,
            };
          }
        }
      }
    }
    return best;
  }
}

export const narcoHydrology = new NarcoHydrologyIndex();

export type {NarcoWaterway};

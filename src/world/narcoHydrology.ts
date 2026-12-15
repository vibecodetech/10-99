/**
 * src/world/narcoHydrology.ts — Owns water inputs for architectureStream.ts replay and hydrologyCandidateWindow.ts reuse.
 * Implemented R211; R213 candidate retires a proven conflicting fallback
 * and uses coastlineVertexIndex.ts for unambiguous directed vertices.
 * See tests/coastal-building-ground.ts, tests/hydrology-candidate-window.ts,
 * r213-coast-audit.md and CHANGELOG.md (next release pending).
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
 *   - Compute local finite-chord distances to mapped rivers and canals for
 *     terrain carving. Mesh/bank parity and survey accuracy remain separate.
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
 *   - Includes provisional Belize City shoreline & Haulover Creek fallback
 *     polylines before hydration; no independent survey established.
 * Limitations:
 *   - v0.1.37: hydrologySegmentGrid.ts queries physical-radius envelopes,
 *     hydrologySegmentMetric.ts evaluates finite WGS84 tangent chords.
 * File: src/world/narcoHydrology.ts; consumers: geospatialPipeline.ts,
 * worldCollisionSystem.ts, tests/waterway-precedence.ts and hydrology-metric-scale.ts.
 * State: owns derived indexes, source authority and revision; no raw mutation.
 * Units: WGS84 degrees, metres; deterministic for fixed ingestion order.
 * Non-responsibilities: survey, datum conversion, mesh or hydraulic simulation.
 * Limits: local mapped segments, not complete polar/global topology.
 * Knowledge: geodesy-physics.md, world-reconstruction.md; CHANGELOG.md.
 * v0.1.37 candidate repair: reuse per-query distance scratch; avoid ECEF
 * frame construction for empty candidate envelopes. Tests hydrology-metric-scale.ts.
 * v0.1.39: inlandRiverDatum.ts supplies DEM-relative stage after ranking.
 * R192: bounded metric rejection preserves exact coast and width-aware channel ranking.
 * Tests: tests/hydrology-metric-bounds.ts; KB r192-hydrology-query-audit.md.
 * Status: staged candidate, full index and owner acceptance pending.
  * querySurfaceWaterway excludes explicit buried culverts before ranking; diagnostic queryWaterway retains them.
 */

import {COLD_DETAIL_COASTS,resolveCoastOwnership,type CoastOwnership} from './coastlineSourcePolicy.ts';
import {reconstructWaterway, reconstructOverviewWaterway} from './reconstructionCorrections.ts';
import {isSubsurfaceWaterway,isArchivedBuriedOverview} from './subsurfaceWaterwayPolicy.ts';
import {resolveWaterwayDimensions} from './waterwayDimensions.ts';
import {channelBedAsl,channelWaterAsl} from './channelTerrainProfile.ts';
import {inlandRiverOffset} from './inlandRiverDatum.ts';
import {namedWaterwayIdentity} from './waterwayIdentity.ts';
import {HydrologySegmentGrid} from './hydrologySegmentGrid.ts';
import {HydrologyCandidateWindow} from './hydrologyCandidateWindow.ts';
import {CoastlineVertexIndex} from './coastlineVertexIndex.ts';
import {hydrologyMetricEndpoints,HydrologyMetricQuery,type HydrologyMetricEndpoints} from './hydrologySegmentMetric.ts';
import type {NarcoChunkData, NarcoOverviewData, NarcoWaterway} from './worldRegistryTypes.ts';

interface CoastSegment extends HydrologyMetricEndpoints {
  lat1: number;
  lon1: number;
  lat2: number;
  lon2: number;
  /** Same directed feature, independently tracked source priority. */
  ownership?:CoastOwnership;
}

interface WaterwaySegment extends HydrologyMetricEndpoints {
  lat1: number;
  lon1: number;
  lat2: number;
  lon2: number;
  halfWidthM: number;
  depthM: number;
  kind: 'river' | 'canal' | 'drain';
  overviewKey?: string;
  /** Explicit underground source; retained for diagnostic queries only. */
  subsurface?:true;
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
  /** Bed height in the existing game datum, not necessarily below sea level. */
  bedElevM: number;
  /** Provisional elevated river stage; absent for legacy coastal channels. */
  waterSurfaceElevM?:number;
  subsurface?:true;
  kind: 'river' | 'canal' | 'drain';
}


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
  // Marine Parade through the marina uses the four exact archived source
  // sections in COLD_DETAIL_COASTS. Keep the retired slot empty so unrelated
  // seed identities do not shift. Never reinsert the conflicting legacy chord.
  [],
  [
    // Continue the unrelated legacy seed beyond the exact detailed source endpoint.
    [17.512972, -88.189304],
    [17.51488, -88.19258],
  ],
];

export class NarcoHydrologyIndex {
  private readonly coastWindow=new HydrologyCandidateWindow<CoastSegment>();
  private readonly waterWindow=new HydrologyCandidateWindow<WaterwaySegment>();
  // The worker replays only admitted source changes in their original order.
  // Keep water records only, never entire source chunks or mutable cache rows.
  private readonly journal:Array<Pick<NarcoOverviewData,'coastlines'|'waterways'>|{waterways:NarcoWaterway[]}>=[];
  constructionInputs(){return this.journal.slice();}
  private readonly coastGrid = new HydrologySegmentGrid<CoastSegment>();
  private readonly coastVertices=new CoastlineVertexIndex<CoastSegment>();
  private readonly coastAuthority=new Map<string,number>();
  private readonly waterGrid = new HydrologySegmentGrid<WaterwaySegment>();
  private maxWaterHalfWidthM=0;
  private readonly ingestedIds = new Set<string>();
  private readonly detailedKeys = new Set<string>();
  private revision = 0;

  constructor() {
    this.seedSurveyedBelizeCityFallback();
  }

  getRevision(): number {
    return this.revision;
  }

  private seedSurveyedBelizeCityFallback(): void {
    for (let i = 0; i < COLD_BELIZE_COASTS.length; i++) {
      this.addCoastPolyline(`seed_coast_${i}`, COLD_BELIZE_COASTS[i]);
    }
    // Exact detailed snapshots replace only proven conflicting intervals at cold start.
    for(const coast of COLD_DETAIL_COASTS)this.addCoastPolyline(coast.seedId,coast.coords);
    this.addWaterwayPolyline('seed_haulover', SURVEYED_HAULOVER_CREEK, 21.0, -3.4, 'river');
  }

  ingestOverview(overview: Pick<NarcoOverviewData,'coastlines'|'waterways'>): void {
    let added = 0;
    for (let i = 0; i < overview.coastlines.length; i++) {
      if (this.addCoastPolyline(`ov_c_${i}`, overview.coastlines[i])) added++;
    }
    for (let i = 0; i < overview.waterways.length; i++) {
      // Frozen buried-only overview chords must not compete with surface channels.
      if(isArchivedBuriedOverview(overview.waterways[i]))continue;
      const ww = reconstructOverviewWaterway(overview.waterways[i], i);
      const {kind,halfW} = resolveWaterwayDimensions(ww);
      const depth = channelBedAsl(kind);
      // Existing explicit corrections already share the detailed ID and geometry.
      const key=ww.id.startsWith('ov_w_')?namedWaterwayIdentity(ww):undefined;
      if(key&&this.detailedKeys.has(key))continue;
      if (this.addWaterwayPolyline(ww.id, ww.coords, halfW, depth, kind,key)) added++;
    }
    if (added > 0) {
      this.journal.push({coastlines:overview.coastlines,waterways:overview.waterways});
      this.revision++;
    }
  }

  ingestChunk<C extends Pick<NarcoChunkData,'waterways'>>(chunk: C): void {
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
        if (this.addWaterwayPolyline(ww.id, ww.coords, halfW, depth, kind,undefined,isSubsurfaceWaterway(ww))) {
          if(key)this.detailedKeys.add(key);
          added++;
        }
      }
    }
    if (added > 0) {
      this.journal.push({waterways:chunk.waterways});
      this.revision++;
    }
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
      const seg: CoastSegment = {lat1, lon1, lat2, lon2,ownership,
        ...hydrologyMetricEndpoints(lat1,lon1,lat2,lon2)};
      this.coastGrid.insert(lat1,lon1,lat2,lon2,seg);
      this.coastVertices.add(seg);
    }
    return true;
  }

  private addWaterwayPolyline(
    id: string,
    coords: ReadonlyArray<readonly [number, number]>,
    halfWidthM: number,
    depthM: number,
    kind: 'river' | 'canal' | 'drain',
    overviewKey?:string,subsurface=false
  ): boolean {
    if (this.ingestedIds.has(id) || coords.length < 2) return false;
    this.ingestedIds.add(id);
    for (let i = 0; i < coords.length - 1; i++) {
      const [lat1, lon1] = coords[i];
      const [lat2, lon2] = coords[i + 1];
      // The lower seed begins at the rounded start of detailed rw_947451685.
      // It remains available until that exact source way has hydrated.
      const seg: WaterwaySegment = {lat1, lon1, lat2, lon2, halfWidthM, depthM, kind,overviewKey, ...(subsurface?{subsurface:true as const}:{}),
        seedLowerHaulover:id==='seed_haulover'&&i>=8,...hydrologyMetricEndpoints(lat1,lon1,lat2,lon2)};
      this.waterGrid.insert(lat1,lon1,lat2,lon2,seg);
      this.maxWaterHalfWidthM=Math.max(this.maxWaterHalfWidthM,halfWidthM);
    }
    return true;
  }

  /** Signed nearest mapped coast, preserving directed land-left ownership. */
  queryCoastline(latDeg:number,lonDeg:number,maxSearchM=550):CoastlineQuery|null{
    const candidates=this.coastGrid.nearby(latDeg,lonDeg,maxSearchM);
    if(!candidates.length)return null;
    const frame=new HydrologyMetricQuery(latDeg,lonDeg),scratch={distSq:0,sign:0,t:0};
    let bestDistSq=maxSearchM*maxSearchM,bestSign=0,bestT=0;
    let selected:CoastSegment|undefined;
    for(const s of this.coastWindow.select(candidates,latDeg,lonDeg,maxSearchM,frame)){
      // Only the same proven feature interval can supersede an older source.
      if(s.ownership&&s.ownership.priority<(this.coastAuthority.get(s.ownership.key)??0))continue;
      // Conservative broad rejection; keep the exact strict nearest-coast rule.
      const hit=frame.distance(s,scratch,maxSearchM);
      if(hit&&hit.distSq<bestDistSq){
        bestDistSq=hit.distSq;bestSign=hit.sign;bestT=hit.t;selected=s;
      }
    }
    if(!selected)return null;
    // At a proven shared endpoint, use both incident directed edges. Retired
    // approximations cannot vote on the active coastline's physical side.
    if(bestT===0||bestT===1)bestSign=this.coastVertices.signAt(selected,bestT,frame,s=>
      !s.ownership||s.ownership.priority>=(this.coastAuthority.get(s.ownership.key)??0))??bestSign;
    const absDistM=Math.sqrt(bestDistSq);
    return {signedLandDistM:bestSign*absDistM,absDistM};
  }

  /** Find the mapped channel with the nearest effective bank, not merely centreline. */
  queryWaterway(latDeg:number,lonDeg:number,maxSearchM=55):WaterwayQuery|null{
    return this.queryWaterwayMode(latDeg,lonDeg,maxSearchM,false);
  }

  /** Only exposed waterways participate in surface terrain and collision. */
  querySurfaceWaterway(latDeg:number,lonDeg:number,maxSearchM=55):WaterwayQuery|null{
    return this.queryWaterwayMode(latDeg,lonDeg,maxSearchM,true);
  }

  private queryWaterwayMode(latDeg:number,lonDeg:number,maxSearchM:number,surfaceOnly:boolean):WaterwayQuery|null{
    if(!Number.isFinite(maxSearchM)||maxSearchM<0)throw new RangeError('Invalid waterway search radius');
    // A wide channel may contain the query even outside the default radius.
    // Preserve the existing width eligibility rule in the spatial candidate search.
    const candidates=this.waterGrid.nearby(latDeg,lonDeg,Math.max(maxSearchM,this.maxWaterHalfWidthM));
    if(!candidates.length)return null;
    const frame=new HydrologyMetricQuery(latDeg,lonDeg),maxSq=maxSearchM*maxSearchM;
    const scratch={distSq:0,sign:0,t:0};
    let bestScore=Infinity,best:WaterwayQuery|null=null;
    let selected:WaterwaySegment|null=null,selectedT=0;
    for(const s of this.waterWindow.select(candidates,latDeg,lonDeg,Math.max(maxSearchM,this.maxWaterHalfWidthM),frame)){
      // Filter before ranking so a nearby exposed channel remains discoverable.
      if(surfaceOnly&&s.subsurface)continue;
      if(s.overviewKey&&this.detailedKeys.has(s.overviewKey))continue;
      if(s.seedLowerHaulover&&this.ingestedIds.has('rw_947451685'))continue;
      // A wide channel can qualify outside the default radius; retain that rule.
      const hit=frame.distance(s,scratch,Math.max(maxSearchM,s.halfWidthM));
      if(!hit||hit.distSq>Math.max(maxSq,s.halfWidthM*s.halfWidthM))continue;
      const distM=Math.sqrt(hit.distSq),score=distM-s.halfWidthM;
      if(score<bestScore){
        bestScore=score;selected=s;selectedT=hit.t;
        best={distM,halfWidthM:s.halfWidthM,bedElevM:s.depthM,kind:s.kind,...(s.subsurface?{subsurface:true as const}:{})};
      }
    }
    // Any exposed inland channel requires a local datum, not sea level.
    // Sample only the winning source segment; interpolate original endpoints.
    if(best&&selected){
      const a=inlandRiverOffset(selected.lat1,selected.lon1),b=inlandRiverOffset(selected.lat2,selected.lon2);
      const offset=a+(b-a)*selectedT;
      if(offset>0){best.bedElevM+=offset;best.waterSurfaceElevM=channelWaterAsl(best.kind)+offset;}
    }
    return best;
  }
}

export const narcoHydrology = new NarcoHydrologyIndex();

export type {NarcoWaterway};

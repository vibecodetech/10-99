/**
 * 10-99 — Versioned local reconstruction evidence overlay.
 * Purpose: reconcile identified source conflicts without rewriting verified raw OSM assets.
 * File: src/world/reconstructionCorrections.ts — L2 evidence overlay, read-only.
 * Responsibilities: local waterway corrections and source-specific road/deck width estimates.
 * Non-responsibilities: surveying, global scale, raw data mutation, rendering or collision.
 * Depends on: src/world/worldRegistryTypes.ts. Consumers: src/world/narcoHydrology.ts,
 * src/planet/chunkCorridorTypes.ts, src/planet/chunkCorridorTopology.ts and local infrastructure builders.
 * Public: reconstructWaterway, reconstructOverviewWaterway, correctedCarriagewayWidth,
 * pedestrianDeckWidth, hasObservedYellowCanalRail. Units: WGS84 degrees, metres.
 * Lifecycle: pure deterministic overlays, no IO; original data remains immutable.
 * Tests: tests/downtown-scale.ts, tests/corridor-reconstruction.ts, tests/physical-corridor-surfaces.ts.
 * Knowledge: 10-99/knowledge/belize_city_reference_reconstruction/artifacts/research.md;
 * CHANGELOG.md (0.1.8-alpha). Status: provisional, not owner accepted.
 * Invariants: deterministic, exact source IDs, unchanged unrelated records, no network or global scaling.
 * Limitations: widths are provisional corridor estimates, NOT surveyed dimensions. No extension
 * across unmapped canal gaps. Source IDs and coordinates derive from the packaged Belize dataset;
 * placement correction is supported by user recording 2026-11-27 18:10 (at ~112 s).
 * R232: ./canalWidthEvidence.ts, tests/canal-constraints.ts, r232-audit.md.
 * Exact archived buried-drain evidence delegated to subsurfaceWaterwayPolicy.ts; no height change.
 */
import {applyCanalWidthEvidence} from "./canalWidthEvidence.ts";
import {restoreArchivedSubsurfaceEvidence} from './subsurfaceWaterwayPolicy.ts';
import type {NarcoWaterway, NarcoRoad} from './worldRegistryTypes.ts';

const corrections: Readonly<Record<string, {width:number; coords:[number,number][]}>> = {
  // Midpoints of opposing source road centerlines w_25977641 / w_376125506,
  // at the original canal endpoints and all intervening source road vertices.
  rw_553113466: {width:2.2,coords:[[17.504754,-88.19629266],[17.504927,-88.19627835],[17.505603,-88.19622924],[17.505739,-88.19622081],[17.505800,-88.19621703],[17.505819,-88.19621683],[17.505839,-88.19621699]]},
  rw_553113467: {width:1.0,coords:[[17.506413,-88.19630102],[17.506328,-88.19627638]]},
};
const originalStarts: Readonly<Record<string,[number,number]>> = {
  rw_553113466:[17.504754,-88.196263],
  rw_553113467:[17.506413,-88.196299],
};

export function reconstructWaterway(w: NarcoWaterway): NarcoWaterway {
  const fix = corrections[w.id];
  if (!fix) return applyCanalWidthEvidence(restoreArchivedSubsurfaceEvidence(w));
  return {...w,kind:'canal',width:fix.width,
    widthEvidence:{source:'local_corridor_estimate',value:'2026-11-27 recording + paired OSM centerlines; not surveyed'},
    coords:fix.coords.map(([lat,lon])=>[lat,lon])};
}

/** Match overview polylines to their exact raw start and replace, rather than
 * allowing a broad simplified waterway to compete with the local correction. */
export function reconstructOverviewWaterway(w: {name:string;kind:string;coords:[number,number][]}, index:number): NarcoWaterway {
  const start = w.coords[0];
  const id = start && w.kind === 'canal' ? Object.keys(originalStarts).find(key =>
    Math.abs(originalStarts[key][0]-start[0])<1e-7 && Math.abs(originalStarts[key][1]-start[1])<1e-7) : undefined;
  return reconstructWaterway({...w,id:id ?? 'ov_w_'+index,width:0});
}

/** Preserve the two reconciled Princess Margaret widths. For the exact legacy
 * Bishop Street way, use a provisional clearance-constrained envelope, NOT a
 * measured curb width. The 2026-11-27 pack audit finds at least ~4.24 m from
 * centreline to mapped buildings: reserve 1.15 m sidewalk and 0.25 m margin
 * per side, round the resulting 5.68 m limit down to 5.5 m. Do not apply to
 * neighbouring ways, new width evidence, or a changed source record. */
export function correctedCarriagewayWidth(road: NarcoRoad): number | null {
  if ((road.id==='w_25977641'||road.id==='w_376125506') && road.width>0) return road.width;
  // Leave explicit widths and lane-derived inputs authoritative. The exact
  // source endpoints guard the provisional legacy overlay against a remap.
  const start=road.coords[0],end=road.coords.at(-1);
  if(road.id==='w_30669495'&&road.name==='Bishop Street'&&road.highway==='residential'&&
     !road.bridge&&road.width===4&&!road.widthEvidence&&road.lanes===undefined&&
     start?.[0]===17.493323&&start[1]===-88.186796&&
     end?.[0]===17.493604&&end[1]===-88.188798) return 5.5;
  return null;
}

/** User observes a deck wide enough for a car. Keep pedestrian classification;
 * use a provisional 4.2 m envelope pending independently measured width. */
export function pedestrianDeckWidth(road: NarcoRoad): number {
  if (road.id==='w_295708238') return Math.max(4.2,road.width||0);
  return Number.isFinite(road.width)&&road.width>0 ? road.width : 2.5;
}

/** Yellow finish is observed on the reconciled canal; other canals need separate evidence. */
export function hasObservedYellowCanalRail(id:string):boolean {
  return Object.prototype.hasOwnProperty.call(corrections,id);
}

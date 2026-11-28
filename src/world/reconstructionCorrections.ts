/**
 * 10-99 — Versioned local reconstruction evidence overlay.
 * Purpose: reconcile identified source conflicts without rewriting verified raw OSM assets.
 * Responsibilities: correct two mapped canal sections and the observed overpass width estimate.
 * Dependencies: world registry types only. Consumed by hydrology and infrastructure builders.
 * Invariants: deterministic, exact source IDs, unchanged unrelated records, no network or global scaling.
 * Limitations: widths are provisional corridor estimates, NOT surveyed dimensions. No extension
 * across unmapped canal gaps. Source IDs and coordinates derive from the packaged Belize dataset;
 * placement correction is supported by user recording 2026-11-27 18:10 (at ~112 s).
 */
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
  if (!fix) return w;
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

/** Respect the stored carriageway width for the two directly reconciled roads.
 * Their source record has two 3.5 m lanes; the generic widening was extra. */
export function correctedCarriagewayWidth(road: NarcoRoad): number | null {
  return (road.id==='w_25977641'||road.id==='w_376125506') && road.width>0 ? road.width : null;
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

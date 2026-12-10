/**
 * NARCO System B — Internal Geographical Search & Reverse Inspector
 *
 * Purpose:
 *   Provides instant, 100% internal geographical search, active street
 *   proximity matching, and reverse-inspection for the NARCO Earth Atlas,
 *   Minimap, Location Dossier and title catalogue (source-backed BelCan alias) without external geocoder APIs.
 * Responsibilities:
 *   - Rank and query NARCO's Layer 2 Belize `search_index.json` combined with
 *     the embedded global settlements gazetteer.
 *   - Compute exact point-to-polyline street proximity on loaded Belize chunks.
 *   - Resolve human-readable place & region provenance for clicked coordinates.
 * Dependencies:
 *   - `../geodesy/wgs84.ts`, `../geospatial/americasAtlas.ts`,
 *     `./worldRegistryTypes.ts`.
 * Invariants:
 *   - Strictly synchronous and deterministic; zero network calls.
 * Limitations:
 *   - Outside Belize, search & reverse-inspection cover NARCO's built-in
 *     Americas & Global gazetteer until additional regions are built in System A.
 */

import {geodesicDistanceMeters} from '../geodesy/wgs84.ts';
import {ALL_LOCATION_PRESETS} from '../geospatial/americasAtlas.ts';
import type {NarcoChunkData, NarcoSearchEntry} from './worldRegistryTypes.ts';

export interface ActiveStreetMatch {
  name: string;
  highway: string;
  bridge: boolean;
  distanceMeters: number;
}

export interface InternalInspectResult {
  title: string;
  subtitle: string;
  nearestStreet: string;
  nearestPlace: string;
  regionStatus: string;
  chunkId: string | null;
}

export function pointToPolylineMeters(
  lat: number,
  lon: number,
  coords: [number, number][],
  cosLat: number
): number {
  let minMeters = Infinity;
  const mPerDegLat = 111320;
  const mPerDegLon = 111320 * cosLat;
  for (let i = 0; i < coords.length - 1; i++) {
    const ax = (coords[i][1] - lon) * mPerDegLon;
    const ay = (coords[i][0] - lat) * mPerDegLat;
    const bx = (coords[i + 1][1] - lon) * mPerDegLon;
    const by = (coords[i + 1][0] - lat) * mPerDegLat;
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    const t =
      lenSq > 1e-6 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq)) : 0;
    const d = Math.hypot(ax + t * dx, ay + t * dy);
    if (d < minMeters) minMeters = d;
  }
  return minMeters;
}

export function searchInternalIndex(
  belizeIndex: readonly NarcoSearchEntry[],
  query: string,
  limit = 10
): NarcoSearchEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return belizeIndex.slice(0, limit);

  const results: Array<{score: number; entry: NarcoSearchEntry}> = [];
  // Pack r9_c5 contains mapped BelCan bridge way w_780381204 but the baked
  // search index may omit it. Add only its source-backed midpoint if absent.
  const belcan:NarcoSearchEntry={id:'w_780381204',name:'BelCan Bridge',kind:'bridge',category:'transport',lat:(17.503143+17.502474)/2,lon:(-88.197091-88.19751)/2,region:'Belize'};
  if(!belizeIndex.some(e=>e.id===belcan.id||e.name.toLowerCase()==='belcan bridge')&&belcan.name.toLowerCase().includes(q))results.push({score:belcan.name.toLowerCase()===q?0:1,entry:belcan});
  for (const entry of belizeIndex) {
    const nameLower = entry.name.toLowerCase();
    // The city renamed Pallotti Overpass in 2021; preserve the historical name as a search alias, not a duplicate asset.
    const alias=entry.id==='w_295708238'?'pallotti overpass':null;
    if(alias&&(alias===q||alias.startsWith(q))) results.push({score:alias===q?0:1,entry});
    else if (nameLower === q) results.push({score: 0, entry});
    else if (nameLower.startsWith(q)) results.push({score: 1, entry});
    else if (nameLower.includes(q)) results.push({score: 2, entry});
  }

  for (const s of ALL_LOCATION_PRESETS) {
    const nameLower = s.name.toLowerCase();
    const countryLower = s.country.toLowerCase();
    if (nameLower.includes(q) || countryLower.includes(q)) {
      const dup = results.some(
        (r) =>
          r.entry.name.toLowerCase() === nameLower &&
          r.entry.category === 'settlement' && Math.abs(r.entry.lat - s.latDeg) < 0.01 && Math.abs(r.entry.lon - s.lonDeg) < 0.01
      );
      if (!dup) {
        results.push({
          score: nameLower.startsWith(q) ? 1.5 : 2.5,
          entry: {
            id: `global_${s.id}`,
            name: s.name,
            kind: s.kind,
            category: 'settlement',
            lat: s.latDeg,
            lon: s.lonDeg,
            region: s.country,
          },
        });
      }
    }
  }

  results.sort(
    (a, b) => a.score - b.score || a.entry.name.localeCompare(b.entry.name)
  );
  const unique: NarcoSearchEntry[] = [];
  for (const {entry} of results) {
    // Similar names and proximity do not establish identical source identity.
    const duplicate = unique.some(other => other.id === entry.id);
    if (!duplicate) unique.push(entry);
    if (unique.length >= limit) break;
  }
  return unique;
}

export function findNearestStreetInChunks(
  chunks: readonly NarcoChunkData[],
  lat: number,
  lon: number,
  maxMeters = 85
): ActiveStreetMatch | null {
  let best: ActiveStreetMatch | null = null;
  const cosLat = Math.max(0.1, Math.cos((lat * Math.PI) / 180));

  for (const chunk of chunks) {
    for (const road of chunk.roads) {
      if (!road.name && !road.ref) continue;
      const d = pointToPolylineMeters(lat, lon, road.coords, cosLat);
      if (d < maxMeters && (!best || d < best.distanceMeters)) {
        best = {
          name: road.name || road.ref,
          highway: road.highway,
          bridge: road.bridge,
          distanceMeters: d,
        };
      }
    }
  }
  return best;
}

export function reverseInspectCoordinate(
  belizeIndex: readonly NarcoSearchEntry[],
  street: ActiveStreetMatch | null,
  insideBelize: boolean,
  chunkId: string | null,
  lat: number,
  lon: number
): InternalInspectResult {
  let nearestPlace = '';
  let nearestDist = Infinity;
  let nearestCity = '';
  let nearestCityDist = Infinity;

  const origin = {latDeg: lat, lonDeg: lon};
  for (const entry of belizeIndex) {
    if (entry.category === 'road') continue;
    const d = geodesicDistanceMeters(origin, {latDeg: entry.lat, lonDeg: entry.lon});
    if (
      (entry.kind === 'city' || entry.kind === 'town' || entry.kind === 'village') &&
      d < nearestCityDist
    ) {
      nearestCityDist = d;
      nearestCity = entry.name;
    }
    if (d < nearestDist) {
      nearestDist = d;
      nearestPlace = `${entry.name} (${entry.kind})`;
    }
  }

  if (nearestDist > 80_000) {
    for (const s of ALL_LOCATION_PRESETS) {
      const d = geodesicDistanceMeters(origin, {latDeg: s.latDeg, lonDeg: s.lonDeg});
      if (d < nearestDist) {
        nearestDist = d;
        nearestPlace = `${s.name}, ${s.country}`;
      }
    }
  }

  const cityContext =
    nearestCity && nearestCityDist < 8_500 ? `${nearestCity}, Belize` : 'Belize';

  return {
    title: street?.name || nearestPlace || 'Open Geography',
    subtitle: insideBelize
      ? `${cityContext} · Layer 2 Region${chunkId ? ` (${chunkId})` : ''}`
      : 'Global WGS84 Baseline Region',
    nearestStreet: street
      ? `${street.name}${street.bridge ? ' (Bridge)' : ''} · ${Math.round(street.distanceMeters)} m`
      : 'No mapped street within 85 m',
    nearestPlace:
      nearestPlace && Number.isFinite(nearestDist)
        ? `${nearestPlace} · ${(nearestDist / 1000).toFixed(2)} km`
        : 'Remote location',
    regionStatus: insideBelize
      ? 'LAYER 2 DATA IMPORTED · REAL-TIME 3D RECONSTRUCTION'
      : 'BASELINE GLOBAL PLANETARY LAYER',
    chunkId,
  };
}

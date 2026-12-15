/**
 * NARCO System B — Internal Atlas Vector & Label Overlay Renderer
 *
 * Purpose:
 *   Draws all persistent NARCO Layer 2 vector geometry (Belize coastlines,
 *   reefs, waterways, national highways, street-level chunk roads, bridges,
 *   building footprints, parks/mangroves) plus global borders, highways,
 *   rivers, POIs, and collision-decluttered labels onto a 2D map canvas.
 * Responsibilities:
 *   - Render high-contrast street/satellite/terrain vector styling.
 *   - Declutter street, highway shield, POI, peak, and settlement labels via
 *     screen-space bounding-box collision checks.
 * Dependencies:
 *   - `../geospatial/americasAtlas.ts`, `../geospatial/worldVectorData.ts`,
 *     `../world/narcoWorldRepo.ts`, `../types.ts`, reconstructionCorrections.ts
 *     and subsurfaceWaterwayPolicy.ts (surface-only map lines).
 * src/ui/mapVectorOverlay.ts — R232 implemented. Canvas draw exports and layer types for ./internalMapRenderer.ts,
 * WGS84 to pixels. Missing evidence retains legacy widths. See tests/canal-constraints.ts,
 * r232-audit.md and CHANGELOG.md. No ownership of hydrology or source edits.
 * Tests archived-subsurface-migration.ts; consolidated-repair-working.md.
 * Invariants:
 *   - Pure 2D canvas drawing from in-memory persistent Layer 2 / embedded data.
 *   - Zero external network requests.
 * Limitations:
 *   - Street-level building footprints cover constructed Belize chunks.
 */

import {isArchivedBuriedOverview,isSubsurfaceWaterway} from '../world/subsurfaceWaterwayPolicy.ts';
import {reconstructOverviewWaterway,reconstructWaterway} from '../world/reconstructionCorrections.ts';
import {getSettlementsInRadius} from '../geospatial/americasAtlas.ts';
import {
  INFRASTRUCTURE_POIS,
  WORLD_BORDERS,
  WORLD_HIGHWAYS,
  WORLD_RIVERS,
} from '../geospatial/worldVectorData.ts';
import {MapBasemapStyle} from '../types.ts';
import {narcoWorldRepo} from '../world/narcoWorldRepo.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';

export interface InternalMapLayerFlags {
  highways: boolean;
  localStreets: boolean;
  rivers: boolean;
  borders: boolean;
  settlements: boolean;
  pois: boolean;
  graticule: boolean;
}

export interface LabelBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export type ProjectFn = (lat: number, lon: number) => [number, number];

function overlapsAny(box: LabelBox, placed: readonly LabelBox[]): boolean {
  for (let i = 0; i < placed.length; i++) {
    const b = placed[i];
    if (!(box.x1 < b.x0 || box.x0 > b.x1 || box.y1 < b.y0 || box.y0 > b.y1)) return true;
  }
  return false;
}

export function strokeLatLonPath(
  ctx: CanvasRenderingContext2D,
  coords: readonly (readonly [number, number])[],
  w: number,
  h: number,
  project: ProjectFn
): void {
  if (coords.length < 2) return;
  ctx.beginPath();
  let anyVis = false;
  for (let i = 0; i < coords.length; i++) {
    const [x, y] = project(coords[i][0], coords[i][1]);
    if (x >= -120 && x <= w + 120 && y >= -120 && y <= h + 120) anyVis = true;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  if (anyVis) ctx.stroke();
}

export function drawBelizeOverviewLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dpr: number,
  zoom: number,
  style: MapBasemapStyle,
  layers: InternalMapLayerFlags,
  project: ProjectFn
): void {
  const ov = narcoWorldRepo.getOverview();
  if (!ov) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (ov.reefs.length > 0 && zoom >= 6.5) {
    ctx.strokeStyle = 'rgba(56, 212, 186, 0.55)';
    ctx.lineWidth = 1.6 * dpr;
    for (const poly of ov.reefs) strokeLatLonPath(ctx, poly, w, h, project);
  }

  ctx.strokeStyle = style === 'street' ? 'rgba(64, 118, 152, 0.85)' : 'rgba(182, 232, 245, 0.72)';
  ctx.lineWidth = (zoom > 12 ? 1.5 : 1.1) * dpr;
  for (const line of ov.coastlines) strokeLatLonPath(ctx, line, w, h, project);

  if (layers.rivers && zoom >= 7.0) {
    ctx.strokeStyle = style === 'street' ? '#58a8d8' : '#4cc2f0';
    ctx.lineWidth = (zoom > 11 ? 2.2 : 1.4) * dpr;
    // Match full canal alignment in the overview as well as the detail layer.
    for (const [i,rw] of ov.waterways.entries()) {
      if(!isArchivedBuriedOverview(rw)) strokeLatLonPath(ctx,reconstructOverviewWaterway(rw,i).coords,w,h,project);
    }
  }

  if (layers.highways && zoom >= 6.5 && zoom < 12.2) {
    for (const hw of ov.highways) {
      const major = hw.highway === 'trunk' || hw.highway === 'primary';
      ctx.strokeStyle = 'rgba(12, 16, 24, 0.65)';
      ctx.lineWidth = (major ? 3.4 : 2.1) * dpr;
      strokeLatLonPath(ctx, hw.coords, w, h, project);
      ctx.strokeStyle = major ? '#f0b23c' : '#e5d49c';
      ctx.lineWidth = (major ? 2.0 : 1.1) * dpr;
      strokeLatLonPath(ctx, hw.coords, w, h, project);
    }
  }
  ctx.restore();
}

export function drawBelizeChunksLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dpr: number,
  zoom: number,
  mPerPx: number,
  style: MapBasemapStyle,
  chunks: readonly NarcoChunkData[],
  activeStreetName: string | null,
  isMinimap: boolean,
  project: ProjectFn
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const seenRoads = new Set<string>();
  const seenWater = new Set<string>();

  for (const chunk of chunks) {
    for (const area of chunk.naturalAreas) {
      if (area.coords.length < 3) continue;
      ctx.beginPath();
      for (let i = 0; i < area.coords.length; i++) {
        const [x, y] = project(area.coords[i][0], area.coords[i][1]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      if (area.kind === 'water' || area.kind === 'lagoon' || area.kind === 'bay') {
        ctx.fillStyle = style === 'street' ? 'rgba(130, 188, 224, 0.72)' : 'rgba(26, 98, 138, 0.55)';
      } else {
        ctx.fillStyle = style === 'street' ? 'rgba(166, 206, 152, 0.42)' : 'rgba(42, 108, 62, 0.25)';
      }
      ctx.fill();
    }
  }

  for (const chunk of chunks) {
    for (const source of chunk.waterways) {
      // Use the same corridor estimates as terrain and exposed bank geometry.
      const ww = reconstructWaterway(source);
      // Underground drains are source records, not exposed surface map lines.
      if (seenWater.has(ww.id)||isSubsurfaceWaterway(ww)) continue;
      seenWater.add(ww.id);
      ctx.strokeStyle =
        ww.kind === 'coastline'
          ? style === 'street'
            ? '#4b8bb8'
            : '#7ce8f5'
          : style === 'street'
            ? '#5caee0'
            : '#48bce8';
      ctx.lineWidth = Math.max(1.2 * dpr, (ww.width / Math.max(0.4, mPerPx)) * dpr * 0.45);
      strokeLatLonPath(ctx, ww.coords, w, h, project);
    }
  }

  if (zoom >= 14.2) {
    ctx.fillStyle = style === 'street' ? 'rgba(182, 174, 162, 0.88)' : 'rgba(226, 232, 240, 0.34)';
    ctx.strokeStyle = style === 'street' ? 'rgba(120, 114, 106, 0.75)' : 'rgba(15, 23, 42, 0.65)';
    ctx.lineWidth = 0.75 * dpr;
    for (const chunk of chunks) {
      for (const b of chunk.buildings) {
        if (b.footprint.length < 3) continue;
        ctx.beginPath();
        for (let i = 0; i < b.footprint.length; i++) {
          const [x, y] = project(b.footprint[i][0], b.footprint[i][1]);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        if (!isMinimap) ctx.stroke();
      }
    }
  }

  const roadLabels: Array<{name: string; x: number; y: number; priority: number}> = [];
  for (const chunk of chunks) {
    for (const road of chunk.roads) {
      if (seenRoads.has(road.id) || road.coords.length < 2) continue;
      seenRoads.add(road.id);
      const isMajor =
        road.highway === 'motorway' ||
        road.highway === 'trunk' ||
        road.highway === 'primary' ||
        road.highway === 'secondary';
      const isActive = Boolean(activeStreetName && road.name === activeStreetName);
      const pxW = Math.max(
        (isMajor ? 2.4 : 1.3) * dpr,
        ((road.width || 6) / Math.max(0.25, mPerPx)) * dpr * 0.72
      );

      ctx.strokeStyle = style === 'street' ? 'rgba(92, 98, 108, 0.6)' : 'rgba(8, 12, 18, 0.82)';
      ctx.lineWidth = pxW + 1.6 * dpr;
      strokeLatLonPath(ctx, road.coords, w, h, project);

      ctx.strokeStyle = isActive
        ? '#f5b83d'
        : road.bridge
          ? '#f09a36'
          : isMajor
            ? style === 'street'
              ? '#f8cf76'
              : '#eab349'
            : style === 'street'
              ? '#ffffff'
              : 'rgba(230, 236, 244, 0.86)';
      ctx.lineWidth = pxW;
      strokeLatLonPath(ctx, road.coords, w, h, project);

      if (!isMinimap && zoom >= 14.8 && road.name && roadLabels.length < 180) {
        const mid = road.coords[Math.floor(road.coords.length / 2)];
        const [mx, my] = project(mid[0], mid[1]);
        if (mx > 40 && mx < w - 40 && my > 75 && my < h - 50) {
          const priority = isActive ? 0 : road.bridge ? 1 : isMajor ? 2 : 3;
          roadLabels.push({name: road.name, x: mx, y: my, priority});
        }
      }
    }
  }

  if (roadLabels.length > 0) {
    roadLabels.sort((a, b) => a.priority - b.priority);
    const placed: LabelBox[] = [];
    const placedByName = new Map<string, Array<{x: number; y: number}>>();
    const minSameNameDist = 220 * dpr;
    ctx.font = `600 ${Math.round(10 * dpr)}px 'Plus Jakarta Sans', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const lbl of roadLabels) {
      const prevLocs = placedByName.get(lbl.name);
      if (
        prevLocs &&
        prevLocs.some((p) => Math.hypot(p.x - lbl.x, p.y - lbl.y) < minSameNameDist)
      ) {
        continue;
      }
      const tw = ctx.measureText(lbl.name).width;
      const box: LabelBox = {
        x0: lbl.x - tw * 0.5 - 8 * dpr,
        y0: lbl.y - 8 * dpr,
        x1: lbl.x + tw * 0.5 + 8 * dpr,
        y1: lbl.y + 8 * dpr,
      };
      if (overlapsAny(box, placed)) continue;
      placed.push(box);
      if (prevLocs) prevLocs.push({x: lbl.x, y: lbl.y});
      else placedByName.set(lbl.name, [{x: lbl.x, y: lbl.y}]);
      ctx.lineWidth = 2.6 * dpr;
      ctx.strokeStyle = style === 'street' ? 'rgba(255,255,255,0.92)' : 'rgba(8,12,18,0.92)';
      ctx.strokeText(lbl.name, lbl.x, lbl.y);
      ctx.fillStyle = style === 'street' ? '#1e293b' : '#f1f5f9';
      ctx.fillText(lbl.name, lbl.x, lbl.y);
    }
  }
  ctx.restore();
}

export function drawGlobalVectorsLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dpr: number,
  centerLat: number,
  centerLon: number,
  zoom: number,
  halfSpanM: number,
  style: MapBasemapStyle,
  layers: InternalMapLayerFlags,
  isMinimap: boolean,
  project: ProjectFn
): void {
  if (layers.graticule && !isMinimap) {
    const step = zoom < 4 ? 15 : zoom < 6 ? 5 : zoom < 9 ? 1 : zoom < 12 ? 0.25 : 0.05;
    ctx.save();
    ctx.strokeStyle = style === 'street' ? 'rgba(15, 23, 42, 0.16)' : 'rgba(200, 224, 246, 0.16)';
    ctx.lineWidth = 1 * dpr;
    for (let lat = Math.floor((centerLat - 40) / step) * step; lat <= centerLat + 40; lat += step) {
      if (lat < -84 || lat > 84) continue;
      const [, y] = project(lat, centerLon);
      if (y < 0 || y > h) continue;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let lon = Math.floor((centerLon - 60) / step) * step; lon <= centerLon + 60; lon += step) {
      const [x] = project(centerLat, lon);
      if (x < 0 || x > w) continue;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (layers.borders) {
    ctx.save();
    ctx.strokeStyle = style === 'street' ? 'rgba(51, 65, 85, 0.45)' : 'rgba(226, 234, 245, 0.56)';
    ctx.lineWidth = 1.4 * dpr;
    ctx.setLineDash([6 * dpr, 5 * dpr]);
    for (const b of WORLD_BORDERS) strokeLatLonPath(ctx, b.points, w, h, project);
    ctx.restore();
  }

  if (layers.rivers && zoom <= 11.5) {
    ctx.save();
    ctx.strokeStyle = style === 'street' ? 'rgba(72, 162, 214, 0.72)' : 'rgba(66, 178, 224, 0.72)';
    for (const river of WORLD_RIVERS) {
      ctx.lineWidth = (river.widthClass === 3 ? 2.4 : 1.5) * dpr;
      strokeLatLonPath(ctx, river.points, w, h, project);
    }
    ctx.restore();
  }

  if (layers.highways && zoom <= 11.8) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const hw of WORLD_HIGHWAYS) {
      if (halfSpanM > 4_000_000 && hw.tier === 'regional') continue;
      const bw = hw.tier === 'intercontinental' ? 2.8 : 2.0;
      ctx.strokeStyle = 'rgba(8, 12, 18, 0.65)';
      ctx.lineWidth = (bw + 1.4) * dpr;
      strokeLatLonPath(ctx, hw.points, w, h, project);
      ctx.strokeStyle = hw.tier === 'intercontinental' ? '#f09a36' : '#e5b84b';
      ctx.lineWidth = bw * dpr;
      strokeLatLonPath(ctx, hw.points, w, h, project);
    }
    ctx.restore();
  }
}

export function drawAtlasLabelsLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dpr: number,
  centerLat: number,
  centerLon: number,
  zoom: number,
  halfSpanM: number,
  layers: InternalMapLayerFlags,
  project: ProjectFn
): void {
  const placed: LabelBox[] = [];

  if (layers.pois) {
    ctx.save();
    ctx.font = `600 ${Math.round(9.5 * dpr)}px 'JetBrains Mono', monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const poi of INFRASTRUCTURE_POIS) {
      const [x, y] = project(poi.latDeg, poi.lonDeg);
      if (x < 24 * dpr || x > w - 24 * dpr || y < 74 * dpr || y > h - 42 * dpr) continue;
      const r = 3.8 * dpr;
      ctx.fillStyle = poi.kind === 'airport' ? '#7ce8f5' : poi.kind === 'reef' ? '#34d399' : '#fbbf24';
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      if (halfSpanM < 1_400_000) {
        const tag = poi.code ? `${poi.code} · ${poi.name}` : poi.name;
        const tw = ctx.measureText(tag).width;
        const box = {x0: x + 6 * dpr, y0: y - 8 * dpr, x1: x + 12 * dpr + tw, y1: y + 8 * dpr};
        if (!overlapsAny(box, placed)) {
          placed.push(box);
          ctx.lineWidth = 2.6 * dpr;
          ctx.strokeStyle = 'rgba(6,10,16,0.92)';
          ctx.strokeText(tag, x + 8 * dpr, y);
          ctx.fillStyle = '#cbeeff';
          ctx.fillText(tag, x + 8 * dpr, y);
        }
      }
    }
    ctx.restore();
  }

  if (!layers.settlements) return;
  const ov = narcoWorldRepo.getOverview();
  const candidates: Array<{name: string; kind: string; lat: number; lon: number}> = [];

  if (ov && zoom >= 7.0) {
    for (const s of ov.settlements) {
      if (zoom < 9.5 && s.kind !== 'city' && s.kind !== 'town') continue;
      candidates.push({name: s.name, kind: s.kind, lat: s.lat, lon: s.lon});
    }
    if (zoom >= 8.2) {
      for (const p of ov.peaks) {
        candidates.push({
          name: p.eleMeters ? `${p.name} (${Math.round(p.eleMeters)}m)` : p.name,
          kind: 'peak',
          lat: p.lat,
          lon: p.lon,
        });
      }
    }
  }

  for (const item of getSettlementsInRadius(centerLat, centerLon, halfSpanM * 1.4, 55)) {
    if (halfSpanM > 2_500_000 && (item.settlement.kind === 'village' || item.settlement.kind === 'town')) {
      continue;
    }
    candidates.push({
      name: item.settlement.name,
      kind: item.settlement.kind,
      lat: item.settlement.latDeg,
      lon: item.settlement.lonDeg,
    });
  }

  ctx.save();
  for (const c of candidates) {
    const [x, y] = project(c.lat, c.lon);
    if (x < 28 * dpr || x > w - 28 * dpr || y < 74 * dpr || y > h - 46 * dpr) continue;
    const isMajor = c.kind === 'capital' || c.kind === 'city';
    const fontSize = Math.round((isMajor ? 12 : 10.5) * dpr);
    ctx.font = `${isMajor ? 700 : 600} ${fontSize}px 'Plus Jakarta Sans', sans-serif`;
    const tw = ctx.measureText(c.name).width;
    const box: LabelBox = {
      x0: x - tw * 0.5 - 5 * dpr,
      y0: y + 4 * dpr,
      x1: x + tw * 0.5 + 5 * dpr,
      y1: y + fontSize + 10 * dpr,
    };
    if (overlapsAny(box, placed)) continue;
    placed.push(box);

    ctx.beginPath();
    ctx.arc(x, y, (isMajor ? 4 : 2.8) * dpr, 0, Math.PI * 2);
    ctx.fillStyle = c.kind === 'peak' ? '#64d9eb' : isMajor ? '#e5a93c' : '#f3f5f8';
    ctx.fill();
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = 1.3 * dpr;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 3 * dpr;
    ctx.strokeStyle = 'rgba(6,10,16,0.92)';
    ctx.strokeText(c.name, x, y + 6 * dpr);
    ctx.fillStyle = isMajor ? '#f8d88a' : '#f3f5f8';
    ctx.fillText(c.name, x, y + 6 * dpr);
  }
  ctx.restore();
}

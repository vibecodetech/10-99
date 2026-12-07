/**
 * File: src/ui/internalMapRenderer.ts — internal vector and baked raster map renderer
 * Layer UI; owns canvas caches and drawing only; consumers fullMapView.ts, minimapView.ts.
 * Public InternalMapRenderer, InternalMapRenderParams; WGS84 degrees/pixels.
 * R99: inspection prefetch never sets physical demand. Missing fine chunks use
 * existing overview layers; no external map requests. Tests chunk-inspection-demand.ts;
 * knowledge persistence.md, hierarchical-world-streaming.md; browser draw unverified.
 *
 * Purpose:
 *   Composes NARCO's global relief basemap, baked Layer 2 Belize regional
 *   rasters (`belize_albedo.png` / `belize_relief.png`), and persistent native
 *   vector overlays for both the Full-Screen NARCO Earth Atlas and HUD Minimap.
 * Responsibilities:
 *   - Project WGS84 coordinates into continuous Web Mercator viewport pixels.
 *   - Render cached offscreen global relief for `Street`, `Satellite`, and
 *     `Terrain` views and composite NARCO's baked regional rasters.
 *   - Delegate vector geometry and decluttered labels to `mapVectorOverlay.ts`.
 * Dependencies:
 *   - `../geospatial/mercatorMath.ts`, `../geospatial/geospatialPipeline.ts`,
 *     `../world/narcoWorldRepo.ts`, `./mapVectorOverlay.ts`, `../types.ts`.
 * Invariants:
 *   - ZERO external map tile URLs; 100% immune to external provider blocks.
 * v0.1.40: mercatorViewport.ts prepares shared per-frame projection; no geometry reduction.
 * Test: tests/terrain-atlas-query-parity.ts; real frame-time acceptance pending.
 * Limitations:
 *   - Street-level building footprints cover constructed Belize chunks.
 */

import {prepareMercatorViewport} from '../geospatial/mercatorViewport.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {
  latLonToWorldPixel,
  metersPerPixelAtLat,
  worldPixelToLatLon,
} from '../geospatial/mercatorMath.ts';
import {MapBasemapStyle} from '../types.ts';
import {narcoWorldRepo} from '../world/narcoWorldRepo.ts';
import {
  drawAtlasLabelsLayer,
  drawBelizeChunksLayer,
  drawBelizeOverviewLayer,
  drawGlobalVectorsLayer,
  type InternalMapLayerFlags,
} from './mapVectorOverlay.ts';

export type {InternalMapLayerFlags};

export interface InternalMapRenderParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dpr: number;
  centerLat: number;
  centerLon: number;
  zoom: number;
  style: MapBasemapStyle;
  rotationRad?: number;
  layers: InternalMapLayerFlags;
  activeStreetName?: string | null;
  isMinimap?: boolean;
}

export class InternalMapRenderer {
  private readonly baseCanvas: HTMLCanvasElement;
  private readonly baseCtx: CanvasRenderingContext2D;
  private readonly baseImg: ImageData;
  private readonly baseW = 144;
  private readonly baseH = 96;
  private lastBaseKey = '';

  constructor(private readonly pipeline: GeospatialPipeline) {
    this.baseCanvas = document.createElement('canvas');
    this.baseCanvas.width = this.baseW;
    this.baseCanvas.height = this.baseH;
    const ctx = this.baseCanvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize internal map base canvas');
    this.baseCtx = ctx;
    this.baseImg = ctx.createImageData(this.baseW, this.baseH);
  }

  projectToScreen(
    lat: number,
    lon: number,
    centerLat: number,
    centerLon: number,
    zoom: number,
    w: number,
    h: number,
    dpr: number
  ): [number, number] {
    return prepareMercatorViewport(centerLat,centerLon,zoom,w,h,dpr)(lat,lon);
  }

  render(params: InternalMapRenderParams): void {
    const {
      ctx,
      width: w,
      height: h,
      dpr,
      centerLat,
      centerLon,
      zoom,
      style,
      rotationRad = 0,
      layers,
      activeStreetName = null,
      isMinimap = false,
    } = params;

    // All vector/label vertices reuse invariant viewport math for this draw.
    const project=prepareMercatorViewport(centerLat,centerLon,zoom,w,h,dpr);

    ctx.save();
    if (rotationRad !== 0) {
      ctx.translate(w * 0.5, h * 0.5);
      ctx.rotate(rotationRad);
      ctx.translate(-w * 0.5, -h * 0.5);
    }

    this.drawGlobalBaseRaster(ctx, w, h, dpr, centerLat, centerLon, zoom, style, isMinimap);
    this.drawBakedBelizeRaster(ctx, w, h, style, project);

    const mPerPx = metersPerPixelAtLat(centerLat, zoom);
    const halfSpanM = mPerPx * (Math.max(w, h) / Math.max(1, dpr)) * 0.5;

    drawGlobalVectorsLayer(
      ctx,
      w,
      h,
      dpr,
      centerLat,
      centerLon,
      zoom,
      halfSpanM,
      style,
      layers,
      isMinimap,
      project
    );
    drawBelizeOverviewLayer(ctx, w, h, dpr, zoom, style, layers, project);

    if (layers.localStreets && zoom >= 11.2 && narcoWorldRepo.isInsideBelize(centerLat, centerLon)) {
      const radiusCells = isMinimap ? 1 : zoom < 13.5 ? 2 : 1;
      // Both atlas and minimap request optional detail, not physical ownership.
      const chunks = narcoWorldRepo.getInspectionChunksAround(centerLat, centerLon, radiusCells);
      drawBelizeChunksLayer(
        ctx,
        w,
        h,
        dpr,
        zoom,
        mPerPx,
        style,
        chunks,
        activeStreetName,
        isMinimap,
        project
      );
    }

    ctx.restore();

    if (!isMinimap) {
      drawAtlasLabelsLayer(ctx, w, h, dpr, centerLat, centerLon, zoom, halfSpanM, layers, project);
    }
  }

  private drawGlobalBaseRaster(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    dpr: number,
    centerLat: number,
    centerLon: number,
    zoom: number,
    style: MapBasemapStyle,
    isMinimap: boolean
  ): void {
    const padScale = isMinimap ? 1.45 : 1.0;
    const drawW = w * padScale;
    const drawH = h * padScale;
    const key = `${style}_${centerLat.toFixed(3)}_${centerLon.toFixed(3)}_${zoom.toFixed(2)}_${Math.round(drawW / 32)}`;

    if (key !== this.lastBaseKey) {
      this.lastBaseKey = key;
      const c = latLonToWorldPixel(centerLat, centerLon, zoom);
      const cssW = drawW / Math.max(1, dpr);
      const cssH = drawH / Math.max(1, dpr);
      const data = this.baseImg.data;

      for (let gy = 0; gy < this.baseH; gy++) {
        const wy = c.y + ((gy / (this.baseH - 1)) - 0.5) * cssH;
        for (let gx = 0; gx < this.baseW; gx++) {
          const wx = c.x + ((gx / (this.baseW - 1)) - 0.5) * cssW;
          const {lat, lon} = worldPixelToLatLon(wx, wy, zoom);
          const s = this.pipeline.sampleTerrain(lat, lon, false);
          const idx = (gy * this.baseW + gx) * 4;

          if (style === 'street') {
            if (s.elevationMeters >= 0) {
              const elevTint = Math.min(18, s.elevationMeters * 0.008);
              data[idx] = 232 - elevTint * 0.4;
              data[idx + 1] = 231 - elevTint * 0.3;
              data[idx + 2] = 221 - elevTint * 0.7;
            } else {
              const t = Math.min(1, -s.elevationMeters / 2200);
              data[idx] = 152 - t * 44;
              data[idx + 1] = 198 - t * 46;
              data[idx + 2] = 226 - t * 34;
            }
          } else if (style === 'terrain') {
            if (s.elevationMeters >= 0) {
              const t = Math.min(1, s.elevationMeters / 2200);
              data[idx] = 152 + t * 72;
              data[idx + 1] = 188 - t * 18;
              data[idx + 2] = 136 + t * 52;
            } else {
              const t = Math.min(1, -s.elevationMeters / 3000);
              data[idx] = 56 - t * 34;
              data[idx + 1] = 132 - t * 72;
              data[idx + 2] = 178 - t * 84;
            }
          } else if (s.elevationMeters >= 0) {
            data[idx] = Math.min(255, Math.pow(Math.max(0, s.colorR), 0.4545) * 182);
            data[idx + 1] = Math.min(255, Math.pow(Math.max(0, s.colorG), 0.4545) * 194);
            data[idx + 2] = Math.min(255, Math.pow(Math.max(0, s.colorB), 0.4545) * 176);
          } else {
            const t = Math.min(1, -s.elevationMeters / 2600);
            data[idx] = 18 - t * 11;
            data[idx + 1] = 74 - t * 46;
            data[idx + 2] = 108 - t * 56;
          }
          data[idx + 3] = 255;
        }
      }
      this.baseCtx.putImageData(this.baseImg, 0, 0);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.baseCanvas, (w - drawW) * 0.5, (h - drawH) * 0.5, drawW, drawH);
  }

  private drawBakedBelizeRaster(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    style: MapBasemapStyle,
    project: (lat: number, lon: number) => [number, number]
  ): void {
    const reg = narcoWorldRepo.getBelizeRegion();
    if (!reg) return;
    const img = narcoWorldRepo.getBakedRaster(style === 'satellite' ? 'albedo' : 'relief');
    if (!img) return;

    const b = reg.geographicalCoverage.bounds;
    const [x0, y0] = project(b.maxLat, b.minLon);
    const [x1, y1] = project(b.minLat, b.maxLon);
    if (x1 < -50 || x0 > w + 50 || y1 < -50 || y0 > h + 50) return;

    ctx.save();
    ctx.globalAlpha = style === 'street' ? 0.34 : 0.94;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, x0, y0, x1 - x0, y1 - y0);
    ctx.restore();
  }
}

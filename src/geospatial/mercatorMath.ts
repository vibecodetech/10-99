/**
 * NARCO System B — Pure Web Mercator Projection Math
 *
 * Purpose:
 *   Provides deterministic EPSG:3857 Web Mercator pixel/world coordinate
 *   conversions shared by the internal NARCO Earth Atlas and Minimap.
 * Responsibilities:
 *   - Convert WGS84 `(lat, lon)` to/from fractional Web Mercator tile & world
 *     pixel coordinates at any continuous zoom level.
 *   - Compute meters-per-pixel scale factors at arbitrary latitude and zoom.
 * Dependencies:
 *   - None (pure math; zero network or tile-server code).
 * Invariants:
 *   - Latitude clamped to `[-85.05112878, +85.05112878]` to prevent singularities.
 *   - Longitude normalized cleanly across the antimeridian.
 * Limitations:
 *   - Intended solely for 2D Atlas/Minimap projections; 3D Earth always uses
 *     true WGS84 ECEF ellipsoidal coordinates.
 */

export type MapLayerStyle = 'street' | 'satellite' | 'terrain';

const MAX_MERCATOR_LAT = 85.05112878;

export function clampMercatorLat(lat: number): number {
  return Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, lat));
}

export function normalizeLon(lon: number): number {
  let wrapped = ((lon + 180) % 360 + 360) % 360 - 180;
  if (wrapped === -180 && lon > 0) wrapped = 180;
  return wrapped;
}

export function latLonToWorldPixel(
  lat: number,
  lon: number,
  zoom: number
): {x: number; y: number} {
  const clamped = clampMercatorLat(lat);
  const scale = 256 * Math.pow(2, zoom);
  const x = ((lon + 180) / 360) * scale;
  const sinLat = Math.sin((clamped * Math.PI) / 180);
  const y =
    (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return {x, y};
}

export function worldPixelToLatLon(
  x: number,
  y: number,
  zoom: number
): {lat: number; lon: number} {
  const scale = 256 * Math.pow(2, zoom);
  const lon = normalizeLon((x / scale) * 360 - 180);
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return {lat: clampMercatorLat(lat), lon};
}

export function metersPerPixelAtLat(lat: number, zoom: number): number {
  const cosLat = Math.max(0.05, Math.cos((lat * Math.PI) / 180));
  return (156543.03392804097 * cosLat) / Math.pow(2, zoom);
}

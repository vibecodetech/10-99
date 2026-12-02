/**
 * File: scripts/narco/elevationDetailPolicy.mjs — acquisition sampling policy.
 * L1/L2 construction only. Owns resolution choices, tile halo and metadata;
 * does not download, resample terrain, convert vertical datum or assert survey
 * accuracy. Depends on no modules. Consumers sourceArchive.mjs and
 * elevationBaker.mjs; tests/terrain-source-detail.mjs. WGS84 latitude degrees,
 * Web Mercator tile indices, ground sample spacing metres. Deterministic.
 * Mapzen provider documents zoom 0–15 and global 30m SRTM input; actual local
 * source and vertical accuracy require independent provenance. Z13 samples
 * near/below the nominal source spacing, not a claim of 18m native accuracy.
 * Keep national coarse baseline separate from city refinement. No runtime IO.
 * Knowledge world-reconstruction.md; status staged; no version change.
 */
export const NATIONAL_TERRARIUM_ZOOM = 8;
export const CITY_TERRARIUM_ZOOM = 13;
export const CITY_GRID_SAMPLES = 512;
const MERCATOR_EARTH_CIRCUMFERENCE_M = 2 * Math.PI * 6378137;

/** Ground spacing of the delivered raster, not source measurement accuracy. */
export function tilePixelSpacingM(latDeg, zoom) {
  if (!Number.isFinite(latDeg) || Math.abs(latDeg) > 85.051129 || !Number.isInteger(zoom) || zoom < 0 || zoom > 15) throw new RangeError('Invalid Terrarium sample specification');
  return MERCATOR_EARTH_CIRCUMFERENCE_M * Math.cos(latDeg * Math.PI / 180) / (256 * 2 ** zoom);
}

/** One native tile halo enables interpolation through tile boundaries.
 * Deterministic and duplicate-free; wrap longitude, clamp Mercator latitude. */
export function withTileHalo(tiles) {
  const out = new Map();
  for (const {z, x, y} of tiles) {
    if (!Number.isInteger(z) || z < 0 || z > 15) throw new RangeError('Invalid terrain tile zoom');
    const n = 2 ** z;
    if (![x,y].every(v=>Number.isInteger(v)&&v>=0&&v<n)) throw new RangeError('Invalid terrain tile index');
    for (let dx=-1;dx<=1;dx++) for (let dy=-1;dy<=1;dy++) {
      const xx=(x+dx+n)%n, yy=y+dy;
      if (yy<0||yy>=n) continue;
      out.set(`${z}/${xx}/${yy}`,{z,x:xx,y:yy});
    }
  }
  return [...out.values()].sort((a,b)=>a.z-b.z||a.x-b.x||a.y-b.y);
}

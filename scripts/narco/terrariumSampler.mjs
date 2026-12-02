/**
 * File: scripts/narco/terrariumSampler.mjs — continuous archived DEM sampling.
 * L1 -> L2 processing; owns decoded tile references only, no network,
 * source writes, grid persistence, datum correction or surveyed terrain claims.
 * Depends on no modules; decoded RGBA tile contract from pngCodec.mjs.
 * Consumer elevationBaker.mjs; tests/terrain-source-detail.mjs.
 * Public TerrariumSampler.sample and samplePixel. EPSG:4326 inputs, Web
 * Mercator raster coordinates and encoded metres. Retains existing pixel
 * coordinate convention pending provider registration verification.
 * Four samples use neighboring actual tiles at boundaries; never clamp at
 * an internal tile edge, silently switch required zoom or fabricate zero.
 * Missing/corrupt/conflicting tiles fail explicitly. Deterministic; no IO.
 * Knowledge world-reconstruction.md; status staged; no version change.
 */
const TILE_SIZE = 256;
const MAX_MERCATOR_LAT = 85.0511287798066;

/** Same established pixel coordinate convention, now across the tile grid. */
function latLonToPixelFloat(lat, lon, zoom) {
  if (!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>MAX_MERCATOR_LAT||Math.abs(lon)>180) throw new RangeError('Invalid terrain sample coordinate');
  const n=2**zoom*TILE_SIZE, r=lat*Math.PI/180;
  return {x:(lon+180)/360*n,y:(1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*n};
}

export class TerrariumSampler {
  #tiles = new Map();
  constructor(tiles) {
    // The caller decodes every requested archive tile before constructing us.
    for (const {z,x,y,width,height,data} of tiles) {
      if (!Number.isInteger(z)||z<0||z>15||![x,y].every(v=>Number.isInteger(v)&&v>=0&&v<2**z)||width!==TILE_SIZE||height!==TILE_SIZE||!(data instanceof Uint8Array)||data.length!==TILE_SIZE*TILE_SIZE*4) throw new Error('Invalid decoded Terrarium tile '+z+'/'+x+'/'+y);
      const key=`${z}/${x}/${y}`;
      if (this.#tiles.has(key)) throw new Error('Duplicate Terrarium tile '+key);
      this.#tiles.set(key,data);
    }
  }

  /** Exact encoded sample in the global pixel lattice. At the antimeridian
   * x wraps, and only the true outer Mercator latitude limit clamps. */
  samplePixel(zoom, x, y) {
    if (!Number.isInteger(zoom)||zoom<0||zoom>15||![x,y].every(Number.isSafeInteger)) throw new RangeError('Invalid Terrarium pixel');
    const n=TILE_SIZE*2**zoom;
    const px=(x%n+n)%n,py=Math.max(0,Math.min(n-1,y));
    const tx=Math.floor(px/TILE_SIZE),ty=Math.floor(py/TILE_SIZE),key=`${zoom}/${tx}/${ty}`;
    const data=this.#tiles.get(key);
    if (!data) throw new Error('Missing required Terrarium tile '+key);
    const i=((py%TILE_SIZE)*TILE_SIZE+px%TILE_SIZE)*4;
    if (data[i+3]!==255) throw new Error('Invalid/no-data Terrarium pixel '+key+' '+px+'/'+py);
    return data[i]*256+data[i+1]+data[i+2]/256-32768;
  }

  /** Interpolate all actual neighboring source samples at an explicit zoom.
   * Exact pixel coordinates do not require a zero-weight neighbor. */
  sample(lat,lon,zoom) {
    if (!Number.isInteger(zoom)||zoom<0||zoom>15) throw new RangeError('Required terrain zoom missing or invalid');
    const {x,y}=latLonToPixelFloat(lat,lon,zoom);
    const x0=Math.floor(x),y0=Math.floor(y),fx=x-x0,fy=y-y0;
    const h00=this.samplePixel(zoom,x0,y0);
    const h10=fx===0?h00:this.samplePixel(zoom,x0+1,y0);
    const h01=fy===0?h00:this.samplePixel(zoom,x0,y0+1);
    const h11=fy===0?h10:fx===0?h01:this.samplePixel(zoom,x0+1,y0+1);
    return (h00*(1-fx)+h10*fx)*(1-fy)+(h01*(1-fx)+h11*fx)*fy;
  }
}

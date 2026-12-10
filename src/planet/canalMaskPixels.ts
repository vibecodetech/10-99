/**
 * File: src/planet/canalMaskPixels.ts — CPU mirror of the local canal mask.
 * L3 raster contract; packs red-channel discard decisions into a bitset.
 * No geometry, canvas drawing, hydrology, terrain authority or GPU ownership.
 * Consumer localCanalMask.ts; tests/local-canal-mask-transaction.ts.
 * Public CanalMaskPixels; east/south metres, pixel rows, nearest/clamped UV.
 * Fixed finite extent; deterministic; rejects malformed buffers before use.
 * Mirrors red > 0.5 with flipY=false; GPU precision at pixel boundaries unverified.
 * Knowledge unified-construction.md; CHANGELOG R96. Candidate.
 */
export class CanalMaskPixels {
  private readonly bits:Uint8Array;
  constructor(private readonly side:number,private readonly halfM:number,rgba:Uint8ClampedArray){
    if(!Number.isSafeInteger(side)||side<1||side>2048||!Number.isFinite(halfM)||halfM<=0||rgba.length!==side*side*4)
      throw new RangeError('Invalid canal mask pixels');
    this.bits=new Uint8Array(Math.ceil(side*side/8));
    // Match normalized unsigned-byte red > .5 without retaining full RGBA bytes.
    for(let i=0;i<side*side;i++)if(rgba[i*4]>=128)this.bits[i>>3]|=1<<(i&7);
  }
  contains(eastM:number,southM:number):boolean{
    if(!Number.isFinite(eastM)||!Number.isFinite(southM))throw new RangeError('Invalid canal mask query');
    // The CanvasTexture uses nearest filtering, clamped wrapping, and flipY=false.
    const pixel=(m:number)=>Math.max(0,Math.min(this.side-1,Math.floor((m/(2*this.halfM)+.5)*this.side)));
    const index=pixel(southM)*this.side+pixel(eastM);
    return (this.bits[index>>3]&(1<<(index&7)))!==0;
  }
}

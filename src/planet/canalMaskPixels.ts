/**
 * src/planet/canalMaskPixels.ts — L3 CPU terrain discard query.
 * CanalMaskPixels borrows the immutable ./canalMaskDistance.ts R8 array
 * from ./localCanalMask.ts. No geometry, allocation per query or GPU state.
 * contains uses east/south metres, unflipped clamped normalized UVs and
 * linear filtering. Invalid buffers/queries throw. Deterministic double
 * arithmetic, GPU rounding can differ at threshold. Implemented R239.
 * tests/local-canal-mask-transaction.ts, tests/canal-edge-continuity.ts,
 * artifacts/r239-audit.md (sampling decision), CHANGELOG.md.
 */
export class CanalMaskPixels {
 constructor(private readonly side:number,private readonly halfM:number,private readonly red:Uint8Array){
  if(!Number.isSafeInteger(side)||side<1||side>2048||!Number.isFinite(halfM)||halfM<=0||red.length!==side*side)
   throw new RangeError('Invalid canal mask pixels');
 }
 /** Clamp the continuous centre coordinate before choosing interpolation taps. */
 private pixel(m:number):number{
  return Math.max(0,Math.min(this.side-1,(m/(2*this.halfM)+.5)*this.side-.5));
 }
 contains(eastM:number,southM:number):boolean{
  if(!Number.isFinite(eastM)||!Number.isFinite(southM))throw new RangeError('Invalid canal mask query');
  const x=this.pixel(eastM),y=this.pixel(southM),i=Math.floor(x),j=Math.floor(y);
  const a=j*this.side,b=Math.min(j+1,this.side-1)*this.side,k=Math.min(i+1,this.side-1);
  const dx=x-i,dy=y-j,r=this.red;
  // Match both shaders' strict normalized red > 0.5 after interpolation.
  const top=r[a+i]*(1-dx)+r[a+k]*dx,bottom=r[b+i]*(1-dx)+r[b+k]*dx;
  return top*(1-dy)+bottom*dy>127.5;
 }
}

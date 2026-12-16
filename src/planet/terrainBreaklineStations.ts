/**
 * src/planet/terrainBreaklineStations.ts — finite terrain edge intersections.
 * L3 pure chart geometry; owns intersection stations, not elevations or meshes.
 * No runtime dependencies. Consumer terrainBreaklineTopology.ts and
 * tests/terrain-breakline-topology.ts. East/south metres and unitless stations.
 * Exact finite segments (within floating arithmetic), including collinear ends.
 * Paired 1 mm samples reuse R247's 2 mm transition width; not survey accuracy.
 * Deterministic; invalid or zero-length chart edge throws. No source mutation.
 * R248 candidate; artifacts/r248-breakline-audit.md and CHANGELOG.md.
 */
export type BreaklinePoint=readonly [number,number];
export type BreaklineRing=readonly BreaklinePoint[];
export type BreaklineTriangle=readonly [BreaklinePoint,BreaklinePoint,BreaklinePoint];
const cross=(ax:number,az:number,bx:number,bz:number)=>ax*bz-az*bx;
const EPS=1e-10;

/** Return every finite edge/ring intersection, including overlap endpoints.
 * A supporting-line intersection outside either segment is not a constraint. */
export function finiteBreaklineStations(a:BreaklinePoint,b:BreaklinePoint,rings:readonly BreaklineRing[]):number[]{
 const dx=b[0]-a[0],dz=b[1]-a[1],len2=dx*dx+dz*dz;
 if(![...a,...b,len2].every(Number.isFinite)||len2<=0)throw RangeError('Invalid breakline query edge');
 const hits:number[]=[];
 const admit=(t:number)=>{if(t>=-EPS&&t<=1+EPS)hits.push(Math.max(0,Math.min(1,t)));};
 for(const ring of rings){
  if(ring.length<3||ring.some(p=>!p.every(Number.isFinite)))throw RangeError('Invalid terrain breakline ring');
  for(let i=0;i<ring.length;i++){
   const p=ring[i],q=ring[(i+1)%ring.length],ex=q[0]-p[0],ez=q[1]-p[1];
   if(ex===0&&ez===0)continue;
   const px=p[0]-a[0],pz=p[1]-a[1],den=cross(dx,dz,ex,ez);
   const scale=Math.sqrt(len2)*Math.hypot(ex,ez);
   if(Math.abs(den)>EPS*scale){
    const u=cross(px,pz,dx,dz)/den;
    if(u>=-EPS&&u<=1+EPS)admit(cross(px,pz,ex,ez)/den);
   }else if(Math.abs(cross(px,pz,dx,dz))<=EPS*Math.sqrt(len2)){
    // Collinear overlap is a finite interval, not an infinite line.
    const t0=(px*dx+pz*dz)/len2,t1=((q[0]-a[0])*dx+(q[1]-a[1])*dz)/len2;
    const lo=Math.max(0,Math.min(t0,t1)),hi=Math.min(1,Math.max(t0,t1));
    if(hi>=lo){admit(lo);admit(hi);}
   }
  }
 }
 return [...new Set(hits)].sort((a,b)=>a-b).filter((v,i,all)=>i===0||v-all[i-1]>EPS);
}

/** Sample both sides of each intersection, never stepping over the next one.
 * Equal endpoint labels cannot hide a narrow intervening wet/dry interval. */
export function breaklineSideStations(hits:readonly number[],length:number):number[]{
 if(!Number.isFinite(length)||length<=0||hits.some((v,i)=>!Number.isFinite(v)||v<0||v>1||(i>0&&v<=hits[i-1])))
  throw RangeError('Invalid breakline station sequence');
 const result:number[]=[];
 for(let i=0;i<hits.length;i++){
  const t=hits[i],lo=i===0?0:hits[i-1],hi=i===hits.length-1?1:hits[i+1];
  // Use a quarter of an adjacent short interval to retain two distinct sides.
  if(t>lo)result.push(t-Math.min(.001/length,(t-lo)/4));
  if(t<hi)result.push(t+Math.min(.001/length,(hi-t)/4));
 }
 return result;
}

/** A wholly enclosed convex ring supplies an interior witness even when no
 * original triangle edge crosses it. Return null for external or edge points. */
export function enclosedBreaklineWitness(t:BreaklineTriangle,rings:readonly BreaklineRing[]):BreaklinePoint|null{
 const inside=(p:BreaklinePoint)=>{
  const signs=t.map((a,i)=>{const b=t[(i+1)%3];return cross(b[0]-a[0],b[1]-a[1],p[0]-a[0],p[1]-a[1]);});
  return signs.every(v=>v>EPS)||signs.every(v=>v<-EPS);
 };
 for(const ring of rings){
  if(!ring.every(inside))continue;
  const p:BreaklinePoint=[ring.reduce((s,q)=>s+q[0],0)/ring.length,ring.reduce((s,q)=>s+q[1],0)/ring.length];
  if(inside(p))return p;
 }
 return null;
}

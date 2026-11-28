/**
 * Purpose: interpolate physical elevation on actual deck triangles, not rounded strip caps.
 * Responsibilities: pure barycentric point-in-triangle and elevation query.
 * Non-responsibilities: mesh generation, registration or terrain sampling.
 * Dependencies: none. Units: degrees for coordinates and metres ASL.
 * Invariants: points outside triangles have no support; degenerate triangles are skipped.
 * Limitations: local geographical interpolation, no ceiling or volumetric collision.
 */
export type DeckVertex=readonly [lat:number,lon:number,elev:number];
export type DeckTriangle=readonly [DeckVertex,DeckVertex,DeckVertex];
export function deckTriangleElevation(triangles:readonly DeckTriangle[],lat:number,lon:number):number|null{
 let best:number|null=null;
 for(const [a,b,c] of triangles){
  // Subtract origin before multiplying to avoid cancellation at longitude ~ -88 degrees.
  const ax=a[1]-lon,ay=a[0]-lat,bx=b[1]-lon,by=b[0]-lat,cx=c[1]-lon,cy=c[0]-lat;
  const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
  if(Math.abs(det)<1e-16)continue;
  const u=(-ax*(cy-ay)+ay*(cx-ax))/det,v=((bx-ax)*(-ay)+(by-ay)*ax)/det;
  if(u < -1e-7 || v < -1e-7 || u+v > 1+1e-7)continue;
  const y=a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);
  if(best===null||y>best)best=y;
 }
 return best;
}

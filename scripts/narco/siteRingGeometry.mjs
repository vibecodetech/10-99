/**
 * File: scripts/narco/siteRingGeometry.mjs — validate a native closed source outline.
 * L1→L2 pure geometry; owns temporary edge bounds. Depends on no modules.
 * Consumer siteSourceEvidence.mjs; tests site-source-evidence.mjs. WGS84
 * degrees, planar local source chart, no antimeridian-spanning buildings.
 * Reject repeated nonclosing vertices, zero edges, self contacts/crossings,
 * reversed adjacent collinear edges and zero area before legacy solid use.
 * Deterministic sweep, bounded comparisons; large unsupported rings fail
 * explicitly rather than silently skipping validation. No survey, mesh, IO.
 * Knowledge notes/continuation.md. Status staged.
 */
const EPS=0; // Native source coordinates are preserved; no arbitrary gap tolerance.
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const on=(a,b,c)=>cross(a,b,c)===EPS&&c[0]>=Math.min(a[0],b[0])&&c[0]<=Math.max(a[0],b[0])&&c[1]>=Math.min(a[1],b[1])&&c[1]<=Math.max(a[1],b[1]);
const opposite=(a,b)=>(a<0&&b>0)||(a>0&&b<0);
function contact(a,b,c,d){
 return opposite(cross(a,b,c),cross(a,b,d))&&opposite(cross(c,d,a),cross(c,d,b))||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
}
/** Exact finite closed ring validation with an x-axis broad phase. */
export function validSiteRing(refs,points){
 if(refs.length<4||refs.length!==points.length||refs[0]!==refs.at(-1)||new Set(refs.slice(0,-1)).size!==refs.length-1||points.some(p=>p===null))return false;
 const first=points[0],last=points.at(-1);
 if(first[0]!==last[0]||first[1]!==last[1])return false;
 const ring=points.slice(0,-1).map(([a,b])=>[a-first[0],b-first[1]]),n=ring.length;
 if(new Set(ring.map(p=>p.join(':'))).size!==n)return false;
 // No adjacent reversal or overlap, even if IDs differ. Preserve ordinary
 // redundant collinear points that continue along a real straight boundary.
 let area=0;const edges=[];
 for(let i=0;i<n;i++){
  const a=ring[i],b=ring[(i+1)%n],c=ring[(i+2)%n];
  area+=a[0]*b[1]-a[1]*b[0];
  if(cross(a,b,c)===0&&(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1])<0)return false;
  edges.push({i,a,b,minX:Math.min(a[0],b[0]),maxX:Math.max(a[0],b[0]),minY:Math.min(a[1],b[1]),maxY:Math.max(a[1],b[1])});
 }
 if(!Number.isFinite(area)||area===0)return false;
 edges.sort((a,b)=>a.minX-b.minX||a.i-b.i);
 let active=[],work=0;
 for(const e of edges){
  active=active.filter(o=>o.maxX>=e.minX);
  for(const o of active){
   if(++work>4_000_000)throw Error('Site ring validation budget exceeded');
   const distance=Math.abs(o.i-e.i);
   if(distance===1||distance===n-1||o.maxY<e.minY||e.maxY<o.minY)continue;
   if(contact(e.a,e.b,o.a,o.b))return false;
  }
  active.push(e);
 }
 return true;
}

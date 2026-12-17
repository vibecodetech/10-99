/**
 * src/geometry/continuousSweep.ts — dependency-free closed tapered path mesh.
 * Geometry construction layer; owns temporary buffers, no rendering, physics or I/O.
 * Depends on ECMAScript Math; consumers src/botany/plantMesh.ts and tests/continuousSweep.ts.
 * Exports sweep, Point; local metres, right-handed coordinates, deterministic input order.
 * Rejects invalid radii, coincident points and reversing tangents; no self-intersection guarantee.
 * Caller owns output arrays. Production woody paths R263; see 10-99/knowledge/project_engineering_reference/artifacts/r259-recovery.md.
 */
export type Point = readonly [number, number, number];
const add=(a:Point,b:Point):Point=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const scale=(a:Point,s:number):Point=>[a[0]*s,a[1]*s,a[2]*s];
const sub=(a:Point,b:Point):Point=>add(a,scale(b,-1));
const dot=(a:Point,b:Point)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a:Point,b:Point):Point=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// Reject degenerate frames rather than silently omitting geometry.
function unit(a:Point):Point {const l=Math.hypot(...a);if(!Number.isFinite(l)||l<1e-9)throw Error('Degenerate sweep direction');return scale(a,1/l);}
// Build shared rings using transported frames; caps close the two ends.
export function sweep(points:readonly Point[],radii:readonly number[],sides=12){
 if(points.length<2||points.length!==radii.length||!Number.isInteger(sides)||sides<3||sides>128||points.length*sides>1000000)throw Error('Invalid sweep dimensions');
 // Indexed checks reject sparse arrays as well as non-finite coordinates and radii.
 for(let i=0;i<points.length;i++){
  const p=points[i],r=radii[i];
  if(!p||p.length!==3||!Number.isFinite(p[0])||!Number.isFinite(p[1])||!Number.isFinite(p[2])||!Number.isFinite(r)||r<=0)throw Error('Invalid sweep samples');
 }
 const directions=points.slice(1).map((p,i)=>unit(sub(p,points[i])));
 const positions:number[]=[],indices:number[]=[];
 let u:Point=[0,0,0],previous:Point|undefined;
 // Parallel transport by minimal rotation prevents independent ring orientation seams.
 for(let i=0;i<points.length;i++){
  const t=i===0?directions[0]:i===points.length-1?directions[i-1]:unit(add(directions[i-1],directions[i]));
  if(!previous){u=unit(cross(Math.abs(t[1])>.9?[1,0,0]:[0,1,0],t));}
  else {const k=cross(previous,t),c=dot(previous,t);if(c<-.999999)throw Error('Reversing sweep frame');u=unit(add(add(u,cross(k,u)),scale(cross(k,cross(k,u)),1/(1+c))));}
  const v=cross(t,u);previous=t;
  // One ring per path sample, shared by both adjacent spans.
  for(let j=0;j<sides;j++){const a=j*2*Math.PI/sides;positions.push(...add(points[i],scale(add(scale(u,Math.cos(a)),scale(v,Math.sin(a))),radii[i])));}
  if(i)for(let j=0;j<sides;j++){const a=(i-1)*sides+j,b=(i-1)*sides+(j+1)%sides,c=a+sides,d=b+sides;indices.push(a,b,c,b,d,c);}
 }
 // Outward-facing caps share boundary vertices with the side surface.
 const first=positions.length/3;positions.push(...points[0],...points[points.length-1]);
 const last=(points.length-1)*sides;
 for(let j=0;j<sides;j++){const k=(j+1)%sides;indices.push(first,k,j,first+1,last+j,last+k);}
 // Finite inputs can still overflow during coordinate addition; never publish such a mesh.
 if(positions.some(v=>!Number.isFinite(v)))throw Error('Non-finite sweep output');
 return {positions,indices};
}
